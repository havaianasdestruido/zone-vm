const base = `${import.meta.env.BASE_URL}xray/`

export const engineModuleUrl = `${base}xr_3da.js`
export const engineWasmUrl = `${base}xr_3da.wasm`
export const engineManifestUrl = `${base}engine_data.json`

export function engineFileUrl(path: string): string {
  return `${base}engine/${path}`
}
