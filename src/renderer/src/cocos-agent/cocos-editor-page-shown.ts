import { useEffect } from 'react'
import type { BrowserGuestMetadata } from '../../../shared/browser/guest-lifecycle/browser-guest-metadata'
import { subscribeBrowserGuestMetadata } from '@/components/browser-pane/host-guest/metadata/browser-guest-metadata-cache'
import { webviewRegistry } from '@/components/browser-pane/host-guest/webview-registry'
import { isCocosEditorPageUrl } from './cocos-editor-page-identity'

/**
 * How far an editor tab's guest has got to showing the editor page: `loading` from a navigation's start, `committed`
 * once its document is in, `shown` once that document set the editor's title, which it does as it paints its own
 * launch screen; `unknown` before anything was seen.
 */
export type CocosEditorPageShown = 'unknown' | 'loading' | 'committed' | 'shown'

/** The editor page's titles: editor-web index.html's `<title>`, then client.ts `editorTitle`. */
function isEditorPageTitle(title: string): boolean {
  return title === 'Cocos Creator' || title.startsWith('Cocos Creator - ')
}

export function cocosEditorPageShownAfter(
  state: CocosEditorPageShown,
  metadata: Pick<
    BrowserGuestMetadata,
    'kind' | 'url' | 'title' | 'errorPage' | 'loadError' | 'hasCertificateFailure'
  >
): CocosEditorPageShown {
  const failed = metadata.errorPage || metadata.loadError !== null || metadata.hasCertificateFailure
  switch (metadata.kind) {
    case 'start':
    case 'failure':
      return 'loading'
    case 'navigation':
      return failed ? 'loading' : 'committed'
    case 'title':
      // Why: a title before the commit is the departing page's; a 404 or an error page has none of the editor's.
      return state === 'committed' &&
        !failed &&
        isEditorPageTitle(metadata.title) &&
        isCocosEditorPageUrl(metadata.url)
        ? 'shown'
        : state
    case 'retired':
      return 'unknown'
    case 'in-page':
    case 'snapshot':
    case 'stop':
      return state
  }
}

/** Reports a page's state with the address of the document it is about. */
type ShownListener = (pageId: string, state: CocosEditorPageShown, url: string) => void

const watched = new Map<string, { webview: Electron.WebviewTag; stop: () => void }>()

function watch(pageId: string, onChange: ShownListener): void {
  const webview = webviewRegistry.get(pageId)
  const current = watched.get(pageId)
  if (!webview || current?.webview === webview) {
    return
  }
  current?.stop()
  let state: CocosEditorPageShown = 'unknown'
  onChange(pageId, state, '')
  const stop = subscribeBrowserGuestMetadata(pageId, webview, (metadata) => {
    if (!metadata) {
      return
    }
    const next = cocosEditorPageShownAfter(state, metadata)
    if (next !== state) {
      state = next
      onChange(pageId, next, metadata.url)
    }
  })
  watched.set(pageId, { webview, stop })
}

function unwatch(pageId: string, onChange: ShownListener): void {
  watched.get(pageId)?.stop()
  watched.delete(pageId)
  onChange(pageId, 'unknown', '')
}

/**
 * Follows an editor tab's guest without a gap, so no navigation or title is missed: once its guest exists (a later
 * `loading` change retries), until the tab lets the page go.
 */
export function useCocosEditorPageWatch(
  pageId: string | null,
  editorPage: boolean,
  loading: boolean,
  onChange: ShownListener
): void {
  useEffect(() => {
    if (pageId && editorPage) {
      watch(pageId, onChange)
    }
  }, [pageId, editorPage, loading, onChange])
  useEffect(
    () => () => {
      if (pageId) {
        unwatch(pageId, onChange)
      }
    },
    [pageId, onChange]
  )
}
