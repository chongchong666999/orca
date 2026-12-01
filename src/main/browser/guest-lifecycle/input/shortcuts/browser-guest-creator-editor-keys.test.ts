import { EventEmitter } from 'node:events'
import {
  BROWSER_INPUT_GUARD,
  BROWSER_INPUT_GUARD_ACK
} from '../../../../../shared/browser/element-grab/browser-input-guard'
import {
  GRAB_CHORD_POLICY,
  GRAB_CHORD_REPORT
} from '../../../../../shared/browser/element-grab/browser-grab-native-keys'
import { describe, expect, it, vi } from 'vitest'
import {
  forwardGuestShortcutInput,
  type GuestShortcutForwardContext,
  type GuestShortcutInput
} from './browser-guest-shortcut-dispatch'
import { setupGrabShortcutForwarding } from './browser-guest-grab-shortcuts'

// Cocos Creator 2.4.13's chords that its editor page handles: the main menu's accelerators and the panels' shortcuts
// (GitNexus context-engine/editor-web/parity/creator-2.4.13/reference.json). Written out here, so a cocos-agent
// shortcut that takes one of them from an editor tab fails this test.
const CREATOR_CHORDS = [
  'CmdOrCtrl+Z',
  'Shift+CmdOrCtrl+Z',
  'CmdOrCtrl+C',
  'CmdOrCtrl+V',
  'CmdOrCtrl+A',
  'CmdOrCtrl+N',
  'CmdOrCtrl+S',
  'CmdOrCtrl+P',
  'CmdOrCtrl+Shift+P',
  'CmdOrCtrl+Shift+F',
  'F7',
  'CmdOrCtrl+F7',
  'CmdOrCtrl+Shift+B',
  'CmdOrCtrl+1',
  'CmdOrCtrl+2',
  'CmdOrCtrl+3',
  'CmdOrCtrl+4',
  'CmdOrCtrl+5',
  'CmdOrCtrl+6',
  'CmdOrCtrl+7',
  'CmdOrCtrl+8',
  'CmdOrCtrl+0',
  'CmdOrCtrl+F',
  'CmdOrCtrl+D',
  'CmdOrCtrl+K',
  'CmdOrCtrl+Backspace',
  'Ctrl+Backspace',
  'CmdOrCtrl+Left',
  'CmdOrCtrl+Right',
  'Delete',
  'Backspace',
  'F2',
  'Enter',
  'Up',
  'Down',
  'Left',
  'Right',
  'Shift+Up',
  'Shift+Down',
  'F'
]
const ARROWS: Record<string, string> = {
  Up: 'ArrowUp',
  Down: 'ArrowDown',
  Left: 'ArrowLeft',
  Right: 'ArrowRight'
}

function chord(accelerator: string, platform: NodeJS.Platform): GuestShortcutInput {
  const parts = accelerator.split('+')
  const name = parts.pop() ?? ''
  const mod = parts.includes('CmdOrCtrl')
  const key = ARROWS[name] ?? (name.length === 1 ? name.toLowerCase() : name)
  const code = /^\d$/.test(name) ? `Digit${name}` : name.length === 1 ? `Key${name}` : key
  return {
    type: 'keyDown',
    key,
    code,
    meta: mod && platform === 'darwin',
    control: (mod && platform !== 'darwin') || parts.includes('Ctrl'),
    shift: parts.includes('Shift'),
    alt: false
  }
}

function withPlatform(platform: NodeJS.Platform, run: () => void): void {
  const descriptor = Object.getOwnPropertyDescriptor(process, 'platform')
  if (!descriptor) {
    throw new Error('Missing process.platform descriptor')
  }
  Object.defineProperty(process, 'platform', { ...descriptor, value: platform })
  try {
    run()
  } finally {
    Object.defineProperty(process, 'platform', descriptor)
  }
}

