import {
  categorySet,
  frac,
  hasValue,
  isRange,
  valueText,
  type Dimension,
  type DimensionValue,
} from '../lib/vepf.ts';

export interface Series {
  name: string;
  color: string;
  value: DimensionValue | undefined;
}

// Everything is centered in equal columns, so a marker always sits right above its label.
const columns = (d: Dimension): number => (d.type === 'continuum' ? 7 : d.anchors.length);
const position = (d: Dimension, v: number): number =>
  ((d.type === 'continuum' ? v - 1 : v) + 0.5) / columns(d);

function Marker({ left, color, diamond }: { left: number; color: string; diamond: boolean }) {
  return (
    <span
      className={`absolute top-1/2 h-4 w-4 border-2 border-white shadow-sm ${
        diamond ? 'rounded-[3px]' : 'rounded-full'
      }`}
      style={{
        left: `${left * 100}%`,
        backgroundColor: color,
        transform: `translate(-50%, -50%)${diamond ? ' rotate(45deg) scale(0.88)' : ''}`,
      }}
    />
  );
}

/** A read-only scale. With two series, the first is drawn as circles and the second as diamonds. */
export function Track({ dim, series }: { dim: Dimension; series: Series[] }) {
  const cols = columns(dim);
  const label = series
    .map((s) => `${s.name}: ${hasValue(s.value) ? valueText(dim, s.value) : 'not classified'}`)
    .join('. ');
  const chosen = new Set(series.flatMap((s) => (isRange(s.value) ? [] : categorySet(s.value))));

  return (
    <div role="img" aria-label={label} className="min-w-0">
      <div className="relative rounded-lg bg-band/70 py-1">
        <div className="absolute inset-0 flex" aria-hidden="true">
          {Array.from({ length: cols }, (_, i) => (
            <span
              key={i}
              className={`flex-1 ${i > 0 && dim.type !== 'continuum' ? 'border-l border-white' : ''}`}
            />
          ))}
        </div>
        {dim.type === 'continuum' && (
          <div
            className="absolute top-1/2 h-px -translate-y-1/2 bg-rule-strong"
            style={{ left: `${50 / cols}%`, right: `${50 / cols}%` }}
          />
        )}
        {series.map((s, i) => (
          <div key={i} className="relative h-6">
            {hasValue(s.value) && isRange(s.value) && (
              <span
                className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full opacity-45"
                style={{
                  left: `${position(dim, s.value.min) * 100}%`,
                  width: `${(position(dim, s.value.max) - position(dim, s.value.min)) * 100}%`,
                  backgroundColor: s.color,
                }}
              />
            )}
            {hasValue(s.value) &&
              (isRange(s.value) ? [s.value.min, s.value.max] : categorySet(s.value)).map((v) => (
                <Marker key={v} left={position(dim, v)} color={s.color} diamond={i === 1} />
              ))}
          </div>
        ))}
      </div>
      {dim.type === 'continuum' ? (
        <div className="mt-1.5 flex justify-between gap-4 text-xs text-muted">
          <span>{dim.anchors[0]}</span>
          <span className="text-right">{dim.anchors[1]}</span>
        </div>
      ) : (
        <div className="mt-1.5 flex text-center text-[11px] leading-tight">
          {dim.anchors.map((a, i) => (
            <span
              key={i}
              className={`min-w-0 flex-1 px-0.5 [overflow-wrap:anywhere] ${
                chosen.has(i) ? 'font-semibold text-ink' : 'text-muted'
              }`}
            >
              {a.replace(/ \/ /g, ' / ')}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** A small picture of all answers, used to tell paradigms apart at a glance. */
export function Signature({
  dims,
  values,
  color,
}: {
  dims: Dimension[];
  values: Record<string, DimensionValue>;
  color: string;
}) {
  const H = 52;
  const y = (d: Dimension, v: number) => H - 5 - frac(d, v) * (H - 10);
  return (
    <svg
      viewBox={`0 0 ${dims.length * 12} ${H}`}
      className="h-14 w-full"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {dims.map((d, i) => {
        const x = i * 12 + 6;
        const v = values[d.id];
        const range = isRange(v) ? v : null;
        const points = range ? [range.min, range.max] : categorySet(v);
        return (
          <g key={d.id} stroke={color} strokeLinecap="round">
            <line x1={x} x2={x} y1={5} y2={H - 5} stroke="#e2e6ee" strokeWidth={1.5} />
            {range && (
              <line
                x1={x}
                x2={x}
                y1={y(d, range.min)}
                y2={y(d, range.max)}
                strokeWidth={5}
                vectorEffect="non-scaling-stroke"
              />
            )}
            {points.map((p) => (
              <line
                key={p}
                x1={x}
                x2={x}
                y1={y(d, p)}
                y2={y(d, p) + 0.01}
                strokeWidth={8}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>
        );
      })}
    </svg>
  );
}
