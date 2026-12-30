/** The part somebody just finished, so that the khatma page they go back to can say so. */
let finished: { slug: string; n: number } | null = null

export const setFinished = (slug: string, n: number) => { finished = { slug, n } }
export const justFinished = (slug: string) => (finished?.slug === slug ? finished.n : null)
export const forgetFinished = () => { finished = null }
