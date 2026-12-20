type Plan = { name: string; price: string; href: string; values: Record<string, string> };

export function TieredPricingMatrix({ heading, plans, features }: {
  heading: string; plans: Plan[]; features: string[];
}) {
  return (
    <section className="bg-[var(--bg)] text-[color:var(--ink)] mx-auto max-w-7xl px-6 py-16">
      <h2 className="mb-8 text-3xl font-semibold">{heading}</h2>
      <div tabIndex={0} role="region" aria-label={heading} className="rounded-[var(--radius)] overflow-x-auto border">
        <table className="w-full text-left text-sm" aria-label={heading}>
          <thead className="bg-[var(--surface)]">
            <tr><th scope="col" className="bg-[var(--surface)] sticky left-0 p-4">Plan</th>
              {plans.map(p => <th scope="col" className="min-w-44 p-4" key={p.name}>
                {p.name}<span className="mt-2 block text-xl">{p.price}</span>
              </th>)}
            </tr>
          </thead>
          <tbody>
            {features.map(feature => <tr key={feature} className="border-t">
              <th scope="row" className="bg-[var(--bg)] sticky left-0 p-4">{feature}</th>
              {plans.map(p => <td key={p.name} className="p-4">{p.values[feature] ?? "Not included"}</td>)}
            </tr>)}
          </tbody>
          <tfoot><tr className="border-t"><th scope="row" className="bg-[var(--bg)] sticky left-0 p-4">Select</th>
            {plans.map(p => <td key={p.name} className="p-4"><a href={p.href}
              className="bg-[var(--accent)] text-[color:var(--accent-fg,#fff)] inline-flex rounded-full px-4 py-3 font-semibold">Choose {p.name}</a></td>)}
          </tr></tfoot>
        </table>
      </div>
    </section>
  );
}
