import type { SyncMessage, SyncRequest } from './protocol'

export function startSync(root: string, disk: FileSystemDirectoryHandle, print: (line: string) => void) {
  const worker = new Worker(new URL('./sync-worker.ts', import.meta.url), { type: 'module' })
  worker.addEventListener('message', (event: MessageEvent<SyncMessage>) => {
    const message = event.data
    if (message.type === 'synced') print(`saved to disk: ${message.path}`)
    else print(`disk sync failed${message.path ? ` for ${message.path}` : ''}: ${message.error}`)
  })
  const request: SyncRequest = { root, disk }
  worker.postMessage(request)
}
