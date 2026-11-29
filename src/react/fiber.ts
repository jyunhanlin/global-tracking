// === Resolver: DOM element → raw fiber node ===

const FIBER_PREFIXES = ['__reactFiber$', '__reactInternalInstance$'] as const
const MAX_PARENT_DEPTH = 10

let cachedKey: string | null = null

/**
 * Returns the fiber of `element` or of its nearest ancestor that has one.
 * Use for context lookup (which component rendered this area).
 */
export function resolveNearestFiber(element: Element): object | null {
  let current: Element | null = element
  let depth = 0

  while (current !== null && depth <= MAX_PARENT_DEPTH) {
    const fiber = getOwnFiber(current)
    if (fiber !== null) {
      return fiber
    }
    current = current.parentElement
    depth++
  }

  return null
}

/**
 * Returns the fiber attached to `element` itself, or null. Never walks up.
 * Use when the answer must describe this exact element (e.g. "does it have onClick?").
 */
export function getOwnFiber(element: Element): object | null {
  if (cachedKey !== null) {
    const fiber = (element as any)[cachedKey]
    if (fiber != null) return fiber as object
  }

  for (const key of Object.keys(element)) {
    for (const prefix of FIBER_PREFIXES) {
      if (key.startsWith(prefix)) {
        cachedKey = key
        return (element as any)[key] as object
      }
    }
  }

  return null
}

export function resetFiberKeyCache(): void {
  cachedKey = null
}

// === Extractor: raw fiber node → component name / props ===

const MAX_STACK_DEPTH = 50

export interface FiberNode {
  type: unknown
  memoizedProps: Record<string, unknown> | null
  return: FiberNode | null
}

/** Name of the nearest function or class component above `fiber`. */
export function findComponentName(fiber: object): string | null {
  let current: FiberNode | null = (fiber as FiberNode).return
  let depth = 0

  while (current !== null && depth < MAX_STACK_DEPTH) {
    const name = getTypeName(current)
    if (name !== null) return name
    current = current.return
    depth++
  }

  return null
}

export function getFiberProps(fiber: object): Readonly<Record<string, unknown>> {
  return (fiber as FiberNode).memoizedProps ?? {}
}

function getTypeName(fiber: FiberNode): string | null {
  const type = fiber.type
  if (typeof type === 'function') {
    return (type as any).displayName ?? type.name ?? null
  }
  return null
}
