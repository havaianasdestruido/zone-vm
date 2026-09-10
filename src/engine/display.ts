export interface Resolution {
  width: number
  height: number
}

export function screenResolution(): Resolution {
  const scale = window.devicePixelRatio || 1
  return {
    width: Math.round(window.screen.width * scale),
    height: Math.round(window.screen.height * scale),
  }
}
