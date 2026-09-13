import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import { writableFolder } from '../engine/folders'
import { type DownloadedEngine, downloadEngine, launchArgs, startEngine } from '../engine/runtime'
import { startSync } from '../engine/sync-client'
import { freezeEngineViewport } from '../engine/viewport'
import { useGamesStore } from './games'
import { useLogStore } from './log'
import { DEFAULT_ARGS, useSettingsStore } from './settings'

const MENU_REACHED = /^Starting engine\.\.\./
const ENGINE_SHUT_DOWN = /^\* \[\d+\] KERNEL:quit/i
const MEGABYTE = 1 << 20

export type EnginePhase = 'idle' | 'preparing' | 'booting' | 'running'

function megabytes(bytes: number) {
  return (bytes / MEGABYTE).toFixed(1)
}

function downloadStatus(loaded: number, total: number) {
  if (!total) return `downloading engine: ${megabytes(loaded)} MB`
  if (loaded >= total) return 'compiling engine...'
  const percent = Math.floor((loaded / total) * 100)
  return `downloading engine: ${megabytes(loaded)} / ${megabytes(total)} MB (${percent}%)`
}

export const useEngineStore = defineStore('engine', () => {
  const games = useGamesStore()
  const log = useLogStore()
  const settings = useSettingsStore()
  const phase = ref<EnginePhase>('idle')
  const args = computed({
    get: () => (games.selected ? settings.argsFor(games.selected) : DEFAULT_ARGS),
    set: (value: string) => {
      if (games.selected) settings.setArgs(games.selected, value)
    },
  })
  const canvas = shallowRef<HTMLCanvasElement | null>(null)
  let download: Promise<DownloadedEngine | undefined> | undefined

  watch(
    () => games.progress,
    (update) => {
      if (phase.value === 'preparing' && update)
        print(`syncing engine data: ${update.done}/${update.total}`)
    },
  )

  function print(...parts: unknown[]) {
    const line = parts.join(' ')
    if (MENU_REACHED.test(line)) phase.value = 'running'
    if (ENGINE_SHUT_DOWN.test(line)) location.reload()
    log.append(line)
  }

  print(`crossOriginIsolated=${crossOriginIsolated}`)
  if (!crossOriginIsolated)
    print('WARNING: page is not cross-origin isolated, so engine threads will fail')

  async function fetchEngine(): Promise<DownloadedEngine | undefined> {
    const started = performance.now()
    let shown = ''
    try {
      const engine = await downloadEngine((loaded, total) => {
        const line = downloadStatus(loaded, total)
        if (line !== shown) log.setStatus((shown = line))
      })
      const seconds = ((performance.now() - started) / 1000).toFixed(1)
      const source = engine.fromCache ? 'from browser cache' : 'downloaded'
      print(`engine ready in ${seconds} s (${megabytes(engine.bytes)} MB ${source})`)
      return engine
    } catch (error) {
      print(`engine preload failed, it loads at launch instead: ${(error as Error).message}`)
      return undefined
    } finally {
      log.setStatus('')
    }
  }

  function enterFullscreen() {
    if (!settings.fullscreen || document.fullscreenElement) return
    document.documentElement
      .requestFullscreen()
      .catch((error: Error) => print('fullscreen refused: ' + error.message))
  }

  async function launch() {
    const element = canvas.value
    const root = games.selected
    if (!element || !root || phase.value !== 'idle') return

    enterFullscreen()
    const disk = writableFolder(root).catch(() => undefined)
    download ??= fetchEngine()

    const { width, height } = settings.resolution()
    phase.value = 'preparing'
    try {
      await games.prepareLaunch(root, width, height)
    } catch (error) {
      print('engine data sync failed: ' + (error as Error).message)
      phase.value = 'idle'
      return
    }

    const engine = await download

    element.width = width
    element.height = height
    phase.value = 'booting'

    freezeEngineViewport()

    const launched = launchArgs(root, args.value)
    print('launching: ' + launched.join(' '))
    await startEngine({ canvas: element, arguments: launched, print, printErr: print }, engine)
    element.focus()

    const folder = await disk
    if (folder) startSync(root, folder, print)
    else print('saves stay in the browser; add the game folder again to also keep them on disk')
  }

  return { phase, args, canvas, enterFullscreen, launch }
})
