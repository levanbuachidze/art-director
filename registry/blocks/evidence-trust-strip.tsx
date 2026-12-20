type Review = { quote: string; author: string; source: string };

export function EvidenceTrustStrip({ heading, reviews }: { heading: string; reviews: Review[] }) {
  if (!reviews.length) return null;
  return (
    <section className="bg-[var(--bg)] text-[color:var(--ink)] mx-auto max-w-7xl px-6 py-16">
      <h2 className="text-3xl font-semibold">{heading}</h2>
      <ul className="mt-6 flex snap-x gap-4 overflow-x-auto py-2">
        {reviews.map(review => (
          <li className="bg-[var(--surface)] rounded-[var(--radius)] flex w-[min(85%,24rem)] shrink-0 snap-start flex-col justify-between gap-6 p-6" key={review.source}>
            <blockquote cite={review.source} className="text-lg leading-relaxed">{review.quote}</blockquote>
            <a href={review.source} className="text-sm font-semibold underline decoration-[var(--accent)] underline-offset-4">{review.author}</a>
          </li>
        ))}
      </ul>
    </section>
  );
}
