<script setup lang="ts">
import { useEngineStore } from '../stores/engine'

const engine = useEngineStore()
const backdropUrl = `${import.meta.env.BASE_URL}bg.avif`
</script>

<template>
  <div v-if="engine.phase === 'idle'" class="backdrop">
    <img :src="backdropUrl" alt="" />
  </div>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  opacity: 0.5;
}

img {
  max-width: 50%;
  max-height: 50%;
}
</style>
