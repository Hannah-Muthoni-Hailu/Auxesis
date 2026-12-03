import { describe, expect, it } from 'vitest'
import { loadPosts, parsePost } from './blog'

const post = (extra = '') => `---
title: Hello
description: A short description
date: 2026-11-20
tags:
  - Farmers
  - Guide
cover: /images/blog/a.jpg
coverAlt: A field
${extra}---
Some **text**.
`

describe('blog posts', () => {
  it('reads the fields Page CMS writes', () => {
    expect(parsePost('/content/blog/hello.md', post())).toEqual({
      slug: 'hello',
      title: 'Hello',
      description: 'A short description',
      date: '2026-11-20',
      tags: ['Farmers', 'Guide'],
      cover: '/images/blog/a.jpg',
      coverAlt: 'A field',
      body: 'Some **text**.',
    })
  })

  it('hides drafts and files without a title or front matter', () => {
    expect(parsePost('/content/blog/d.md', post('draft: true\n'))).toBeNull()
    expect(parsePost('/content/blog/x.md', '---\ndate: 2026-01-01\n---\nBody')).toBeNull()
    expect(parsePost('/content/blog/y.md', 'No front matter')).toBeNull()
  })

  it('lists newest first and copes with missing optional fields', () => {
    const list = loadPosts({
      '/content/blog/old.md': '---\ntitle: Old\ndate: 2026-01-01\n---\nA',
      '/content/blog/new.md': '---\ntitle: New\ndate: 2026-06-01\n---\nB',
    })
    expect(list.map((p) => p.slug)).toEqual(['new', 'old'])
    expect(list[0].tags).toEqual([])
    expect(list[0].cover).toBeUndefined()
  })
})
