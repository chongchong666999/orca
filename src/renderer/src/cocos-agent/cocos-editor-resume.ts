import { recordRendererCrashBreadcrumb } from '@/diagnostics/crash-reporting/crash-breadcrumb-recorder'
import { useAppStore } from '@/store'
import { destroyWorkspaceWebviews } from '@/store/slices/browser/cleanup/browser-webview-cleanup'
import { cancelCocosEditorOpens } from './cocos-editor-openings'
import { openCocosEditorTab } from './cocos-editor-tabs'
import {
  abandonCocosEditorStarts,
  isCocosEditorSuspended,
  setCocosEditorSuspended
} from './cocos-editor-tab-state'
import { cocosText } from './cocos-text'
import { localCocosWorkspacePath } from './cocos-workspace-project'

/** Resumes a suspended editor tab in place; the error to show, if any. */
export async function resumeSuspendedCocosEditor(
  worktreeId: string,
  tabId: string
): Promise<string | null> {
  const projectPath = localCocosWorkspacePath(useAppStore.getState(), worktreeId)
  if (!projectPath) {
    return cocosText(
      'editor.errors.localWorkspace',
      'Could not resolve the local project for this editor.'
    )
  }
  try {
    const options = { focus: 'unchanged', replacing: [tabId] } as const
    let outcome = await openCocosEditorTab(worktreeId, projectPath, options)
    if (
      outcome.kind === 'abandoned' &&
      isCocosEditorSuspended(tabId) &&
      localCocosWorkspacePath(useAppStore.getState(), worktreeId) === projectPath &&
      useAppStore.getState().browserTabsByWorktree[worktreeId]?.some((tab) => tab.id === tabId)
    ) {
      outcome = await openCocosEditorTab(worktreeId, projectPath, options)
    }
    if (outcome.kind !== 'opened') {
      return outcome.kind === 'failed'
        ? outcome.message
        : cocosText('editor.errors.reopen', 'Could not reopen the Cocos Creator editor')
    }
    return null
  } catch (cause) {
    return cause instanceof Error ? cause.message : String(cause)
  }
}

/**
 * The stalled screen's Reopen: drops the workspace's opens that never finished and starts the tab again in a fresh
 * page, as when its editor is found gone.
 */
export function reopenStalledCocosEditor(
  worktreeId: string,
  tabId: string
): Promise<string | null> {
  cancelCocosEditorOpens(worktreeId)
  const abandoned = abandonCocosEditorStarts(worktreeId)
  recordRendererCrashBreadcrumb('cocos_editor_tab_reopen', { worktreeId, abandoned })
  setCocosEditorSuspended(tabId, true)
  destroyWorkspaceWebviews(useAppStore.getState().browserPagesByWorkspace, tabId)
  return resumeSuspendedCocosEditor(worktreeId, tabId)
}
