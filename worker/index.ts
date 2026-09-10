const WASM_PATH = '/xray/xr_3da.wasm'
const WASM_KEY = 'xr_3da.wasm'

interface Env {
  ENGINE_WASM: R2Bucket
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (new URL(request.url).pathname !== WASM_PATH) return new Response('not found', { status: 404 })

    const object = await env.ENGINE_WASM.get(WASM_KEY)
    if (!object) return new Response(`${WASM_KEY} is not in R2`, { status: 502 })

    return new Response(object.body, {
      headers: {
        'Content-Type': 'application/wasm',
        'Content-Length': String(object.size),
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Cache-Control': 'public, max-age=31536000, immutable',
        ETag: object.httpEtag,
      },
    })
  },
}
