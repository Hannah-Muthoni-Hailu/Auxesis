import { parsePost, type Post } from './postParse'

export { formatDate, parsePost, type Post } from './postParse'

// Blog posts are markdown files in content/blog, edited through Page CMS (see .pages.yml).
const files = import.meta.glob('/content/blog/*.md', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>

export function loadPosts(source: Record<string, string> = files): Post[] {
  return Object.entries(source)
    .map(([path, raw]) => parsePost(path, raw))
    .filter((p): p is Post => p !== null)
    .sort((a, b) => b.date.localeCompare(a.date))
}

export const posts = loadPosts()

export const findPost = (slug: string | undefined) => posts.find((p) => p.slug === slug)
