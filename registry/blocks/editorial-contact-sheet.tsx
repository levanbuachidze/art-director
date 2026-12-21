"use client";

import { useState } from "react";

type Plate = { src: string; alt: string; detail: string; caption: string };
type Props = {
  subject: string;
  introduction: string;
  photos: [Plate, Plate, ...Plate[]];
};

export function EditorialContactSheet({ subject, introduction, photos }: Props) {
  const [index, setIndex] = useState(0);
  const selected = photos[index] ?? photos[0];
  return (
    <section data-hero-artifact={subject} className="bg-[var(--bg)] text-[color:var(--ink)]">
      <div className="mx-auto grid max-w-7xl items-center gap-8 px-6 py-14 md:grid-cols-[4fr_7fr] md:gap-16">
        <div>
          <h2 className="text-balance text-5xl leading-none lg:text-7xl">{subject}</h2>
          <p className="mt-5 max-w-prose leading-relaxed">{introduction}</p>
          <div role="group" aria-label="Photographic details" className="mt-8 flex flex-wrap gap-3">
            {photos.map((photo, i) => (
              <button type="button" key={photo.src} aria-pressed={selected === photo} onClick={() => setIndex(i)}
                className="grid w-24 gap-2 border-b-2 border-transparent pb-2 text-left text-sm aria-pressed:border-[var(--accent)] focus-visible:outline-offset-4">
                <img src={photo.src} alt="" className="aspect-[4/3] w-full object-cover" />
                {photo.detail}
              </button>
            ))}
          </div>
        </div>
        <figure className="grid gap-4">
          <img src={selected.src} alt={selected.alt}
            className="aspect-[5/4] w-full rounded-[var(--radius)] bg-[var(--surface)] object-cover" />
          <figcaption aria-live="polite" className="max-w-prose border-l-2 border-[var(--accent)] pl-4 text-sm">
            {selected.caption}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
