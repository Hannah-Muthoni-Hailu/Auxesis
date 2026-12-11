import type { ReactNode } from 'react'

interface Props {
  eyebrow: string
  title: string
  children?: ReactNode
  /** An optional photo shown on the right. It slides in on wide screens. */
  image?: { src: string; alt: string }
}

// The top of a page: a soft grey band with the title on the left and, when there is one, a photo on the right.
export default function PageHeader({ eyebrow, title, children, image }: Props) {
  return (
    <section className="overflow-hidden bg-cream-dark">
      <div
        className={`container-x grid items-center gap-10 py-14 md:py-16 ${image ? 'md:grid-cols-2' : ''}`}
      >
        <div className="hero-in">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="mt-3 text-4xl md:text-6xl">{title}</h1>
          {children && <div className="mt-5 max-w-xl text-lg text-[#3d4239]">{children}</div>}
        </div>
        {image && (
          <img
            src={image.src}
            alt={image.alt}
            width={1280}
            height={960}
            className="hero-img aspect-[4/3] w-full object-cover"
          />
        )}
      </div>
    </section>
  )
}
