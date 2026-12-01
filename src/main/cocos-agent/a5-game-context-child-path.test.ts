import { describe, expect, it } from 'vitest'
import { prependBundledA5CommandsToChildPath } from './a5-game-context-child-path'

describe('prependBundledA5CommandsToChildPath', () => {
  it('runs the bundled a5-game-context and cocos-cli first in a Windows terminal, keeping its Path key', () => {
    const env: Record<string, string> = {
      Path: 'C:\\Windows\\system32;c:\\apps\\cocos-agent\\RESOURCES\\a5-game-context-bin\\;C:\\Users\\me\\AppData\\Roaming\\npm;'
    }
    prependBundledA5CommandsToChildPath(env, {
      isPackaged: true,
      resourcesPath: 'C:\\Apps\\cocos-agent\\resources',
      platform: 'win32'
    })
    expect(env).toEqual({
      Path: 'C:\\Apps\\cocos-agent\\resources\\a5-game-context-bin;C:\\Windows\\system32;C:\\Users\\me\\AppData\\Roaming\\npm'
    })
  })

  it('runs the commands beside the app CLI first in a macOS terminal, once', () => {
    const resources = '/Applications/cocos-agent.app/Contents/Resources'
    const env: Record<string, string> = { PATH: `/usr/local/bin:${resources}/bin:/usr/bin` }
    prependBundledA5CommandsToChildPath(env, {
      isPackaged: true,
      resourcesPath: resources,
      platform: 'darwin'
    })
    expect(env).toEqual({ PATH: `${resources}/bin:/usr/local/bin:/usr/bin` })
  })

  it('leaves WSL panes, development builds and platforms without launchers as they are', () => {
    const env = { PATH: '/usr/local/bin:/usr/bin' }
    prependBundledA5CommandsToChildPath(env, {
      isPackaged: true,
      resourcesPath: 'C:\\Apps\\cocos-agent\\resources',
      isWsl: true,
      platform: 'win32'
    })
    prependBundledA5CommandsToChildPath(env, {
      isPackaged: false,
      resourcesPath: '/r',
      platform: 'darwin'
    })
    prependBundledA5CommandsToChildPath(env, {
      isPackaged: true,
      resourcesPath: null,
      platform: 'darwin'
    })
    prependBundledA5CommandsToChildPath(env, {
      isPackaged: true,
      resourcesPath: '/r',
      platform: 'linux'
    })
    expect(env).toEqual({ PATH: '/usr/local/bin:/usr/bin' })
  })
})
