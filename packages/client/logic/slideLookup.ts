import type { SlideRoute } from '@slidev/types'

/**
 * Index the slides by number and by `routeAlias`, so that finding one does not scan the whole deck.
 * When two slides share an alias, the first one wins.
 */
export function buildSlideLookup(list: SlideRoute[]) {
  const byNo = new Map<number, SlideRoute>()
  const byAlias = new Map<string, SlideRoute>()
  for (const slide of list) {
    if (!byNo.has(slide.no))
      byNo.set(slide.no, slide)
    const alias = slide.meta.slide?.frontmatter.routeAlias
    if (alias != null && !byAlias.has(String(alias)))
      byAlias.set(String(alias), slide)
  }
  return (no: number | string) => byNo.get(+no) ?? byAlias.get(String(no))
}
