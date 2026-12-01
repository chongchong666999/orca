import path from 'node:path'
import { splitPathEntries, uniquePathEntries } from '../cli/command-paths/cli-install-path-format'
import { readInheritedPath } from '../ipc/pty/host-env/path'
import { resolvePathEnvKey } from '../pty/environment/windows-path-segment-merge'
import { WINDOWS_A5_GAME_CONTEXT_BIN } from './a5-game-context-windows-user-path'

export type BundledA5CommandsPathOptions = {
  isPackaged: boolean
  resourcesPath?: string | null
  /** A WSL pane runs Linux, for which the app ships no launchers. */
  isWsl?: boolean
  /** Test seam: production reads the real platform. */
  platform?: NodeJS.Platform
}

/** The folder of the a5-game-context and cocos-cli launchers the packaged app ships; null where it ships none. */
export function bundledA5CommandsDir(
  resourcesPath: string,
  platform: NodeJS.Platform
): string | null {
  if (platform === 'win32') {
    return path.win32.join(resourcesPath, WINDOWS_A5_GAME_CONTEXT_BIN)
  }
  // Beside the app's own CLI, which already leads its terminals' PATH (orca-cli-child-path).
  return platform === 'darwin' ? path.posix.join(resourcesPath, 'bin') : null
}

/**
 * This app's terminals run the a5-game-context and cocos-cli it ships, first on PATH whatever else is installed: the
 * editor and the agents' MCP run that copy too, and nothing is installed globally for them.
 */
export function prependBundledA5CommandsToChildPath(
  env: Record<string, string>,
  opts: BundledA5CommandsPathOptions
): void {
  const platform = opts.platform ?? process.platform
  const dir =
    opts.isPackaged && opts.resourcesPath && !opts.isWsl
      ? bundledA5CommandsDir(opts.resourcesPath, platform)
      : null
  if (!dir) {
    return
  }
  const inherited = splitPathEntries(platform, readInheritedPath(env, platform))
  env[resolvePathEnvKey(env, platform)] = uniquePathEntries(platform, [dir, ...inherited]).join(
    platform === 'win32' ? ';' : ':'
  )
}
