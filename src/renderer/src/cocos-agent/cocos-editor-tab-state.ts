import { useEffect, useState, useSyncExternalStore } from 'react'
import { recordRendererCrashBreadcrumb } from '@/diagnostics/crash-reporting/crash-breadcrumb-recorder'
import { editorIdentity, isCocosEditorPageUrl } from './cocos-editor-page-identity'
import { type CocosEditorPageShown, useCocosEditorPageWatch } from './cocos-editor-page-shown'
import { cocosAgentApi } from './cocos-workspace-project'

const suspendedTabs = new Set<string>()
const evictedIdentities = new Set<string>()
/** Editors this app session started or reused; a restored tab showing another one points at an exited editor. */
const liveIdentities = new Set<string>()
/** Opens and restorations in flight, by workspace. */
const startsByWorktree = new Map<string, number>()
/** Bumped when a workspace's starts are abandoned, so their late ends cannot end a newer start. */
const startGenerationByWorktree = new Map<string, number>()
/** Workspaces with an open or restoration that finished, whatever its outcome. */
const settledWorktrees = new Set<string>()
const listeners = new Set<() => void>()

function notify(): void {
  for (const listener of listeners) {
    listener()
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function isCocosEditorSuspended(tabId: string): boolean {
  return suspendedTabs.has(tabId)
}

export function setCocosEditorSuspended(tabId: string, suspended: boolean): void {
  if (suspended === suspendedTabs.has(tabId)) {
    return
  }
  if (suspended) {
    suspendedTabs.add(tabId)
  } else {
    suspendedTabs.delete(tabId)
  }
  recordRendererCrashBreadcrumb('cocos_editor_tab_suspended', { suspended })
  notify()
}

/** Workspaces whose editor Stop all Cocos services handed back to Cocos Creator; they stay stopped until resumed. */
const handedBackWorktrees = new Set<string>()

export function setCocosEditorHandedBack(worktreeId: string, handedBack: boolean): void {
  if (handedBack === handedBackWorktrees.has(worktreeId)) {
    return
  }
  if (handedBack) {
    handedBackWorktrees.add(worktreeId)
  } else {
    handedBackWorktrees.delete(worktreeId)
  }
  notify()
}

export function isCocosEditorHandedBack(worktreeId: string): boolean {
  return handedBackWorktrees.has(worktreeId)
}

export function useCocosEditorHandedBack(worktreeId: string): boolean {
  return useSyncExternalStore(
    subscribe,
    () => handedBackWorktrees.has(worktreeId),
    () => false
  )
}

export function markCocosEditorEvicted(identity: string): void {
  evictedIdentities.add(identity)
}

export function wasCocosEditorEvicted(identity: string): boolean {
  return evictedIdentities.has(identity)
}

export function markCocosEditorLive(identity: string): void {
  if (!liveIdentities.has(identity)) {
    liveIdentities.add(identity)
    notify()
  }
}

/** Marks an open of the workspace's editor in flight; the returned function ends it. */
export function beginCocosEditorStart(worktreeId: string): () => void {
  const generation = startGenerationByWorktree.get(worktreeId) ?? 0
  startsByWorktree.set(worktreeId, (startsByWorktree.get(worktreeId) ?? 0) + 1)
  notify()
  let ended = false
  return () => {
    if (ended || (startGenerationByWorktree.get(worktreeId) ?? 0) !== generation) {
      return
    }
    ended = true
    const remaining = (startsByWorktree.get(worktreeId) ?? 1) - 1
    if (remaining > 0) {
      startsByWorktree.set(worktreeId, remaining)
    } else {
      startsByWorktree.delete(worktreeId)
    }
    settledWorktrees.add(worktreeId)
    notify()
  }
}

/** Drops the workspace's opens and restorations still in flight; the number dropped. */
export function abandonCocosEditorStarts(worktreeId: string): number {
  const abandoned = startsByWorktree.get(worktreeId) ?? 0
  startGenerationByWorktree.set(worktreeId, (startGenerationByWorktree.get(worktreeId) ?? 0) + 1)
  startsByWorktree.delete(worktreeId)
  settledWorktrees.add(worktreeId)
  notify()
  return abandoned
}

/** How far each browser page got to showing the editor page itself, and its address (cocos-editor-page-shown.ts). */
const editorPagesShown = new Map<string, { state: CocosEditorPageShown; url: string }>()

export function setCocosEditorPageShown(
  pageId: string,
  state: CocosEditorPageShown,
  url: string
): void {
  const current = editorPagesShown.get(pageId)
  if ((current?.state ?? 'unknown') === state && (current?.url ?? '') === url) {
    return
  }
  if (state === 'unknown') {
    editorPagesShown.delete(pageId)
  } else {
    editorPagesShown.set(pageId, { state, url })
  }
  notify()
}

/** Whether the page shows the editor that `identity` names: the tab's address may already name the next one. */
function showsEditor(pageId: string | undefined, identity: string): boolean {
  const shown = pageId === undefined ? undefined : editorPagesShown.get(pageId)
  return shown?.state === 'shown' && editorIdentity(shown.url, true) === identity
}

type TabPage = { id?: string; url: string; loading: boolean }

/** What decides an editor tab's view, for the diagnostics of a screen that stays up. */
export function describeCocosEditorTab(
  tabId: string,
  worktreeId: string,
  page: TabPage | null
): Record<string, string | number | boolean> {
  const identity = page ? editorIdentity(page.url, true) : null
  return {
    view: cocosEditorTabView(tabId, worktreeId, page),
    suspended: suspendedTabs.has(tabId),
    startsInFlight: startsByWorktree.get(worktreeId) ?? 0,
    settled: settledWorktrees.has(worktreeId),
    editorPage: identity !== null,
    live: identity !== null && liveIdentities.has(identity),
    evicted: identity !== null && evictedIdentities.has(identity),
    pageLoading: page?.loading ?? false,
    pageShown: (page?.id && editorPagesShown.get(page.id)?.state) || 'unknown'
  }
}

/**
 * What an editor tab shows. `starting`: its editor is being opened, or a tab restored from an earlier session waits
 * for its first open (its address is dead until then). `loading`: its live page loads under the starting screen,
 * until the page shows itself. `stopped`/`suspended`: nothing is opening it.
 */
export type CocosEditorTabView = 'page' | 'loading' | 'starting' | 'stopped' | 'suspended'

export function cocosEditorTabView(
  tabId: string,
  worktreeId: string,
  page: TabPage | null
): CocosEditorTabView {
  const starting = startsByWorktree.has(worktreeId)
  if (suspendedTabs.has(tabId)) {
    return starting ? 'starting' : 'suspended'
  }
  const identity = page ? editorIdentity(page.url, true) : null
  // Why: without cocos-agent in this window nothing would ever open the editor, so the page stays as it is.
  if (!identity || !cocosAgentApi()) {
    return 'page'
  }
  if (liveIdentities.has(identity)) {
    // Why: the page paints the starting screen's twin, then its own progress; waiting for every frame to load (the
    // scene's runtime among them) kept that progress behind an empty bar.
    return page?.loading && !showsEditor(page.id, identity) ? 'loading' : 'page'
  }
  return starting || !settledWorktrees.has(worktreeId) ? 'starting' : 'stopped'
}

export function useCocosEditorTabView(
  tabId: string,
  worktreeId: string,
  page: { id: string; url: string; loading: boolean } | null
): CocosEditorTabView {
  const id = page?.id ?? null
  const url = page?.url ?? null
  const loading = page?.loading ?? false
  useCocosEditorPageWatch(
    id,
    url !== null && isCocosEditorPageUrl(url),
    loading,
    setCocosEditorPageShown
  )
  return useSyncExternalStore(
    subscribe,
    () =>
      cocosEditorTabView(
        tabId,
        worktreeId,
        url === null || id === null ? null : { id, url, loading }
      ),
    () => 'page'
  )
}

/** Holds the cover a moment past the page's load, until the guest has presented the page's own first frame. */
const COVER_HOLD_MS = 150

export function useCocosEditorCover(loading: boolean): boolean {
  const [held, setHeld] = useState(loading)
  useEffect(() => {
    if (loading) {
      setHeld(true)
      return
    }
    const timer = window.setTimeout(() => setHeld(false), COVER_HOLD_MS)
    return () => window.clearTimeout(timer)
  }, [loading])
  return loading || held
}