function page(creatorEditorPage: boolean) {
  const send = vi.fn()
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: dispatch only uses send on this renderer.
  const renderer = { send } as unknown as Electron.WebContents
  const context: GuestShortcutForwardContext = {
    browserTabId: 'editor',
    resolveRenderer: () => renderer,
    isLocalRenderer: () => true,
    resolveWorkspaceId: () => 'workspace',
    resolveWorktreeId: () => 'worktree',
    forwardBrowserPageZoom: vi.fn(),
    creatorEditorPage: () => creatorEditorPage
  }
  return { context, send }
}

describe('Cocos Creator editor tabs keep Creator chords', () => {
  for (const platform of ['darwin', 'win32'] as const) {
    it(`leaves every Creator chord to the editor page (${platform})`, () => {
      withPlatform(platform, () => {
        const { context, send } = page(true)
        for (const accelerator of CREATOR_CHORDS) {
          // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: dispatch only calls preventDefault on this event.
          const event = { preventDefault: vi.fn() } as unknown as Electron.Event
          expect([
            accelerator,
            forwardGuestShortcutInput(context, event, chord(accelerator, platform))
          ]).toEqual([accelerator, false])
          expect(event.preventDefault).not.toHaveBeenCalled()
        }
        expect(send).not.toHaveBeenCalled()
        expect(context.forwardBrowserPageZoom).not.toHaveBeenCalled()
      })
    })
  }

  it('still gives an ordinary page the cocos-agent shortcuts those chords are', () => {
    withPlatform('darwin', () => {
      const { context, send } = page(false)
      for (const accelerator of [
        'CmdOrCtrl+P',
        'CmdOrCtrl+K',
        'CmdOrCtrl+N',
        'CmdOrCtrl+1',
        'CmdOrCtrl+F'
      ]) {
        // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: dispatch only calls preventDefault on this event.
        const event = { preventDefault: vi.fn() } as unknown as Electron.Event
        expect([
          accelerator,
          forwardGuestShortcutInput(context, event, chord(accelerator, 'darwin'))
        ]).toEqual([accelerator, true])
      }
      expect(send).toHaveBeenCalledTimes(5)
    })
  })

  it.each([true, false])('reserves Copy for Creator when editorPage=%s', async (editorPage) => {
    type Policy = { token: string; revision: number; enabled: boolean }
    const published = Promise.withResolvers<Policy>()
    const events = new EventEmitter()
    const frame = {
      send(channel: string, payload: unknown) {
        if (channel === BROWSER_INPUT_GUARD) {
          queueMicrotask(() =>
            events.emit('ipc-message', { senderFrame: frame }, BROWSER_INPUT_GUARD_ACK, payload)
          )
        }
      }
    }
    const guest = Object.assign(events, {
      id: editorPage ? 87 : 88,
      mainFrame: frame,
      isDestroyed: () => false,
      send(channel: string, policy: Policy) {
        if (channel === GRAB_CHORD_POLICY) {
          published.resolve(policy)
        }
      }
    })
    const renderer = { send: vi.fn(), isDestroyed: () => false }
    const stop = setupGrabShortcutForwarding({
      browserTabId: 'editor',
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: this guest implements the chord and guard IPC exchange.
      guest: guest as unknown as Electron.WebContents,
      // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: delivery uses send and isDestroyed.
      resolveRenderer: () => renderer as unknown as Electron.WebContents,
      hasActiveGrabOp: () => false,
      creatorEditorPage: () => editorPage
    })
    try {
      const policy = await published.promise
      expect(policy.enabled).toBe(!editorPage)
      const report = (data: Record<string, unknown>) =>
        events.emit('ipc-message', { senderFrame: frame }, GRAB_CHORD_REPORT, {
          ...policy,
          ...data
        })
      report({ ready: true })
      report({ input: chord('CmdOrCtrl+C', process.platform) })
      if (editorPage) {
        expect(renderer.send).not.toHaveBeenCalled()
      } else {
        expect(renderer.send).toHaveBeenCalledWith('browser:grabModeToggle', 'editor', 'copy')
      }
    } finally {
      stop()
    }
  })
})
