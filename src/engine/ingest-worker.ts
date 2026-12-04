import { appDataParts, readText } from './app-data'
import { engineFileUrl, engineManifestUrl } from './paths'
import type { IdentifiedRequest, IngestProgress } from './protocol'

const CHUNK = 16 << 20
const SKIP_DIRS = new Set(['bin', 'directx', 'helpers', '_appdata_', 'appdata'])
const SKIP_EXT = /\.(exe|dll|pdb|txt|url|ini)$/i
const APP_DATA_SUBDIRS = ['logs', 'savedgames', 'screenshots']
const VID_MODE = /^vid_mode .*$/m
const SYNC_LANES = 8
const SYNC_REPORT_EVERY = 25

interface ManifestEntry {
  path: string
  size: number
  sha256: string
}

interface SourceFile {
  parts: string[]
  name: string
  handle: FileSystemFileHandle
}

async function gameDir(root: string) {
  return (await navigator.storage.getDirectory()).getDirectoryHandle(root, { create: true })
}

async function ensureDir(base: FileSystemDirectoryHandle, parts: string[]) {
  let dir = base
  for (const part of parts) dir = await dir.getDirectoryHandle(part, { create: true })
  return dir
}

// Memoize directory handles per operation to avoid O(N * depth) OPFS IPC lookups across files.
function createDirCache(base: FileSystemDirectoryHandle) {
  const cache = new Map<string, Promise<FileSystemDirectoryHandle>>()
  cache.set('', Promise.resolve(base))

  const get = (parts: string[]): Promise<FileSystemDirectoryHandle> => {
    const key = parts.join('/')
    const cached = cache.get(key)
    if (cached) return cached

    const parent = get(parts.slice(0, -1))
    const promise = parent.then((dir) =>
      dir.getDirectoryHandle(parts[parts.length - 1], { create: true }),
    )
    cache.set(key, promise)
    return promise
  }

  return get
}

async function existingSize(dir: FileSystemDirectoryHandle, name: string) {
  try {
    const handle = await dir.getFileHandle(name)
    return (await handle.getFile()).size
  } catch {
    return -1
  }
}

async function writeBlob(dir: FileSystemDirectoryHandle, name: string, blob: Blob) {
  const handle = await dir.getFileHandle(name, { create: true })
  const access = await handle.createSyncAccessHandle()
  try {
    access.truncate(0)
    let offset = 0
    while (offset < blob.size) {
      const bytes = new Uint8Array(await blob.slice(offset, offset + CHUNK).arrayBuffer())
      access.write(bytes, { at: offset })
      offset += bytes.byteLength
    }
    access.flush()
  } finally {
    access.close()
  }
}

async function collect(dirHandle: FileSystemDirectoryHandle, prefix: string[], out: SourceFile[]) {
  for await (const [name, handle] of dirHandle.entries()) {
    const lower = name.toLowerCase()
    if (handle.kind === 'directory') {
      if (!SKIP_DIRS.has(lower)) await collect(handle, [...prefix, lower], out)
    } else if (!SKIP_EXT.test(lower)) {
      out.push({ parts: prefix, name: lower, handle })
    }
  }
}

async function ensureAppDataDirs(game: FileSystemDirectoryHandle) {
  const root = await appDataParts(game)
  for (const sub of APP_DATA_SUBDIRS) await ensureDir(game, [...root, sub])
  return ensureDir(game, root)
}

async function ingest(sourceDir: FileSystemDirectoryHandle, root: string) {
  const files: SourceFile[] = []
  await collect(sourceDir, [], files)
  const game = await gameDir(root)

  let total = 0
  const sized = []
  for (const source of files) {
    const file = await source.handle.getFile()
    sized.push({ ...source, file })
    total += file.size
  }

  const getDir = createDirCache(game)
  let done = 0
  for (const source of sized) {
    const dir = await getDir(source.parts)
    if ((await existingSize(dir, source.name)) !== source.file.size)
      await writeBlob(dir, source.name, source.file)
    done += source.file.size
    const progress: IngestProgress = {
      file: [...source.parts, source.name].join('/'),
      done,
      total,
    }
    postMessage({ type: 'progress', progress })
  }

  await ensureAppDataDirs(game)
  await writeBlob(game, '.ingested', new Blob([new Date().toISOString()]))
}

