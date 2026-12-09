// === Resolver: DOM element → raw fiber node ===

const FIBER_PREFIXES = ['__reactFiber$', '__reactInternalInstance$'] as const
const MAX_PARENT_DEPTH = 10

export interface FiberLookup {
  /**
   * Returns the fiber attached to `element` itself, or null. Never walks up.
   * Use when the answer must describe this exact element (e.g. "does it have onClick?").
   */
  own(element: Element): object | null
  /**
   * Returns the fiber of `element` or of its nearest ancestor that has one.
   * Use for context lookup (which component rendered this area).
   */
  nearest(element: Element): object | null
}

/** Creates a lookup with its own cache of the fiber property name. */
export function createFiberLookup(): FiberLookup {
  // React adds a random suffix to the property name, one per copy of React.
  // The cache holds the last name found; on a miss, the scan below finds the
  // name of another copy.
  let cachedKey: string | null = null

  function own(element: Element): object | null {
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

  function nearest(element: Element): object | null {
    let current: Element | null = element
    let depth = 0

    while (current !== null && depth <= MAX_PARENT_DEPTH) {
      const fiber = own(current)
      if (fiber !== null) return fiber
      current = current.parentElement
      depth++
    }

    return null
  }

  return { own, nearest }
}

// === Extractor: raw fiber node → component name / props ===

const MAX_STACK_DEPTH = 50

interface FiberNode {
  type: unknown
  memoizedProps: Record<string, unknown> | null
  return: FiberNode | null
}

/** Name of the nearest function, class or forwardRef component above `fiber`. */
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

type NamedFunction = Function & { displayName?: string }

function getTypeName(fiber: FiberNode): string | null {
  const type = fiber.type
  if (typeof type === 'function') {
    return functionName(type)
  }
  // forwardRef: the type is an object, and the named function is in type.render.
  // User code sets displayName on the object, so read it before the render function.
  if (typeof type === 'object' && type !== null) {
    const { displayName, render } = type as { displayName?: string; render?: unknown }
    if (typeof render === 'function') {
      return displayName || functionName(render)
    }
  }
  return null
}

// `||`, not `??`: an anonymous function has the name '', and an empty name
// must not stop the walk to the nearest named component.
function functionName(fn: NamedFunction): string | null {
  return fn.displayName || fn.name || null
}
