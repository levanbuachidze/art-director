type Link = { label: string; href: string };

export function FatDirectoryFooter({ brand, groups, legal, locales = [] }: {
  brand: string; groups: { title: string; links: Link[] }[]; legal: Link[]; locales?: Link[];
}) {
  return (
    <footer className="bg-[var(--surface)] text-[color:var(--ink)]">
      <div className="mx-auto max-w-7xl px-6 py-14">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
          <strong className="text-xl">{brand}</strong>
          {groups.map(group => <nav key={group.title} aria-label={group.title} className="flex flex-col gap-3 text-sm">
            <h2 className="mb-2 font-semibold">{group.title}</h2>
            {group.links.map(link => <a className="w-fit hover:underline" key={link.href} href={link.href}>{link.label}</a>)}
          </nav>)}
        </div>
        <div className="mt-12 flex flex-wrap items-center gap-5 border-t pt-6 text-sm">
          <span>© {new Date().getFullYear()} {brand}</span>
          {legal.map(link => <a key={link.href} className="underline decoration-[var(--accent)] underline-offset-4" href={link.href}>{link.label}</a>)}
          {!!locales.length && <details className="bg-[var(--bg)] rounded-[var(--radius)] px-4 sm:ml-auto">
            <summary className="cursor-pointer py-3" aria-label="Language">Language</summary>
            {locales.map(link => <a key={link.href} className="block py-3 hover:underline" href={link.href}>{link.label}</a>)}
          </details>}
        </div>
      </div>
    </footer>
  );
}