async function sha256(blob: Blob) {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function removeRetired(game: FileSystemDirectoryHandle, retired: ManifestEntry[]) {
  for (const entry of retired) {
    const parts = entry.path.split('/')
    const name = parts.pop() as string
    let dir = game
    try {
      for (const part of parts) dir = await dir.getDirectoryHandle(part)
    } catch {
      continue
    }
    const file = await dir.getFileHandle(name).then(
      (handle) => handle.getFile(),
      () => null,
    )
    if (file && file.size === entry.size && (await sha256(file)) === entry.sha256)
      await dir.removeEntry(name)
  }
}

async function inParallel<T>(items: T[], run: (item: T) => Promise<void>) {
  let next = 0
  const lanes = Array.from({ length: Math.min(SYNC_LANES, items.length) }, async () => {
    while (next < items.length) await run(items[next++])
  })
  await Promise.all(lanes)
}

async function syncFile(
  getDir: (parts: string[]) => Promise<FileSystemDirectoryHandle>,
  entry: ManifestEntry,
) {
  const parts = entry.path.split('/')
  const name = parts.pop() as string
  const dir = await getDir(parts)
  const size = await existingSize(dir, name)
  if (size === entry.size) return
  if (entry.path === 'fsgame.ltx' && size >= 0) return
  await writeBlob(dir, name, await (await fetch(engineFileUrl(entry.path))).blob())
}

async function syncEngineData(game: FileSystemDirectoryHandle) {
  const manifest = (await (await fetch(engineManifestUrl)).json()) as {
    files: ManifestEntry[]
    retired: ManifestEntry[]
  }
  await removeRetired(game, manifest.retired)

  const getDir = createDirCache(game)
  const total = manifest.files.length
  let done = 0
  await inParallel(manifest.files, async (entry) => {
    await syncFile(getDir, entry)
    done += 1
    if (done % SYNC_REPORT_EVERY === 0 || done === total)
      postMessage({ type: 'progress', progress: { file: 'engine data', done, total } })
  })
}

async function writeDisplayConfig(game: FileSystemDirectoryHandle, width: number, height: number) {
  const dir = await ensureAppDataDirs(game)
  const current = (await readText(dir, 'user.ltx')) ?? ''
  const line = `vid_mode ${width}x${height}`
  const updated = VID_MODE.test(current) ? current.replace(VID_MODE, line) : `${line}\r\n${current}`
  if (updated !== current) await writeBlob(dir, 'user.ltx', new Blob([updated]))
}

async function prepareLaunch(root: string, width: number, height: number) {
  const game = await gameDir(root)
  await syncEngineData(game)
  await writeDisplayConfig(game, width, height)
}

async function ingestedRoots() {
  const roots: string[] = []
  for await (const [name, handle] of (await navigator.storage.getDirectory()).entries())
    if (handle.kind === 'directory' && (await existingSize(handle, '.ingested')) >= 0)
      roots.push(name)
  return roots.sort()
}

async function remove(root: string) {
  await (await navigator.storage.getDirectory()).removeEntry(root, { recursive: true })
}

onmessage = async (event: MessageEvent<IdentifiedRequest>) => {
  const request = event.data
  const { id } = request
  try {
    switch (request.type) {
      case 'status':
        postMessage({ id, type: 'status', roots: await ingestedRoots() })
        break
      case 'ingest':
        await ingest(request.dir, request.root)
        postMessage({ id, type: 'done' })
        break
      case 'prepare-launch':
        await prepareLaunch(request.root, request.width, request.height)
        postMessage({ id, type: 'done' })
        break
      case 'remove':
        await remove(request.root)
        postMessage({ id, type: 'done' })
        break
    }
  } catch (error) {
    postMessage({ id, type: 'error', error: (error as Error).message })
  }
}
