import type { ReactNode } from "react";

export function TwoColFaq({ heading, items }: {
  heading: string; items: { question: string; answer: ReactNode }[];
}) {
  return (
    <section className="bg-[var(--bg)] text-[color:var(--ink)] mx-auto grid max-w-7xl gap-10 px-6 py-16 md:grid-cols-[2fr_3fr]">
      <h2 className="text-balance text-4xl font-bold tracking-[-0.02em]">{heading}</h2>
      <div className="space-y-3">
        {items.map(({ question, answer }) => (
          <details key={question} className="rounded-[var(--radius)] bg-[var(--surface)] px-5">
            <summary className="cursor-pointer py-5 font-semibold marker:text-[color:var(--accent)]">{question}</summary>
            <div className="pb-6 leading-relaxed">{answer}</div>
          </details>
        ))}
      </div>
    </section>
  );
}
