interface FileSystemSyncAccessHandle {
  read: (buffer: ArrayBufferView, options?: { at: number }) => number
  write: (buffer: ArrayBufferView, options?: { at: number }) => number
  truncate: (size: number) => void
  flush: () => void
  close: () => void
  getSize: () => number
}

interface FileSystemFileHandle {
  createSyncAccessHandle: () => Promise<FileSystemSyncAccessHandle>
}

interface DirectoryPickerOptions {
  id?: string
  mode?: 'read' | 'readwrite'
  startIn?: string | FileSystemHandle
}

interface Window {
  showDirectoryPicker?: (options?: DirectoryPickerOptions) => Promise<FileSystemDirectoryHandle>
}
