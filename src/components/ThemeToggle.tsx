'use client';
import { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';

type Mode = 'light' | 'dark' | 'system';
const OPTIONS: { mode: Mode; label: string; Icon: typeof Sun }[] = [
  { mode: 'light', label: 'Clair', Icon: Sun },
  { mode: 'dark', label: 'Sombre', Icon: Moon },
  { mode: 'system', label: 'Système', Icon: Monitor },
];

export function ThemeToggle() {
  const [mode, setMode] = useState<Mode>('system');
  const [open, setOpen] = useState(false);

  useEffect(() => { setMode((localStorage.getItem('theme') as Mode) || 'system'); }, []);

  const apply = (m: Mode) => {
    localStorage.setItem('theme', m);
    const dark = m === 'dark' || (m === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
    setMode(m);
    setOpen(false);
  };
  const Current = OPTIONS.find((o) => o.mode === mode)!.Icon;

  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="Changer le thème"
        className="grid h-9 w-9 place-items-center rounded-full text-ink-soft hover:bg-[var(--c-soft)]">
        <Current className="h-[18px] w-[18px]" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div role="menu" className="absolute right-0 z-40 mt-2 w-36 rounded-xl border border-line bg-[var(--c-surface)] p-1 shadow-lg">
            {OPTIONS.map(({ mode: m, label, Icon }) => (
              <button key={m} role="menuitemradio" aria-checked={mode === m} onClick={() => apply(m)}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[var(--c-soft)] ${mode === m ? 'font-semibold text-[var(--c-accent-text)]' : ''}`}>
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
