import { parse } from 'yaml'

export interface Post {
  slug: string
  title: string
  description: string
  /** ISO date, for example 2026-11-20. */
  date: string
  tags: string[]
  cover?: string
  coverAlt: string
  body: string
}

// Blog posts are markdown files in content/blog, edited through Page CMS (see .pages.yml).
const files = import.meta.glob('/content/blog/*.md', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/

function text(v: unknown) {
  return typeof v === 'string' ? v.trim() : v instanceof Date ? v.toISOString().slice(0, 10) : ''
}

/** Turns one markdown file into a post. Returns null for drafts and files that are missing a title. */
export function parsePost(path: string, raw: string): Post | null {
  const match = FRONTMATTER.exec(raw)
  if (!match) return null
  let data: Record<string, unknown>
  try {
    data = (parse(match[1]) as Record<string, unknown> | null) ?? {}
  } catch {
    return null
  }
  const title = text(data.title)
  if (!title || data.draft === true) return null
  const tags = Array.isArray(data.tags) ? data.tags.map(text).filter(Boolean) : []
  return {
    slug: path.split('/').pop()!.replace(/\.md$/, ''),
    title,
    description: text(data.description),
    date: text(data.date),
    tags,
    cover: text(data.cover) || undefined,
    coverAlt: text(data.coverAlt),
    body: match[2].trim(),
  }
}

export function loadPosts(source: Record<string, string> = files): Post[] {
  return Object.entries(source)
    .map(([path, raw]) => parsePost(path, raw))
    .filter((p): p is Post => p !== null)
    .sort((a, b) => b.date.localeCompare(a.date))
}

export const posts = loadPosts()

export const findPost = (slug: string | undefined) => posts.find((p) => p.slug === slug)

export function formatDate(iso: string, locale = 'en-KE') {
  const d = new Date(`${iso}T00:00:00`)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })
}
