"use client";

import { useId, useRef, useState } from "react";

type Link = { label: string; href: string };
type Group = { label: string; links: Link[] };

export function PlatformMegaNav({ brand, groups, signIn, action }: {
  brand: Link; groups: Group[]; signIn: string; action: Link;
}) {
  const id = useId();
  const drawer = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [current, select] = useState(-1);
  function close() { select(-1); setExpanded(false); }

  return (
    <header className="bg-[var(--bg)] text-[color:var(--ink)] sticky top-0 z-40 border-b"
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) close(); }}
      onKeyDown={e => {
        if (e.key !== "Escape") return;
        if (current >= 0) { select(-1); trigger.current?.focus(); }
        else if (expanded) { close(); drawer.current?.focus(); }
      }}>
      <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
        <a href={brand.href} className="truncate text-lg font-bold">{brand.label}</a>
        <button ref={drawer} type="button" aria-expanded={expanded} aria-controls={id}
          className="bg-[var(--surface)] order-last min-h-11 rounded-full px-3 lg:hidden"
          onClick={() => { select(-1); setExpanded(!expanded); }}>Menu</button>
        <nav id={id} aria-label="Primary" className={(expanded ? "flex" : "hidden") +
          " bg-[var(--bg)] absolute inset-x-0 top-full max-h-[75dvh] flex-col gap-4 overflow-auto p-5 lg:static lg:flex lg:flex-row lg:items-center lg:overflow-visible lg:p-0"}>
          {groups.map((group, i) => (
            <div key={group.label} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) select(-1); }}>
              <button type="button" className="min-h-11 font-medium" aria-controls={id + i} aria-expanded={current === i}
                onClick={e => { trigger.current = e.currentTarget; select(current === i ? -1 : i); }}>
                {group.label} <span aria-hidden>⌄</span>
              </button>
              <div id={id + i} hidden={current !== i} className="bg-[var(--bg)] rounded-[var(--radius)] inset-x-6 top-full border p-3 shadow-xl lg:absolute">
                <div className="grid gap-2 sm:grid-cols-2">
                  {group.links.map(link => <a key={link.href} href={link.href} onClick={close}
                    className="bg-[var(--surface)] rounded-[var(--radius)] p-4 hover:underline">{link.label}</a>)}
                </div>
              </div>
            </div>
          ))}
          <a href={signIn} onClick={close} className="py-3">Sign in</a>
        </nav>
        <a href={action.href} onClick={close} className="bg-[var(--accent)] text-[color:var(--accent-fg,#fff)] shrink-0 rounded-full px-4 py-3 text-sm font-semibold">{action.label}</a>
      </div>
    </header>
  );
}
