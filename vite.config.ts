import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import { site } from './src/config/site.ts'
import { blogPages, readPosts } from './build-tools/blogSeo.ts'

const publicPages = ['/', '/produce', '/traceability', '/tracker', '/crop-doctor', '/blog', '/about', '/faq', '/work-with-us', '/contact', '/quote']

// Fills in the website address (VITE_SITE_URL) where search engines and social previews need it,
// and writes robots.txt and sitemap.xml into the build.
function seoPlugin(siteUrl: string): Plugin {
  const root = import.meta.dirname
  let outDir = 'dist'
  const jsonLd = siteUrl
    ? `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'LocalBusiness',
        name: `${site.name} ${site.tagline}`,
        url: `${siteUrl}/`,
        image: `${siteUrl}/og-image.png`,
        telephone: site.phone,
        email: site.email,
        address: {
          '@type': 'PostalAddress',
          streetAddress: site.stall,
          addressLocality: 'Nairobi',
          addressCountry: 'KE',
        },
        openingHours: 'Mo-Sa 04:00-18:00',
      }).replaceAll('<', '\\u003c')}</script>`
    : ''

  return {
    name: 'auxesis-seo',
    // Only for real builds. The test runner and dev server must never write into dist/.
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    // After the build, write a ready-made page for the blog list and for every published post.
    closeBundle() {
      const indexPath = path.join(outDir, 'index.html')
      if (!fs.existsSync(indexPath)) return
      const pages = blogPages(
        fs.readFileSync(indexPath, 'utf8'),
        readPosts(root),
        siteUrl,
        'Grower guides, market reports and farmer profiles from Auxesis Fresh Produce.',
      )
      for (const [file, html] of Object.entries(pages)) {
        fs.mkdirSync(path.dirname(path.join(outDir, file)), { recursive: true })
        fs.writeFileSync(path.join(outDir, file), html)
      }
    },
    transformIndexHtml: (html) =>
      html.replaceAll('__SITE_URL__', siteUrl).replace('<!--JSON_LD-->', jsonLd),
    generateBundle() {
      const robots = [
        'User-agent: *',
        'Disallow: /auth',
        'Disallow: /portal',
        'Disallow: /api',
        ...(siteUrl ? [`Sitemap: ${siteUrl}/sitemap.xml`] : []),
      ]
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots.join('\n') + '\n' })

      if (siteUrl) {
        const urls = [
          ...publicPages.map((p) => `  <url><loc>${siteUrl}${p === '/' ? '/' : p}</loc></url>`),
          ...readPosts(root).map(
            (p) => `  <url><loc>${siteUrl}/blog/${p.slug}</loc>${p.date ? `<lastmod>${p.date}</lastmod>` : ''}</url>`,
          ),
        ]
        const xml =
          '<?xml version="1.0" encoding="UTF-8"?>\n' +
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
          urls.join('\n') +
          '\n</urlset>\n'
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: xml })
      }
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, '')
  const siteUrl = (env.VITE_SITE_URL ?? '').trim().replace(/\/+$/, '')

  return {
    plugins: [react(), tailwindcss(), seoPlugin(siteUrl)],
    resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
    // While developing, the API runs separately (npm run dev:api) and the site forwards /api to it.
    server: { proxy: { '/api': 'http://127.0.0.1:8787' } },
    test: { environment: 'jsdom', setupFiles: ['./src/test/setup.ts'], css: false },
  }
})
