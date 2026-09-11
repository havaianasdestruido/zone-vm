const ARGS_KEY_PREFIX = 'zone-vm:args:'
const FULLSCREEN_KEY = 'zone-vm:fullscreen'

export const DEFAULT_ARGS = '-nosplash -nointro -nogameintro'

export function readArgs(root: string): string {
  return localStorage.getItem(ARGS_KEY_PREFIX + root) ?? DEFAULT_ARGS
}

export function writeArgs(root: string, args: string): void {
  localStorage.setItem(ARGS_KEY_PREFIX + root, args)
}

export function forgetArgs(root: string): void {
  localStorage.removeItem(ARGS_KEY_PREFIX + root)
}

export function readFullscreen(): boolean {
  return localStorage.getItem(FULLSCREEN_KEY) === 'true'
}

export function writeFullscreen(enabled: boolean): void {
  localStorage.setItem(FULLSCREEN_KEY, String(enabled))
}
