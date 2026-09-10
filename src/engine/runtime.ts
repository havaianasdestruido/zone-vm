import { engineModuleUrl } from './paths'

const BASE_ARGS = ['-nosplash', '-nointro', '-nogameintro']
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

export function launchArgs(root: string, extra: string): string[] {
  return [
    ...BASE_ARGS,
    '-fsltx',
    `/opfs/${root}/fsgame.ltx`,
    ...extra.split(/\s+/).filter(Boolean),
  ]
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
