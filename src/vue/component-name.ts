import type { Instance } from './vnode-tree'

// Vue's own components that wrap the user's markup. KeepAlive has a marker;
// the transition components have none up to 3.5, so their names are compared.
const BUILT_IN_NAMES = new Set(['Transition', 'BaseTransition', 'TransitionGroup'])

/**
 * Name of the nearest named component, starting at `instance`: the component
 * whose rendered tree contains the element, then its parents.
 */
export function findComponentName(instance: Instance): string | null {
  for (let current: Instance | null = instance; current !== null; current = current.parent) {
    const name = nameOf(current.type)
    if (name !== null) return name
  }
  return null
}

function nameOf(type: unknown): string | null {
  if (type === null || (typeof type !== 'object' && typeof type !== 'function')) return null
  const component = type as {
    name?: unknown
    displayName?: unknown
    __name?: unknown
    __isKeepAlive?: unknown
  }
  if (component.__isKeepAlive === true) return null

  // Function components: displayName, then the function name.
  // Object components: name, then the name the compiler infers for <script setup>.
  const candidates =
    typeof type === 'function'
      ? [component.displayName, component.name]
      : [component.name, component.__name]
  const name = candidates.find((value) => typeof value === 'string' && value !== '') as
    | string
    | undefined
  if (name === undefined || BUILT_IN_NAMES.has(name)) return null
  return name
}
