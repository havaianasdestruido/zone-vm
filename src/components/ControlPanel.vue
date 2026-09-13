<script setup lang="ts">
import { computed } from 'vue'
import { useEngineStore } from '../stores/engine'
import { useGamesStore } from '../stores/games'
import { useSettingsStore } from '../stores/settings'

const games = useGamesStore()
const engine = useEngineStore()
const settings = useSettingsStore()

const canLaunch = computed(() => !games.busy && games.selected !== '')

function confirmRemove(root: string) {
  if (confirm(`Delete "${root}" from OPFS? The ingested game files are lost.`))
    games.removeGame(root)
}
</script>

<template>
  <div v-if="engine.phase === 'idle'" class="panel">
    <div class="row">
      <button :disabled="games.busy" @click="games.addFolder()">Add game folder</button>
      <button :disabled="!canLaunch" @click="engine.launch()">Launch</button>
    </div>

    <ul v-if="games.roots.length" class="games">
      <li v-for="root in games.roots" :key="root" :class="{ active: root === games.selected }">
        <button class="name" :disabled="games.busy" @click="games.selected = root">{{ root }}</button>
        <button class="remove" :disabled="games.busy" @click="confirmRemove(root)">&times;</button>
      </li>
    </ul>

    <input v-model="engine.args" type="text" :disabled="games.busy" placeholder="engine args" />

    <div class="row resolution">
      <input
        v-model.number="settings.width"
        type="number"
        min="1"
        step="1"
        :disabled="games.busy"
        aria-label="Width"
      />
      <span>&times;</span>
      <input
        v-model.number="settings.height"
        type="number"
        min="1"
        step="1"
        :disabled="games.busy"
        aria-label="Height"
      />
    </div>

    <div class="row options">
      <label class="toggle">
        <input v-model="settings.fullscreen" type="checkbox" :disabled="games.busy" />
        Fullscreen
      </label>
      <button
        class="reset"
        :disabled="games.busy"
        title="Reset to the screen's full resolution"
        @click="settings.resetResolution()"
      >
        Reset
      </button>
    </div>

    <progress
      v-if="games.progress"
      :value="games.progress.done"
      :max="games.progress.total"
    ></progress>

    <p class="status">{{ games.status }}</p>

    <p class="links">
      <a href="https://github.com/x8BitRain/zone-vm" target="_blank" rel="noreferrer">Github</a>
      <a href="https://github.com/OpenXRay/xray-16" target="_blank" rel="noreferrer">OpenXRay</a>
    </p>
  </div>
</template>

<style scoped>
.panel {
  position: fixed;
  top: 12px;
  left: 12px;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 300px;
  padding: 10px;
  border: 1px solid #33333d;
  background: rgba(12, 12, 15, 0.82);
  font: 12px/1.4 ui-monospace, monospace;
  color: #ccc;
}

.row {
  display: flex;
  gap: 6px;
}

button {
  background: #2d2d36;
  color: #eee;
  border: 1px solid #555;
  padding: 4px 10px;
  cursor: pointer;
  font: inherit;
}

button:disabled {
  opacity: 0.4;
  cursor: default;
}

.games {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.games li {
  display: flex;
  gap: 4px;
}

.games .name {
  flex: 1;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
}

.games .active .name {
  border-color: #8a8;
  color: #cfc;
}

input[type='text'],
input[type='number'] {
  background: #222;
  color: #ddd;
  border: 1px solid #444;
  padding: 3px 6px;
  font: inherit;
}

.resolution {
  align-items: center;
}

.resolution input {
  flex: 1;
  width: 0;
}

.options {
  align-items: center;
  justify-content: space-between;
}

.reset {
  padding: 1px 8px;
  font-size: 11px;
}

progress {
  width: 100%;
}

.status {
  margin: 0;
  color: #888;
  overflow-wrap: anywhere;
}

.toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #ccc;
  cursor: pointer;
}

.toggle input {
  margin: 0;
  accent-color: #8a8;
}

.links {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin: 0;
}

.links a {
  color: #888;
  text-decoration: underline;
}

.links a:hover {
  color: #cfc;
}
</style>
