import { defineStore } from 'pinia'
import { ref } from 'vue'

const MAX_LINES = 2000
const FLUSH_MS = 50

export const useLogStore = defineStore('log', () => {
  const lines = ref<string[]>([])
  const buffered: string[] = []
  let flushScheduled = false

  function flush() {
    flushScheduled = false
    lines.value = [...lines.value, ...buffered].slice(-MAX_LINES)
    buffered.length = 0
  }

  function append(line: string) {
    buffered.push(line)
    if (flushScheduled) return
    flushScheduled = true
    setTimeout(flush, FLUSH_MS)
  }

  return { lines, append }
})
