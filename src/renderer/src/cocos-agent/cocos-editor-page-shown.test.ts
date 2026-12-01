import { describe, expect, it, vi } from 'vitest'
import type { BrowserGuestMetadata } from '../../../shared/browser/guest-lifecycle/browser-guest-metadata'
import { cocosEditorPageShownAfter, type CocosEditorPageShown } from './cocos-editor-page-shown'
import {
  cocosEditorTabView,
  markCocosEditorLive,
  setCocosEditorPageShown
} from './cocos-editor-tab-state'

vi.mock('./cocos-workspace-project', () => ({ cocosAgentApi: () => ({}) }))

const EDITOR =
  'http://127.0.0.1:57752/?token=t1&cocos-agent=editor&cocos-workspace=w&cocos-view=v&doc=assets%2Fa.fire'

type Event = Pick<
  BrowserGuestMetadata,
  'kind' | 'url' | 'title' | 'errorPage' | 'loadError' | 'hasCertificateFailure'
>

function event(kind: Event['kind'], fields: Partial<Event> = {}): Event {
  return {
    kind,
    url: EDITOR,
    title: '127.0.0.1:57752/?token=t1',
    errorPage: false,
    loadError: null,
    hasCertificateFailure: false,
    ...fields
  }
}

function replay(events: Event[]): CocosEditorPageShown {
  return events.reduce(cocosEditorPageShownAfter, 'unknown')
}

describe('cocosEditorPageShownAfter', () => {
  it('counts the editor page as shown once its own title follows the navigation that loaded it', () => {
    const opened = [event('start'), event('navigation'), event('title', { title: 'Cocos Creator' })]
    expect(replay(opened)).toBe('shown')
    expect(
      replay([
        ...opened,
        event('in-page'),
        event('title', { title: 'Cocos Creator - wpk - db://assets/a.fire*' })
      ])
    ).toBe('shown')
  })

  it('never counts a 404, an error page, an unpainted page or the page being left', () => {
    expect(replay([event('start'), event('navigation'), event('title')])).not.toBe('shown')
    expect(
      replay([
        event('start'),
        event('navigation', { errorPage: true }),
        event('title', { title: 'Cocos Creator', errorPage: true })
      ])
    ).not.toBe('shown')
    expect(replay([event('start'), event('navigation')])).not.toBe('shown')
    expect(
      replay([
        event('start'),
        event('navigation'),
        event('title', { title: 'Cocos Creator' }),
        event('start'),
        event('title', { title: 'Cocos Creator - wpk - db://assets/a.fire*' })
      ])
    ).not.toBe('shown')
    expect(
      replay([
        event('start'),
        event('navigation', { url: 'https://example.com/' }),
        event('title', { url: 'https://example.com/', title: 'Cocos Creator' })
      ])
    ).not.toBe('shown')
  })
})

describe('cocosEditorTabView', () => {
  it('stops covering a loading editor page once it shows itself, but not once it is sent to another editor', () => {
    markCocosEditorLive('http://127.0.0.1:57752\0t1')
    markCocosEditorLive('http://127.0.0.1:61000\0t2')
    const page = { id: 'page-1', url: EDITOR, loading: true }
    expect(cocosEditorTabView('tab-1', 'w', page)).toBe('loading')
    setCocosEditorPageShown('page-1', 'shown', EDITOR)
    expect(cocosEditorTabView('tab-1', 'w', page)).toBe('page')
    const next =
      'http://127.0.0.1:61000/?token=t2&cocos-agent=editor&cocos-workspace=w&cocos-view=v'
    expect(cocosEditorTabView('tab-1', 'w', { ...page, url: next })).toBe('loading')
  })
})
