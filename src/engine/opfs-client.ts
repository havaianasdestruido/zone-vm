import type { IngestProgress, WorkerMessage, WorkerReply, WorkerRequest } from './protocol'

const STATUS_TIMEOUT_MS = 15000

interface PendingRequest {
  resolve: (reply: WorkerReply) => void
  reject: (reason: Error) => void
}

export interface OpfsClient {
  status: () => Promise<string[]>
  ingest: (dir: FileSystemDirectoryHandle, root: string) => Promise<void>
  prepareLaunch: (root: string, width: number, height: number) => Promise<void>
  remove: (root: string) => Promise<void>
}

export function createOpfsClient(onProgress: (progress: IngestProgress) => void): OpfsClient {
  const worker = new Worker(new URL('./ingest-worker.ts', import.meta.url), { type: 'module' })
  const pending = new Map<number, PendingRequest>()
  let nextId = 0

  worker.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
    const reply = event.data
    if (reply.type === 'progress') {
      onProgress(reply.progress)
      return
    }
    const request = pending.get(reply.id)
    if (!request) return
    pending.delete(reply.id)
    if (reply.type === 'error') request.reject(new Error(reply.error))
    else request.resolve(reply)
  })

  function failAll(reason: string) {
    for (const request of pending.values()) request.reject(new Error(reason))
    pending.clear()
  }

  worker.addEventListener('error', (event) =>
    failAll(`ingest worker failed: ${event.message || 'script did not load'}`),
  )
  worker.addEventListener('messageerror', () => failAll('ingest worker sent an unreadable message'))

  function ask(message: WorkerRequest, timeoutMs?: number) {
    const id = nextId++
    return new Promise<WorkerReply>((resolve, reject) => {
      pending.set(id, { resolve, reject })
      worker.postMessage({ ...message, id })
      if (!timeoutMs) return
      setTimeout(() => {
        if (!pending.delete(id)) return
        reject(new Error(`ingest worker did not answer '${message.type}' in ${timeoutMs / 1000}s`))
      }, timeoutMs)
    })
  }

  return {
    async status() {
      const reply = await ask({ type: 'status' }, STATUS_TIMEOUT_MS)
      return reply.type === 'status' ? reply.roots : []
    },
    async ingest(dir, root) {
      await ask({ type: 'ingest', dir, root })
    },
    async prepareLaunch(root, width, height) {
      await ask({ type: 'prepare-launch', root, width, height })
    },
    async remove(root) {
      await ask({ type: 'remove', root })
    },
  }
}
