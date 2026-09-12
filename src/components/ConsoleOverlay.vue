<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useEngineStore } from '../stores/engine'
import { useLogStore } from '../stores/log'

const engine = useEngineStore()
const log = useLogStore()
const element = ref<HTMLElement | null>(null)
const text = computed(() => (log.status ? [...log.lines, log.status] : log.lines).join('\n'))

watch(text, async () => {
  await nextTick()
  const view = element.value
  if (view) view.scrollTop = view.scrollHeight
})
</script>

<template>
  <pre ref="element" class="console" :class="{ behind: engine.phase === 'running' }">{{
    text
  }}</pre>
</template>

<style scoped>
.console {
  position: fixed;
  inset: 0;
  z-index: 2;
  margin: 0;
  padding: 25% 12px 12px 12px;
  overflow: auto;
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
