import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import { screenResolution } from '../engine/display'
import { launchArgs, startEngine } from '../engine/runtime'
import { useGamesStore } from './games'
import { useLogStore } from './log'

const MENU_REACHED = /^Starting engine\.\.\./
const ENGINE_SHUT_DOWN = /^\* \[\d+\] KERNEL:quit/i

export type EnginePhase = 'idle' | 'preparing' | 'booting' | 'running'

export const useEngineStore = defineStore('engine', () => {
  const games = useGamesStore()
  const log = useLogStore()
  const phase = ref<EnginePhase>('idle')
  const extraArgs = ref('')
  const canvas = shallowRef<HTMLCanvasElement | null>(null)

  function print(...parts: unknown[]) {
    const line = parts.join(' ')
    if (MENU_REACHED.test(line)) phase.value = 'running'
    if (ENGINE_SHUT_DOWN.test(line)) location.reload()
    log.append(line)
  }

  print(`crossOriginIsolated=${crossOriginIsolated}`)
  if (!crossOriginIsolated)
    print('WARNING: page is not cross-origin isolated, so engine threads will fail')

  async function launch() {
    const element = canvas.value
    const root = games.selected
    if (!element || !root || phase.value !== 'idle') return

    const { width, height } = screenResolution()
    phase.value = 'preparing'
    try {
      await games.prepareLaunch(root, width, height)
    } catch (error) {
      print('engine data sync failed: ' + (error as Error).message)
      phase.value = 'idle'
      return
    }

    element.width = width
    element.height = height
    phase.value = 'booting'

    const args = launchArgs(root, extraArgs.value)
    print('launching: ' + args.join(' '))
    await startEngine({ canvas: element, arguments: args, print, printErr: print })
    element.focus()
  }

  return { phase, extraArgs, canvas, launch }
})
