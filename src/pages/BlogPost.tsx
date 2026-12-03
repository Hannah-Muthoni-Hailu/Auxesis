import Markdown from 'react-markdown'
import { Link, useParams } from 'react-router-dom'
import NotFound from '@/components/NotFound'
import { useT } from '@/i18n'
import { findPost, formatDate } from '@/lib/blog'
import { usePageMeta } from '@/lib/usePageMeta'

export default function BlogPost() {
  const t = useT()
  const { slug } = useParams()
  const post = findPost(slug)
  usePageMeta({ title: post?.title, description: post?.description || undefined, noindex: !post, image: post?.cover, type: 'article' })
  if (!post) return <NotFound />

  return (
    <article className="container-x max-w-3xl pt-16 pb-16">
      <Link to="/blog" className="text-sm text-primary hover:underline">
        ← {t('All posts')}
      </Link>
      {post.tags.length > 0 && <p className="eyebrow mt-6">{post.tags.join(' · ')}</p>}
      <h1 className="mt-3 text-4xl font-extrabold md:text-5xl">{post.title}</h1>
      {post.date && (
        <p className="mt-3 text-sm text-muted-foreground">
          <time dateTime={post.date}>{formatDate(post.date)}</time>
        </p>
      )}
      {post.cover && (
        <img src={post.cover} alt={post.coverAlt} fetchPriority="high" decoding="async" className="mt-8 w-full rounded-2xl object-cover" />
      )}
      <div className="blog-body mt-8">
        <Markdown components={{ img: ({ node: _node, ...props }) => <img loading="lazy" decoding="async" {...props} /> }}>
          {post.body}
        </Markdown>
      </div>
    </article>
  )
}
