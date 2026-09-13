import { defineStore } from 'pinia'
import { ref } from 'vue'
import { type Resolution, screenResolution } from '../engine/display'

export const DEFAULT_ARGS = '-nosplash -nointro -nogameintro'

function isValidSize(value: number) {
  return Number.isInteger(value) && value > 0
}

export const useSettingsStore = defineStore(
  'settings',
  () => {
    const detected = screenResolution()
    const fullscreen = ref(true)
    const width = ref(detected.width)
    const height = ref(detected.height)
    const argsByRoot = ref<Record<string, string>>({})

    function resolution(): Resolution {
      return isValidSize(width.value) && isValidSize(height.value)
        ? { width: width.value, height: height.value }
        : screenResolution()
    }

    function resetResolution() {
      const full = screenResolution()
      width.value = full.width
      height.value = full.height
    }

    function argsFor(root: string) {
      return argsByRoot.value[root] ?? DEFAULT_ARGS
    }

    function setArgs(root: string, args: string) {
      argsByRoot.value[root] = args
    }

    function forgetArgs(root: string) {
      delete argsByRoot.value[root]
    }

    return {
      fullscreen,
      width,
      height,
      argsByRoot,
      resolution,
      resetResolution,
      argsFor,
      setArgs,
      forgetArgs,
    }
  },
  { persist: { key: 'zone-vm:settings' } },
)
