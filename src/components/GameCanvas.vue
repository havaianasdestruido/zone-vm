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
  position: fixed;
  inset: 0;
  z-index: 0;
  display: block;
  width: 100vw;
  height: 100vh;
  background: #000;
  outline: none;
}

canvas.locked {
  cursor: none;
}
</style>
