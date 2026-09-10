<script setup lang="ts">
import { onMounted } from 'vue'
import ConsoleOverlay from './components/ConsoleOverlay.vue'
import ControlPanel from './components/ControlPanel.vue'
import GameCanvas from './components/GameCanvas.vue'
import { useGamesStore } from './stores/games'

const games = useGamesStore()

onMounted(() => games.refresh())
</script>

<template>
  <GameCanvas />
  <ConsoleOverlay />
  <ControlPanel />
</template>
