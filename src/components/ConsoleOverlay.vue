<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useEngineStore } from '../stores/engine'
import { useLogStore } from '../stores/log'

const engine = useEngineStore()
const log = useLogStore()
const element = ref<HTMLElement | null>(null)

watch(
  () => log.lines,
  async () => {
    await nextTick()
    const view = element.value
    if (view) view.scrollTop = view.scrollHeight
  },
)
</script>

<template>
  <pre ref="element" class="console" :class="{ behind: engine.phase === 'running' }">{{
    log.lines.join('\n')
  }}</pre>
</template>

<style scoped>
.console {
  position: fixed;
  inset: 0;
  z-index: 2;
  margin: 0;
  padding: 12px;
  overflow: auto;
  pointer-events: none;
  white-space: pre-wrap;
  word-break: break-word;
  font: 12px/1.45 ui-monospace, monospace;
  color: rgba(154, 214, 154, 0.72);
  background: rgba(0, 0, 0, 0.45);
  text-shadow: 0 0 2px #000;
}

.console.behind {
  z-index: -1;
}
</style>
