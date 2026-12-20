"use client";

import { useState } from "react";

type Example = { label: string; src: string; alt: string; caption: string };

export function PhotoOverlayFeature({ heading, examples }: { heading: string; examples: [Example, ...Example[]] }) {
  const [index, setIndex] = useState(0);
  const active = examples[index] ?? examples[0];
  return (
    <section className="bg-[var(--bg)] text-[color:var(--ink)] mx-auto grid max-w-7xl items-center gap-10 px-6 py-16 md:grid-cols-[2fr_3fr]">
      <div>
        <h2 className="mb-6 text-3xl font-bold">{heading}</h2>
        <div role="group" aria-label={heading} className="grid gap-2">
          {examples.map((item, i) => <button key={item.label} type="button" aria-pressed={item === active}
            onClick={() => setIndex(i)} className={"rounded-[var(--radius)] p-4 text-left font-medium " +
              (item === active ? "bg-[var(--accent)] text-[color:var(--accent-fg,#fff)]" : "bg-[var(--surface)]")}>{item.label}</button>)}
        </div>
      </div>
      <figure className="rounded-[var(--radius)] relative overflow-hidden">
        <img alt={active.alt} src={active.src} className="aspect-[5/4] w-full object-cover" />
        <figcaption aria-live="polite" className="absolute inset-x-4 bottom-4 w-fit max-w-[90%] rounded-xl bg-white/90 px-4 py-3 text-sm text-slate-950 shadow-md backdrop-blur-md">
          {active.caption}
        </figcaption>
      </figure>
    </section>
  );
}
