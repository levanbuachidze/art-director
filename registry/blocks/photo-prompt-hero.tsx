export function PhotoPromptHero({ image, heading, label, action, submit }: {
  image: string; heading: string; label: string; action: string; submit: string;
}) {
  return (
    <section className="bg-[var(--bg)] mx-auto max-w-7xl p-4">
      <div data-photo-hero className="rounded-[var(--radius)] relative isolate overflow-hidden bg-black px-5 py-20 text-white sm:p-20">
        <img src={image} alt="" fetchPriority="high" className="absolute inset-0 -z-10 size-full object-cover opacity-40" />
        <h1 className="max-w-[17ch] text-balance text-4xl font-bold leading-[1.06] tracking-[-0.02em] sm:text-6xl">{heading}</h1>
        <form action={action} method="post" className="bg-[var(--surface)] text-[color:var(--ink)] rounded-[var(--radius)] mt-8 flex max-w-xl flex-col gap-2 p-2 shadow-lg sm:flex-row sm:rounded-full">
          <input name="prompt" required aria-label={label} placeholder={label}
            className="min-h-12 min-w-0 flex-1 rounded-full bg-transparent px-4 placeholder:text-current/70" />
          <button className="bg-[var(--accent)] text-[color:var(--accent-fg,#fff)] rounded-full px-6 py-3 font-semibold" type="submit">{submit}</button>
        </form>
      </div>
    </section>
  );
}
