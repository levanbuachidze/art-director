import type { ReactNode } from "react";

type Step = { title: string; description: string; preview: ReactNode };

export function MicroUISteps({ heading, steps }: { heading: string; steps: [Step, Step, Step] }) {
  return (
    <section className="bg-[var(--bg)] text-[color:var(--ink)] mx-auto max-w-7xl px-6 py-16">
      <h2 className="text-3xl font-semibold tracking-[-0.02em]">{heading}</h2>
      <ol className="mt-8 grid gap-6 md:grid-cols-3">
        {steps.map(({ title, description, preview }, index) => (
          <li key={title} className="rounded-[var(--radius)] bg-[var(--bg)] min-w-0 p-3 shadow-[0_1px_2px_#0f172a0a,0_8px_24px_#0f172a0f]">
            <div className="bg-[var(--surface)] grid min-h-40 place-items-center rounded-xl p-4">{preview}</div>
            <h3 className="m-3 font-semibold">
              <span className="bg-[var(--accent)] text-[color:var(--accent-fg,#fff)] mr-2 rounded-full px-2 py-1 text-xs">0{index + 1}</span>{title}
            </h3>
            <p className="mx-3 mb-3 text-sm leading-relaxed">{description}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
