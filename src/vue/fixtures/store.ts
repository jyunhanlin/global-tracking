import { ref } from 'vue'

// Shared by the feature fixtures: one change re-renders each of them, so that
// their static children lose `el` in the production build.
export const count = ref(0)

let release: () => void = () => {}
let gate = Promise.resolve()

/** Makes the next AsyncPanel wait until the returned function is called. */
export function holdAsyncPanel(): () => void {
  gate = new Promise<void>((resolve) => (release = resolve))
  return () => release()
}

export function waitForGate(): Promise<void> {
  return gate
}
