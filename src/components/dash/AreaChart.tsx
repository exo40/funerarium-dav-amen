const niceCeil = (n: number) => { const p = 10 ** Math.floor(Math.log10(n)); const f = n / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
export const shortMoney = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)} M` : n >= 1e3 ? `${Math.round(n / 1e3)} k` : String(n));

export function AreaChart({ labels, values, label }: { labels: string[]; values: number[]; label: string }) {
  if (values.length < 2) return <p className="grid h-44 place-items-center text-sm text-ink-soft">Pas encore assez de données.</p>;
  const W = 420, H = 190, L = 46, R = 12, T = 12, B = 28;
  const top = niceCeil(Math.max(...values) || 1);
  const x = (i: number) => L + (i * (W - L - R)) / (values.length - 1);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${x(values.length - 1).toFixed(1)} ${H - B} L${L} ${H - B} Z`;
  const ticks = [...new Set([0, Math.floor((values.length - 1) / 2), values.length - 1])];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full">
      <defs>
        <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f5c400" stopOpacity=".45" />
          <stop offset="100%" stopColor="#f5c400" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={L} x2={W - R} y1={y(top * f)} y2={y(top * f)} stroke="var(--c-line)" strokeDasharray="3 4" />
          <text x={L - 8} y={y(top * f) + 4} textAnchor="end" fontSize="10" fill="var(--c-muted)">{shortMoney(top * f)}</text>
        </g>
      ))}
      <path d={area} fill="url(#areaFill)" />
      <path d={line} fill="none" stroke="#f5c400" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r="4" fill="#f5c400" stroke="var(--c-surface)" strokeWidth="2" />
      {ticks.map((i) => (
        <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === values.length - 1 ? 'end' : 'middle'} fontSize="10" fill="var(--c-muted)">{labels[i]}</text>
      ))}
    </svg>
  );
}
