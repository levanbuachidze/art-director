type Props = {
  plan: string;
  price: string;
  terms: string;
  action: { label: string; href: string };
  prismatic?: boolean;
};

export function PrismaticPricingBand({ plan, price, terms, action, prismatic = false }: Props) {
  return (
    <section data-pricing="" className="bg-[var(--bg)] px-6 py-12 text-[color:var(--ink)]">
      <div className="mx-auto grid max-w-6xl gap-6 border-y border-current/25 py-8 md:grid-cols-[2fr_1fr_auto] md:items-center">
        <div>
          <h2 className="text-4xl font-semibold">{plan}</h2>
          <p className="mt-3 max-w-prose">{terms}</p>
        </div>
        <p className="w-fit rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 text-2xl font-medium tabular-nums">{price}</p>
        <a href={action.href} data-primary="" data-prismatic={prismatic ? "cta" : undefined}
          className="inline-flex min-h-12 w-fit items-center rounded-[var(--radius)] bg-[var(--accent)] px-6 font-semibold text-[color:var(--accent-fg,#fff)] focus-visible:outline-2 focus-visible:outline-offset-4"
          style={prismatic ? {
            backgroundImage: "var(--prismatic-accent,linear-gradient(100deg,#f7aaab,#ffe284,#75efd0,#9dc7ff,#dfabff))",
            color: "#101322", backgroundColor: "#ffe284",
          } : undefined}>
          {action.label}
        </a>
      </div>
    </section>
  );
}
