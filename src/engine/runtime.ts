import { engineModuleUrl } from './paths'

const FS_LTX = '-fsltx'
const FACTORY_KEY = '__xrayEngineFactory'
const READY_EVENT = 'xray-engine-loaded'

export interface EngineOptions {
  canvas: HTMLCanvasElement
  arguments: string[]
  print: (...parts: unknown[]) => void
  printErr: (...parts: unknown[]) => void
}

type EngineFactory = (options: EngineOptions) => Promise<unknown>

declare global {
  interface Window {
    [FACTORY_KEY]?: EngineFactory
  }
}

function gamePath(root: string, file: string): string {
  return file.startsWith('/') ? file : `/opfs/${root}/${file}`
}

export function launchArgs(root: string, args: string): string[] {
  const given = args.split(/\s+/).filter(Boolean)
  const index = given.indexOf(FS_LTX)
  if (index < 0) return [FS_LTX, gamePath(root, 'fsgame.ltx'), ...given]

  const chosen = given[index + 1]
  if (chosen) given[index + 1] = gamePath(root, chosen)
  return given
}

function loadEngineFactory(): Promise<EngineFactory> {
  const loaded = window[FACTORY_KEY]
  if (loaded) return Promise.resolve(loaded)

  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.type = 'module'
    script.textContent = [
      `import factory from ${JSON.stringify(engineModuleUrl)}`,
      `window[${JSON.stringify(FACTORY_KEY)}] = factory`,
      `window.dispatchEvent(new Event(${JSON.stringify(READY_EVENT)}))`,
    ].join('\n')

    window.addEventListener(READY_EVENT, () => resolve(window[FACTORY_KEY] as EngineFactory), {
      once: true,
    })
    script.addEventListener('error', () => reject(new Error(`failed to load ${engineModuleUrl}`)))
    document.head.append(script)
  })
}

export async function startEngine(options: EngineOptions): Promise<void> {
  const createModule = await loadEngineFactory()
  await createModule(options)
}
