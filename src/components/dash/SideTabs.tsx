'use client';
import { useState } from 'react';
import { RowList, type Row } from './Rows';

export function SideTabs({ tabs, empty }: { tabs: { label: string; rows: Row[] }[]; empty?: string }) {
  const [i, setI] = useState(0);
  return (
    <div>
      <div role="tablist" className="mb-2 flex gap-1.5 rounded-xl border border-line p-1">
        {tabs.map((t, k) => (
          <button key={t.label} role="tab" aria-selected={i === k} onClick={() => setI(k)}
            className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition ${i === k ? 'bg-[var(--c-accent)] text-[#052d16]' : 'text-ink-soft hover:bg-[var(--c-soft)]'}`}>
            {t.label}{t.rows.length ? ` (${t.rows.length})` : ''}
          </button>
        ))}
      </div>
      <RowList rows={tabs[i].rows.slice(0, 6)} empty={empty} />
    </div>
  );
}
