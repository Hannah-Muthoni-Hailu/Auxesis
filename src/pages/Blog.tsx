import { Link } from 'react-router-dom'
import PageHeader from '@/components/PageHeader'
import { useT } from '@/i18n'
import { formatDate, posts } from '@/lib/blog'
import { usePageMeta } from '@/lib/usePageMeta'

export default function Blog() {
  const t = useT()
  usePageMeta({
    title: t('Blog'),
    description: t('Grower guides, market reports and farmer profiles from Auxesis Fresh Produce.'),
  })
  return (
    <>
      <PageHeader eyebrow={t('Blog')} title={t('Stories from the field')} />
      <section className="container-x pb-16">
        {posts.length === 0 ? (
          <p className="text-muted-foreground">{t('No posts yet. Check back soon.')}</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {posts.map((p) => (
              <article key={p.slug} className="card card-lift overflow-hidden">
                <Link to={`/blog/${p.slug}`} className="block h-full">
                  {p.cover && <img src={p.cover} alt={p.coverAlt} loading="lazy" className="aspect-[16/10] w-full object-cover" />}
                  <div className="p-6">
                    {p.tags.length > 0 && <p className="eyebrow">{p.tags.join(' · ')}</p>}
                    <h2 className="mt-2 text-xl font-semibold">{p.title}</h2>
                    <p className="mt-3 text-sm text-muted-foreground">{p.description}</p>
                    {p.date && <p className="mt-4 text-xs text-muted-foreground">{formatDate(p.date)}</p>}
                  </div>
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  )
}
