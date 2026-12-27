import { unstable_isUnrecognizedActionError } from 'next/navigation'

/**
 * Runs a server action from the browser. A page opened before an update of the site can ask for an
 * action the new version doesn't know; trying again would never help, so the page is loaded anew.
 */
export async function callAction<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action()
  } catch (error) {
    if (!unstable_isUnrecognizedActionError(error)) throw error
    window.location.reload()
    // The page is on its way out: nothing after this should show an error.
    return new Promise<never>(() => undefined)
  }
}
