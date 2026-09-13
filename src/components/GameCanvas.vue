<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useEngineStore } from '../stores/engine'

const engine = useEngineStore()
const element = ref<HTMLCanvasElement | null>(null)
const pointerLocked = ref(false)

function syncPointerLock() {
  pointerLocked.value = document.pointerLockElement === element.value
}

function grabInput() {
  const canvas = element.value
  if (!canvas || engine.phase === 'idle') return
  canvas.focus()
  engine.enterFullscreen()
  if (document.pointerLockElement !== canvas) canvas.requestPointerLock()
}

onMounted(() => {
  engine.canvas = element.value
  document.addEventListener('pointerlockchange', syncPointerLock)
})

onUnmounted(() => document.removeEventListener('pointerlockchange', syncPointerLock))
</script>

<template>
  <canvas
    id="canvas"
    ref="element"
    tabindex="0"
    :class="{ locked: pointerLocked }"
    @contextmenu.prevent
    @click="grabInput"
  />
</template>

<style scoped>
canvas {
  height: 100%;
  position: fixed;
  inset: 0;
  z-index: 1;
  display: block;
  margin: auto;
  max-width: 100vw;
  max-height: 100vh;
  outline: none;
}

canvas.locked {
  cursor: none;
}
</style>
