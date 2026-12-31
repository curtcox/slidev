import type { SlideRoute } from '@slidev/types'
import { describe, expect, it } from 'vitest'
import { buildSlideLookup } from './slideLookup'

function slide(no: number, routeAlias?: string) {
  return {
    no,
    meta: {
      slide: {
        frontmatter: { routeAlias },
      },
    },
  } as unknown as SlideRoute
}

describe('buildSlideLookup', () => {
  const intro = slide(1, 'intro')
  const plain = slide(2)
  const again = slide(3, 'intro')
  const bare = { no: 4, meta: {} } as unknown as SlideRoute
  const find = buildSlideLookup([intro, plain, again, bare])

  it('finds a slide by number, given as a number or a string', () => {
    expect(find(2)).toBe(plain)
    expect(find('2')).toBe(plain)
    expect(find(4)).toBe(bare)
  })

  it('finds the first slide with an alias', () => {
    expect(find('intro')).toBe(intro)
  })

  it('finds nothing for an unknown slide', () => {
    expect(find(9)).toBeUndefined()
    expect(find('undefined')).toBeUndefined()
    expect(find('')).toBeUndefined()
  })

  it('prefers a number over an alias that looks like one', () => {
    const second = slide(2)
    expect(buildSlideLookup([
      slide(1, '2'),
      second,
    ])('2')).toBe(second)
  })
})
