type Work = { src: string; alt: string; href: string; caption: string };

export function DarkGalleryBand({ heading, works }: { heading: string; works: Work[] }) {
  return (
    <section data-contrast-band="dark" className="bg-[var(--bg)] text-[color:var(--ink)] [--bg:var(--band-dark-bg,#0E1015)] [--ink:var(--band-dark-fg,#F8FAFC)] [--surface:var(--band-dark-surface,#171A22)]">
      <div className="mx-auto max-w-7xl px-6 py-16">
        <h2 className="text-3xl font-semibold">{heading}</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {works.map(work => (
            <a key={work.href} href={work.href} className="bg-[var(--surface)] rounded-[var(--radius)] group p-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]">
              <figure>
                <img loading="lazy" src={work.src} alt={work.alt} className="aspect-[4/3] w-full rounded-xl object-cover" />
                <figcaption className="px-2 py-4">{work.caption}</figcaption>
              </figure>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
