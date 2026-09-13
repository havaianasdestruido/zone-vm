const DATABASE = 'zone-vm'
const STORE = 'folders'
const READ_WRITE = { mode: 'readwrite' } as const

let database: Promise<IDBDatabase> | undefined

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  database ??= openDatabase()
  const store = (await database).transaction(STORE, mode).objectStore(STORE)
  return new Promise<T>((resolve, reject) => {
    const request = action(store)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveFolder(root: string, folder: FileSystemDirectoryHandle) {
  await run('readwrite', (store) => store.put(folder, root))
}

export async function forgetFolder(root: string) {
  await run('readwrite', (store) => store.delete(root))
}

export async function writableFolder(root: string) {
  const folder = await run<FileSystemDirectoryHandle | undefined>('readonly', (store) => store.get(root))
  if (!folder) return undefined
  if ((await folder.queryPermission(READ_WRITE)) === 'granted') return folder
  return (await folder.requestPermission(READ_WRITE)) === 'granted' ? folder : undefined
}
