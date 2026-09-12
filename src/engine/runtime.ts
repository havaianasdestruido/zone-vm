import { engineModuleUrl, engineWasmUrl } from './paths'

const FS_LTX = '-fsltx'
const FACTORY_KEY = '__xrayEngineFactory'
const READY_EVENT = 'xray-engine-loaded'
const DECODED_LENGTH = 'X-Decoded-Length'

type WasmReceiver = (instance: WebAssembly.Instance, module: WebAssembly.Module) => void

export interface EngineOptions {
  canvas: HTMLCanvasElement
  arguments: string[]
  print: (...parts: unknown[]) => void
  printErr: (...parts: unknown[]) => void
  instantiateWasm?: (imports: WebAssembly.Imports, receive: WasmReceiver) => object
}

type EngineFactory = (options: EngineOptions) => Promise<unknown>

export interface DownloadedEngine {
  factory: EngineFactory
  module: WebAssembly.Module
  bytes: number
  fromCache: boolean
}

export type DownloadProgress = (loaded: number, total: number) => void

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

function expectedLength(response: Response): number {
  const decoded = response.headers.get(DECODED_LENGTH)
  if (decoded) return Number(decoded)
  if (response.headers.has('Content-Encoding')) return 0
  return Number(response.headers.get('Content-Length') ?? 0)
}

async function countBytes(response: Response, onProgress: DownloadProgress): Promise<number> {
  const total = expectedLength(response)
  const reader = (response.body as ReadableStream<Uint8Array>).getReader()
  let loaded = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return loaded
    loaded += value.byteLength
    onProgress(loaded, total)
  }
}

function servedFromCache(url: string): boolean {
  const entries = performance.getEntriesByName(new URL(url, location.href).href)
  const entry = entries.at(-1) as PerformanceResourceTiming | undefined
  return entry ? entry.transferSize < entry.encodedBodySize : false
}

export async function downloadEngine(onProgress: DownloadProgress): Promise<DownloadedEngine> {
  const factory = loadEngineFactory()
  const response = await fetch(engineWasmUrl, { credentials: 'same-origin' })
  if (!response.ok) throw new Error(`${engineWasmUrl} answered HTTP ${response.status}`)

  const bytes = countBytes(response.clone(), onProgress)
  const module = await WebAssembly.compileStreaming(response)
  return {
    factory: await factory,
    module,
    bytes: await bytes,
    fromCache: servedFromCache(engineWasmUrl),
  }
}

function instantiateFrom(module: WebAssembly.Module, printErr: EngineOptions['printErr']) {
  return (imports: WebAssembly.Imports, receive: WasmReceiver) => {
    WebAssembly.instantiate(module, imports).then(
      (instance) => receive(instance, module),
      (error: Error) => printErr('engine instantiation failed: ' + error.message),
    )
    return {}
  }
}

export async function startEngine(options: EngineOptions, engine?: DownloadedEngine): Promise<void> {
  if (!engine) {
    const createModule = await loadEngineFactory()
    await createModule(options)
    return
  }
  const instantiateWasm = instantiateFrom(engine.module, options.printErr)
  await engine.factory({ ...options, instantiateWasm })
}
