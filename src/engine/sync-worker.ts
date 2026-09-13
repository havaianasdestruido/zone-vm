import { appDataParts } from './app-data'
import type { SyncMessage, SyncRequest } from './protocol'

const POLL_MS = 5000
const LIVE_REFRESH_MS = 60_000
const SYNCED_FOLDERS = ['savedgames', 'screenshots', 'logs']
const LIVE_FOLDERS = new Set(['logs'])

interface FileState {
  size: number
  modified: number
  syncedModified: number
  syncedAt: number
}

const states = new Map<string, FileState>()
let timer: ReturnType<typeof setTimeout> | undefined

function report(message: SyncMessage) {
  postMessage(message)
}

async function directory(base: FileSystemDirectoryHandle, parts: string[], create: boolean) {
  let dir = base
  for (const part of parts) dir = await dir.getDirectoryHandle(part, { create })
  return dir
}

async function* filesIn(
  dir: FileSystemDirectoryHandle,
  prefix: string[],
): AsyncGenerator<[string[], FileSystemFileHandle]> {
  for await (const [name, handle] of dir.entries()) {
    if (handle.kind === 'directory') yield* filesIn(handle, [...prefix, name])
    else yield [[...prefix, name], handle]
  }
}

async function diskIsNewer(target: FileSystemDirectoryHandle, name: string, modified: number) {
  try {
    const existing = await (await target.getFileHandle(name)).getFile()
    return existing.lastModified >= modified
  } catch {
    return false
  }
}

async function copyToDisk(file: File, disk: FileSystemDirectoryHandle, parts: string[]) {
  const name = parts[parts.length - 1]
  const target = await directory(disk, parts.slice(0, -1), true)
  if (await diskIsNewer(target, name, file.lastModified)) return false
  const writable = await (await target.getFileHandle(name, { create: true })).createWritable()
  await writable.write(file)
  await writable.close()
  return true
}

function isDue(folder: string, previous: FileState | undefined, current: FileState, now: number) {
  if (current.modified === current.syncedModified) return false
  const settled = previous?.size === current.size && previous.modified === current.modified
  return settled || (LIVE_FOLDERS.has(folder) && now - current.syncedAt >= LIVE_REFRESH_MS)
}

async function poll(game: FileSystemDirectoryHandle, disk: FileSystemDirectoryHandle, appData: string[]) {
  const now = Date.now()
  for (const folder of SYNCED_FOLDERS) {
    const prefix = [...appData, folder]
    let source: FileSystemDirectoryHandle
    try {
      source = await directory(game, prefix, false)
    } catch {
      continue
    }
    for await (const [parts, handle] of filesIn(source, prefix)) {
      const path = parts.join('/')
      let file: File
      try {
        file = await handle.getFile()
      } catch {
        continue
      }
      const previous = states.get(path)
      const current: FileState = {
        size: file.size,
        modified: file.lastModified,
        syncedModified: previous?.syncedModified ?? -1,
        syncedAt: previous?.syncedAt ?? 0,
      }
      states.set(path, current)
      if (!isDue(folder, previous, current, now)) continue
      current.syncedModified = current.modified
      current.syncedAt = now
      try {
        const written = await copyToDisk(file, disk, parts)
        if (written && !LIVE_FOLDERS.has(folder)) report({ type: 'synced', path })
      } catch (error) {
        report({ type: 'error', path, error: (error as Error).message })
      }
    }
  }
}

onmessage = async (event: MessageEvent<SyncRequest>) => {
  clearTimeout(timer)
  const { root, disk } = event.data
  try {
    const game = await (await navigator.storage.getDirectory()).getDirectoryHandle(root)
    const appData = await appDataParts(game)
    const tick = async () => {
      await poll(game, disk, appData).catch((error: Error) =>
        report({ type: 'error', path: '', error: error.message }),
      )
      timer = setTimeout(tick, POLL_MS)
    }
    void tick()
  } catch (error) {
    report({ type: 'error', path: '', error: (error as Error).message })
  }
}
