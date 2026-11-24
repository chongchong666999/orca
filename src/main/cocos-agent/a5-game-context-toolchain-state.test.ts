import { describe, expect, it } from 'vitest'
import { deriveToolchainState } from './a5-game-context-toolchain-state'

describe('deriveToolchainState', () => {
  it.each([
    ['win32', '3.6.83', 'outdated'],
    ['win32', '5.0.33', 'ready'],
    ['win32', '5.0.42', 'outdated'],
    ['win32', '6.0.0', 'outdated'],
    ['darwin', '5.0.42', 'ready']
  ] as const)('%s classifies a global version of %s as %s', (platform, globalVersion, expected) => {
    const probe = { npm: 'npm', globalVersion, cocosCliPath: 'cocos-cli', sdkRegistered: true }

    expect(deriveToolchainState(probe, '5.0.33', platform)).toBe(expected)
  })
})
