import { useEffect } from 'react'
import { defaultDescription, pageTitle } from '@/config/seo'

interface PageMeta {
  /** Short page name, for example "Our produce". Leave out on the home page. */
  title?: string
  description?: string
  /** Ask search engines to leave this page out (sign-in and portal pages). */
  noindex?: boolean
  /** Picture shown when the page is shared (full address or a path on this site). */
  image?: string
  /** "article" for blog posts. Defaults to "website". */
  type?: 'website' | 'article'
}

function metaTag(attr: 'name' | 'property', key: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  return el
}

function canonicalLink() {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!el) {
    el = document.createElement('link')
    el.rel = 'canonical'
    document.head.appendChild(el)
  }
  return el
}

// Sets the browser tab title, the search-result description and the sharing preview for the current page.
export function usePageMeta({ title, description = defaultDescription, noindex = false, image, type = 'website' }: PageMeta) {
  useEffect(() => {
    const full = pageTitle(title)
    document.title = full
    metaTag('name', 'description').content = description
    metaTag('property', 'og:title').content = full
    metaTag('property', 'og:description').content = description
    metaTag('property', 'og:type').content = type
    metaTag('name', 'twitter:card').content = 'summary_large_image'
    if (!noindex) {
      const url = `${location.origin}${location.pathname === '/' ? '/' : location.pathname.replace(/\/+$/, '')}`
      canonicalLink().href = url
      metaTag('property', 'og:url').content = url
    }
    if (image) metaTag('property', 'og:image').content = image.startsWith('/') ? `${location.origin}${image}` : image

    let robots: HTMLMetaElement | null = null
    if (noindex) {
      robots = metaTag('name', 'robots')
      robots.content = 'noindex, nofollow'
    }
    return () => robots?.remove()
  }, [title, description, noindex, image, type])
}
