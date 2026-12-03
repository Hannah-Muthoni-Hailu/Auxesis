import fs from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import Markdown from 'react-markdown'
import { renderToStaticMarkup } from 'react-dom/server'
import { pageTitle } from '../src/config/seo.ts'
import { site } from '../src/config/site.ts'
import { formatDate, parsePost, type Post } from '../src/lib/postParse.ts'

// Published blog posts, read straight from content/blog (the same files the website bundles).
export function readPosts(root: string): Post[] {
  const dir = path.join(root, 'content/blog')
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => parsePost(`/content/blog/${f}`, fs.readFileSync(path.join(dir, f), 'utf8')))
    .filter((p): p is Post => p !== null)
    .sort((a, b) => b.date.localeCompare(a.date))
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const ld = (data: unknown) => `<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`

interface Head {
  title: string
  description: string
  /** Path on the site, for example /blog/my-post. */
  path: string
  type: 'website' | 'article'
  image?: string
  imageAlt?: string
  published?: string
  jsonLd?: unknown[]
}

// Writes this page's own title, description, canonical address and sharing tags into the built index.html.
function withHead(html: string, h: Head, siteUrl: string, bodyHtml: string) {
  const url = siteUrl ? `${siteUrl}${h.path}` : ''
  const image = h.image ? (h.image.startsWith('/') && siteUrl ? `${siteUrl}${h.image}` : h.image) : ''
  const title = pageTitle(h.title)
  const tags = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(h.description)}" />`,
    url && `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:type" content="${h.type}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(h.description)}" />`,
    url && `<meta property="og:url" content="${esc(url)}" />`,
    image && `<meta property="og:image" content="${esc(image)}" />`,
    image && h.imageAlt && `<meta property="og:image:alt" content="${esc(h.imageAlt)}" />`,
    h.published && `<meta property="article:published_time" content="${esc(h.published)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    ...(url ? (h.jsonLd ?? []).map(ld) : []),
  ].filter(Boolean)

  const stripped = html
    .replace(/<title>[\s\S]*?<\/title>\s*/, '')
    .replace(/<meta\s+name="description"[\s\S]*?\/>\s*/, '')
    .replace(/<meta\s+property="og:(?:type|title|description|url|image|image:width|image:height|image:alt)"[\s\S]*?\/>\s*/g, '')
    .replace(/<meta\s+name="twitter:card"[\s\S]*?\/>\s*/, '')
  return stripped
    .replace('</head>', `    ${tags.join('\n    ')}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${bodyHtml}</div>`)
}

const markdown = (body: string) => renderToStaticMarkup(createElement(Markdown, { children: body }))

// Search engines get the real text and tags without having to run the site's JavaScript.
// The page replaces this content as soon as it loads.
export function blogPages(indexHtml: string, posts: Post[], siteUrl: string, listDescription: string) {
  const pages: Record<string, string> = {}
  const publisher = { '@type': 'Organization', name: `${site.name} ${site.tagline}`, url: siteUrl ? `${siteUrl}/` : undefined }

  const list = posts
    .map((p) => `<li><a href="/blog/${esc(p.slug)}"><h2>${esc(p.title)}</h2></a><p>${esc(p.description)}</p></li>`)
    .join('')
  pages['blog.html'] = withHead(
    indexHtml,
    {
      title: 'Blog',
      description: listDescription,
      path: '/blog',
      type: 'website',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'Blog',
          name: `${site.name} ${site.tagline} blog`,
          url: `${siteUrl}/blog`,
          blogPost: posts.map((p) => ({ '@type': 'BlogPosting', headline: p.title, url: `${siteUrl}/blog/${p.slug}` })),
        },
      ],
    },
    siteUrl,
    `<main><h1>Stories from the field</h1><ul>${list}</ul></main>`,
  )

  for (const p of posts) {
    const postUrl = `${siteUrl}/blog/${p.slug}`
    const image = p.cover ? (p.cover.startsWith('/') ? `${siteUrl}${p.cover}` : p.cover) : undefined
    const body =
      `<article><a href="/blog">All posts</a>` +
      (p.tags.length ? `<p>${esc(p.tags.join(' · '))}</p>` : '') +
      `<h1>${esc(p.title)}</h1>` +
      (p.date ? `<p><time datetime="${esc(p.date)}">${esc(formatDate(p.date))}</time></p>` : '') +
      (image ? `<img src="${esc(p.cover!)}" alt="${esc(p.coverAlt)}" />` : '') +
      markdown(p.body) +
      `</article>`
    pages[`blog/${p.slug}.html`] = withHead(
      indexHtml,
      {
        title: p.title,
        description: p.description,
        path: `/blog/${p.slug}`,
        type: 'article',
        image: p.cover,
        imageAlt: p.coverAlt,
        published: p.date,
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: p.title,
            description: p.description,
            datePublished: p.date || undefined,
            dateModified: p.date || undefined,
            image: image ? [image] : undefined,
            keywords: p.tags.length ? p.tags.join(', ') : undefined,
            mainEntityOfPage: postUrl,
            author: publisher,
            publisher,
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` },
              { '@type': 'ListItem', position: 2, name: 'Blog', item: `${siteUrl}/blog` },
              { '@type': 'ListItem', position: 3, name: p.title, item: postUrl },
            ],
          },
        ],
      },
      siteUrl,
      body,
    )
  }
  return pages
}
