import { useAppStore } from '@/store'
import { webviewRegistry } from '@/components/browser-pane/host-guest/webview-registry'
import { describeCocosEditorTab } from './cocos-editor-tab-state'
import { isCocosEditorOpening } from './cocos-editor-openings'
import { isCocosEditorPageUrl } from './cocos-editor-page-identity'

/** How long the starting screen stays up before it offers to reopen the editor; normal opens take seconds. */
export const COCOS_EDITOR_STALL_MS = 30_000

function probe<T>(read: () => T): T | 'error' {
  try {
    return read()
  } catch {
    return 'error'
  }
}

/** What kept an editor tab on its starting screen: the tab's state and its page's guest, without addresses. */
export function describeStalledCocosEditor(
  worktreeId: string,
  tabId: string,
  shownMs: number
): Record<string, string | number | boolean> {
  const pages = useAppStore.getState().browserPagesByWorkspace[tabId] ?? []
  const page = pages.find((candidate) => isCocosEditorPageUrl(candidate.url)) ?? pages[0] ?? null
  const webview = page ? webviewRegistry.get(page.id) : undefined
  return {
    worktreeId,
    shownMs: Math.round(shownMs),
    ...describeCocosEditorTab(
      tabId,
      worktreeId,
      page ? { id: page.id, url: page.url, loading: page.loading } : null
    ),
    opening: isCocosEditorOpening(worktreeId),
    pages: pages.length,
    guest: webview ? 'mounted' : 'none',
    ...(webview
      ? {
          guestCommitted: probe(() => webview.getURL() !== ''),
          guestLoading: probe(() => webview.isLoading())
        }
      : {})
  }
}
