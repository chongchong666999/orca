import { keybindingMatchesInput } from '../keybindings/matching'
import type { KeybindingInput } from '../keybindings/types'

/**
 * The chords Cocos Creator 2.4.13 binds in the panels and menus the editor page rebuilds: its panels' shortcuts and its
 * main menu's accelerators (GitNexus context-engine/editor-web/parity/creator-2.4.13/reference.json). In an editor tab
 * they belong to the page, as in Creator. Window roles, Developer ▸ Reload and Inspect Element stay cocos-agent's.
 */
export const CREATOR_EDITOR_KEYS: readonly string[] = [
  'Mod+Z',
  'Mod+Shift+Z',
  'Mod+C',
  'Mod+V',
  'Mod+A',
  'Mod+N',
  'Mod+S',
  'Mod+P',
  'Mod+Shift+P',
  'Mod+Shift+F',
  'F7',
  'Mod+F7',
  'Mod+Shift+B',
  'Mod+1',
  'Mod+2',
  'Mod+3',
  'Mod+4',
  'Mod+5',
  'Mod+6',
  'Mod+7',
  'Mod+8',
  'Mod+0',
  'Mod+F',
  'Mod+D',
  'Mod+K',
  'Mod+Backspace',
  'Ctrl+Backspace',
  'Mod+ArrowLeft',
  'Mod+ArrowRight'
]

export function isCreatorEditorKey(input: KeybindingInput, platform: NodeJS.Platform): boolean {
  return CREATOR_EDITOR_KEYS.some((binding) => keybindingMatchesInput(binding, input, platform))
}
