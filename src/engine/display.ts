export interface Resolution {
  width: number
  height: number
}

function scaled(width: number, height: number): Resolution {
  const scale = window.devicePixelRatio || 1
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

export function screenResolution(): Resolution {
  return scaled(window.screen.width, window.screen.height)
}

export function viewportResolution(): Resolution {
  return scaled(window.innerWidth, window.innerHeight)
}
