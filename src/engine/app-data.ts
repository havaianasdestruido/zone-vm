const DEFAULT_APP_DATA = ['_appdata_']

export async function readText(dir: FileSystemDirectoryHandle, name: string) {
  try {
    const handle = await dir.getFileHandle(name)
    return (await handle.getFile()).text()
  } catch {
    return null
  }
}

export async function appDataParts(game: FileSystemDirectoryHandle) {
  const fsgame = await readText(game, 'fsgame.ltx')
  const definition = fsgame?.match(/^\$app_data_root\$[^=]*=(.*)$/m)?.[1]
  const add = definition?.split('|')[3]?.trim().replace(/\\+$/, '').toLowerCase()
  return add ? add.split('\\') : DEFAULT_APP_DATA
}
