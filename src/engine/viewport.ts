const FROZEN_EVENTS: [EventTarget, string][] = [[window, 'resize']]

function swallow(event: Event) {
  event.stopImmediatePropagation()
}

export function freezeEngineViewport(): void {
  for (const [target, type] of FROZEN_EVENTS) target.addEventListener(type, swallow, true)
}
