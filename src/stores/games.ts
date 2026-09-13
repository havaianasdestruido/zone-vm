import { defineStore } from 'pinia'
import { ref } from 'vue'
import { forgetFolder, saveFolder } from '../engine/folders'
import { createOpfsClient } from '../engine/opfs-client'
import type { IngestProgress } from '../engine/protocol'
import { useLogStore } from './log'
import { useSettingsStore } from './settings'

function rootName(folderName: string) {
  return folderName.toLowerCase().replace(/[^a-z0-9_]+/g, '-').replace(/^-+|-+$/g, '') || 'game'
}

export const useGamesStore = defineStore('games', () => {
  const log = useLogStore()
  const settings = useSettingsStore()
  const roots = ref<string[]>([])
  const selected = ref('')
  const status = ref('checking game files...')
  const progress = ref<IngestProgress | null>(null)
  const busy = ref(false)

  const opfs = createOpfsClient((update) => {
    progress.value = update
  })

  async function refresh(prefer?: string) {
    try {
      roots.value = await opfs.status()
      if (prefer && roots.value.includes(prefer)) selected.value = prefer
      if (!roots.value.includes(selected.value)) selected.value = roots.value[0] ?? ''
      status.value = roots.value.length
        ? `${roots.value.length} game${roots.value.length > 1 ? 's' : ''} added`
        : ''
    } catch (error) {
      status.value = 'OPFS unavailable: ' + (error as Error).message
      log.append('OPFS unavailable: ' + (error as Error).message)
    }
  }

  async function addFolder() {
    let root: string | undefined
    busy.value = true
    try {
      if (!window.showDirectoryPicker)
        throw new Error('this browser has no File System Access API; use Chrome')
      const dir = await window.showDirectoryPicker({ id: 'stalker', mode: 'readwrite' })
      root = rootName(dir.name)
      status.value = `scanning ${dir.name}...`
      await opfs.ingest(dir, root)
      await saveFolder(root, dir)
      log.append(`ingestion complete: ${root}`)
    } catch (error) {
      log.append('ingestion failed: ' + (error as Error).message)
    } finally {
      progress.value = null
      busy.value = false
      await refresh(root)
    }
  }

  async function removeGame(root: string) {
    busy.value = true
    try {
      await opfs.remove(root)
      await forgetFolder(root)
      settings.forgetArgs(root)
      log.append(`removed from OPFS: ${root}`)
    } catch (error) {
      log.append('removal failed: ' + (error as Error).message)
    } finally {
      busy.value = false
      await refresh()
    }
  }

  async function prepareLaunch(root: string, width: number, height: number) {
    await opfs.prepareLaunch(root, width, height)
  }

  return { roots, selected, status, progress, busy, refresh, addFolder, removeGame, prepareLaunch }
})
