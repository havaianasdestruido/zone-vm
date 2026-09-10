export interface IngestProgress {
  file: string
  done: number
  total: number
}

export type WorkerRequest =
  | { type: 'status' }
  | { type: 'ingest'; dir: FileSystemDirectoryHandle; root: string }
  | { type: 'prepare-launch'; root: string; width: number; height: number }
  | { type: 'remove'; root: string }

export type WorkerReply =
  | { type: 'status'; id: number; roots: string[] }
  | { type: 'done'; id: number }
  | { type: 'error'; id: number; error: string }

export type IdentifiedRequest = WorkerRequest & { id: number }
export type WorkerMessage = WorkerReply | { type: 'progress'; progress: IngestProgress }
