export function SplitProductHero({ heading, summary, action, image, evidence }: {
  heading: string; summary: string; action: { href: string; label: string };
  image: { src: string; alt: string }; evidence: string;
}) {
  return (
    <section className="bg-[var(--bg)] text-[color:var(--ink)] mx-auto grid max-w-7xl items-center gap-8 px-6 py-10 lg:grid-cols-2 lg:gap-16 lg:py-20">
      <div>
        <h1 className="text-balance text-4xl font-bold leading-[1.06] tracking-[-0.02em] sm:text-6xl">{heading}</h1>
        <p className="mt-5 max-w-prose text-lg">{summary}</p>
        <a href={action.href} className="bg-[var(--accent)] text-[color:var(--accent-fg,#fff)] mt-7 inline-flex rounded-full px-6 py-3 font-semibold">{action.label}</a>
        <p className="mt-4 text-sm">{evidence}</p>
      </div>
      <figure className="bg-[var(--surface)] rounded-[var(--radius)] p-3 shadow-lg">
        <img {...image} className="aspect-[5/4] w-full rounded-xl object-cover" />
      </figure>
    </section>
  );
}
