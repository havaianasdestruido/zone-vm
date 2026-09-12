const WASM_PATH = '/xray/xr_3da.wasm'
const WASM_KEY = 'xr_3da.wasm'

interface Env {
  ENGINE_WASM: R2Bucket
}

function wasmHeaders(object: R2Object, cacheControl = 'no-cache') {
  return {
    'Content-Type': 'application/wasm',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Cache-Control': cacheControl,
    'X-Decoded-Length': String(object.size),
    ETag: object.httpEtag,
  }
}

function hasCurrentCopy(request: Request, object: R2Object) {
  const tags = request.headers.get('If-None-Match')?.split(',') ?? []
  return tags.some((tag) => tag.trim().replace(/^W\//, '') === object.httpEtag)
}

function edgeKey(url: URL, object: R2Object) {
  return new Request(`${url.origin}${WASM_PATH}?etag=${object.etag}`)
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname !== WASM_PATH) return new Response('not found', { status: 404 })

    const current = await env.ENGINE_WASM.head(WASM_KEY)
    if (!current) return new Response(`${WASM_KEY} is not in R2`, { status: 502 })
    if (hasCurrentCopy(request, current))
      return new Response(null, { status: 304, headers: wasmHeaders(current) })

    const cached = await caches.default.match(edgeKey(url, current))
    if (cached) return new Response(cached.body, { headers: wasmHeaders(current) })

    const object = await env.ENGINE_WASM.get(WASM_KEY)
    if (!object) return new Response(`${WASM_KEY} is not in R2`, { status: 502 })

    const [body, copy] = object.body.tee()
    const edgeCopy = new Response(copy, {
      headers: wasmHeaders(object, 'public, max-age=31536000, immutable'),
    })
    ctx.waitUntil(caches.default.put(edgeKey(url, object), edgeCopy))
    return new Response(body, { headers: wasmHeaders(object) })
  },
}
