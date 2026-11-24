import { createNonSecureContextUuid } from '../../../shared/identifiers/non-secure-context-uuid'

import {
  EDITOR_TAB_MARKER,
  editorIdentity
} from '../../../shared/cocos-agent/cocos-editor-page-url'

export {
  editorIdentity,
  isCocosEditorPageUrl
} from '../../../shared/cocos-agent/cocos-editor-page-url'

export function markedEditorUrl(url: string, worktreeId: string): string {
  const parsed = new URL(url)
  parsed.searchParams.set(...EDITOR_TAB_MARKER)
  parsed.searchParams.set('cocos-workspace', worktreeId)
  parsed.searchParams.set('cocos-view', createNonSecureContextUuid())
  return parsed.toString()
}

export function findEditorPageTabs(
  state: {
    browserTabsByWorktree: Record<string, readonly { id: string }[]>
    browserPagesByWorkspace: Record<string, readonly { url: string }[]>
  },
  worktreeId: string
): { tabId: string; identity: string }[] {
  return (state.browserTabsByWorktree[worktreeId] ?? []).flatMap((tab) => {
    const identity = (state.browserPagesByWorkspace[tab.id] ?? [])
      .map((page) => editorIdentity(page.url, true))
      .find((value) => value !== null)
    return identity ? [{ tabId: tab.id, identity }] : []
  })
}
