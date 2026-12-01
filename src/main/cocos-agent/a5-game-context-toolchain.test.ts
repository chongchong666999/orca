import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { ProcessSpec } from '@orca/process-host/process-spec'
import { A5GameContextToolchain } from './a5-game-context-toolchain'
import { globalPackageDir } from './a5-game-context-toolchain-probe'

const BUNDLED = '9.9.9'
const roots: string[] = []

afterEach(async () => {
  for (const root of roots.splice(0)) {
    await rm(root, { recursive: true, force: true })
  }
})

/** This machine's platform with npm and node on PATH, nothing of a5-game-context, and an app shipping 9.9.9. */
async function machine() {
  const root = await mkdtemp(path.join(tmpdir(), 'a5-toolchain-'))
  roots.push(root)
  const bin = path.join(root, 'bin')
  const prefix = path.join(root, 'npm-prefix')
  const contextHome = path.join(root, 'context')
  const resources = path.join(root, 'Resources')
  const windows = process.platform === 'win32'
  const command = async (name: string): Promise<void> => {
    const file = path.join(bin, windows ? (name === 'node' ? 'node.exe' : `${name}.cmd`) : name)
    await writeFile(file, '')
    await chmod(file, 0o755)
  }
  await mkdir(bin, { recursive: true })
  await mkdir(path.join(resources, 'a5-game-context'), { recursive: true })
  await writeFile(
    path.join(resources, 'a5-game-context', 'package.json'),
    JSON.stringify({ name: '@a5labs-prime/a5-game-context', version: BUNDLED })
  )
  await command('npm')
  await command('node')
  const runs: ProcessSpec[] = []
  const toolchain = new A5GameContextToolchain({
    platform: process.platform,
    packaged: true,
    resourcesPath: resources,
    userData: path.join(root, 'userData'),
    home: path.join(root, 'home'),
    contextHome: () => contextHome,
    loginEnv: async () => ({ PATH: bin }),
    run: async (spec) => {
      runs.push(spec)
      const args = spec.args?.join(' ')
      const stdout = args === 'prefix -g' ? prefix : args === '--version' ? 'v24.0.0' : ''
      return { code: 0, signal: null, stdout, stderr: '', timedOut: false }
    },
    removeLegacyRegistration: async () => {},
    emit: () => {}
  })
  /** What `npm install -g` of the bundled folder leaves: the global copy, its cocos-cli on PATH, the SDK it registers. */
  const installGlobal = async (): Promise<void> => {
    const packageDir = globalPackageDir(process.platform, prefix)
    await mkdir(packageDir, { recursive: true })
    await writeFile(
      path.join(packageDir, 'package.json'),
      JSON.stringify({ name: '@a5labs-prime/a5-game-context', version: BUNDLED })
    )
    await command('cocos-cli')
    await mkdir(path.join(contextHome, 'sdk'), { recursive: true })
    await writeFile(
      path.join(contextHome, 'sdk', 'registry.json'),
      JSON.stringify([{ kind: 'cocos', version: '2.4.13' }])
    )
  }
  return { toolchain, runs, installGlobal, bundledFolder: path.join(resources, 'a5-game-context') }
}

describe('A5GameContextToolchain', () => {
  it('never installs the global copy itself, and always offers the install command to copy', async () => {
    const { toolchain, runs, installGlobal, bundledFolder } = await machine()
    const missing = await toolchain.checkOnLaunch()
    expect(missing.state).toBe('missing')
    expect(runs.filter((spec) => spec.args?.includes('install'))).toEqual([])
    expect(missing.manualCommand).toContain('npm install -g --install-links --offline')
    expect(missing.manualCommand).toContain(bundledFolder)
    await installGlobal()
    const ready = await toolchain.refresh()
    expect(ready.state).toBe('ready')
    expect(ready.manualCommand).toBe(missing.manualCommand)
  })
})
