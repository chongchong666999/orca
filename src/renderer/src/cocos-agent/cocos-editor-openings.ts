import { recordRendererCrashBreadcrumb } from '@/diagnostics/crash-reporting/crash-breadcrumb-recorder'
import { beginCocosEditorStart } from './cocos-editor-tab-state'
import type { CocosEditorTabOutcome } from './cocos-editor-tabs'

type EditorOpening = { promise: Promise<CocosEditorTabOutcome>; token: { cancelled: boolean } }

/** Opens in flight, so the automatic first surface and + menu clicks share one editor tab. */
const openingByWorkspace = new Map<string, EditorOpening>()

/**
 * Runs `start` unless an open of the same workspace folder is in flight, which it then joins. `start` checks
 * `isCancelled` once the editor answers: a cancelled open must leave the tab alone.
 */
export function joinCocosEditorOpen(
  worktreeId: string,
  projectPath: string,
  start: (isCancelled: () => boolean) => Promise<CocosEditorTabOutcome>
): Promise<CocosEditorTabOutcome> {
  const key = `${worktreeId}\0${projectPath}`
  const pending = openingByWorkspace.get(key)
  if (pending) {
    return pending.promise
  }
  const ended = beginCocosEditorStart(worktreeId)
  const startedAt = performance.now()
  recordRendererCrashBreadcrumb('cocos_editor_tab_open_started', { worktreeId })
  const token = { cancelled: false }
  const promise = start(() => token.cancelled)
    .then((outcome) => {
      recordRendererCrashBreadcrumb('cocos_editor_tab_open_finished', {
        worktreeId,
        outcome: outcome.kind,
        cancelled: token.cancelled,
        durationMs: Math.round(performance.now() - startedAt)
      })
      return outcome
    })
    .finally(() => {
      if (openingByWorkspace.get(key)?.token === token) {
        openingByWorkspace.delete(key)
      }
      ended()
    })
  openingByWorkspace.set(key, { promise, token })
  return promise
}

/** Whether an open of the workspace's editor is in flight. */
export function isCocosEditorOpening(worktreeId: string): boolean {
  return [...openingByWorkspace.keys()].some((key) => key.startsWith(`${worktreeId}\0`))
}

/** Drops the workspace's opens in flight: their late answers are ignored and new opens start afresh. */
export function cancelCocosEditorOpens(worktreeId: string): void {
  for (const [key, opening] of openingByWorkspace) {
    if (key.startsWith(`${worktreeId}\0`)) {
      opening.token.cancelled = true
      openingByWorkspace.delete(key)
    }
  }
}
