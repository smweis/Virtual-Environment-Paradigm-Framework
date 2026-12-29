import { LIMITS } from '../lib/share.ts';
import {
  categorySet,
  hasValue,
  isRange,
  type Dimension,
  type DimensionValue,
  type EvidenceRecord,
} from '../lib/vepf.ts';
import { inputClass } from './ui.tsx';

const choice = (selected: boolean): string =>
  `cursor-pointer rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${
    selected
      ? 'border-accent bg-band-accent font-semibold text-accent'
      : 'border-rule-strong bg-surface text-ink hover:border-ink/40'
  }`;

function Scale({
  dim,
  value,
  onChange,
}: {
  dim: Dimension;
  value: DimensionValue | undefined;
  onChange: (v: DimensionValue | null) => void;
}) {
  const range = isRange(value) ? value : null;
  const point = typeof value === 'number' ? value : null;
  const pick = (n: number) => {
    if (!range) return onChange(n);
    // Move whichever end is closer.
    const moveMin = n < range.min || (n < range.max && n - range.min < range.max - n);
    onChange(moveMin ? { min: n, max: range.max } : { min: range.min, max: n });
  };
  return (
    <div>
      <div className="flex gap-1.5" role="group" aria-label={dim.label}>
        {[1, 2, 3, 4, 5, 6, 7].map((n) => {
          const on = range ? n >= range.min && n <= range.max : n === point;
          return (
            <button
              key={n}
              type="button"
              aria-pressed={on}
              onClick={() => pick(n)}
              className={`h-11 min-w-0 flex-1 rounded-lg border text-sm font-semibold tabular-nums transition-colors ${
                on
                  ? 'border-accent bg-accent text-white'
                  : 'border-rule-strong bg-surface text-ink hover:border-ink/40'
              }`}
            >
              {n}
            </button>
          );
        })}
      </div>
      <div className="mt-1.5 flex justify-between gap-4 text-xs text-muted">
        <span className="max-w-[45%]">
          <strong className="font-semibold text-ink">1 = {dim.anchors[0]}</strong>
          {dim.anchorNotes[0] && <span className="mt-0.5 block">{dim.anchorNotes[0]}</span>}
        </span>
        <span className="max-w-[45%] text-right">
          <strong className="font-semibold text-ink">7 = {dim.anchors[1]}</strong>
          {dim.anchorNotes[1] && <span className="mt-0.5 block">{dim.anchorNotes[1]}</span>}
        </span>
      </div>
      {hasValue(value) && (
        <label className="mt-3 flex w-fit cursor-pointer items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            checked={range !== null}
            onChange={(e) => {
              if (range && !e.target.checked) onChange(range.min);
              else if (point !== null) {
                onChange(point < 7 ? { min: point, max: point + 1 } : { min: 6, max: 7 });
              }
            }}
            className="h-4 w-4 accent-accent"
          />
          It covers a range{range ? '. Click a number to move the nearest end.' : ''}
        </label>
      )}
    </div>
  );
}

function Records({
  dim,
  records,
  onChange,
}: {
  dim: Dimension;
  records: EvidenceRecord[];
  onChange: (records: EvidenceRecord[]) => void;
}) {
  const shown = records.length ? records : [{}];
  return (
    <div className="space-y-6">
      {shown.map((record, i) => (
        <div key={i} className={i ? 'border-t border-rule pt-5' : ''}>
          <div className="grid gap-4 sm:grid-cols-2">
            {dim.fields.map((f) => (
              <label key={f.id} className="block text-xs font-semibold text-muted">
                {f.label}
                <textarea
                  rows={2}
                  maxLength={LIMITS.field}
                  value={record[f.id] ?? ''}
                  onChange={(e) =>
                    onChange(shown.map((r, j) => (j === i ? { ...r, [f.id]: e.target.value } : r)))
                  }
                  className={`${inputClass} mt-1 resize-y font-normal`}
                />
              </label>
            ))}
          </div>
          {shown.length > 1 && (
            <button
              type="button"
              onClick={() => onChange(shown.filter((_, j) => j !== i))}
              className="mt-2 text-sm text-muted hover:text-danger hover:underline"
            >
              Remove this entry
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...shown, {}])}
        className="text-sm font-semibold text-accent hover:underline"
      >
        Add another entry
      </button>
    </div>
  );
}

/** One dimension as a question: what it means, then the possible answers. */
export function Question({
  dim,
  value,
  records,
  onValue,
  onRecords,
}: {
  dim: Dimension;
  value: DimensionValue | undefined;
  records: EvidenceRecord[];
  onValue: (v: DimensionValue | null) => void;
  onRecords: (records: EvidenceRecord[]) => void;
}) {
  const picked = categorySet(value);
  return (
    <fieldset className="py-7 first:pt-0 last:pb-0">
      <legend className="sr-only">{dim.label}</legend>
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-base font-semibold text-ink">{dim.label}</h3>
        {dim.type !== 'evidence' && hasValue(value) && (
          <button
            type="button"
            onClick={() => onValue(null)}
            aria-label={`Clear ${dim.label}`}
            className="text-sm text-muted hover:text-ink hover:underline"
          >
            Clear
          </button>
        )}
      </div>
      <p className="mb-4 mt-1 max-w-[70ch] text-sm leading-relaxed text-muted">{dim.definition}</p>

      {dim.type === 'continuum' && <Scale dim={dim} value={value} onChange={onValue} />}

      {(dim.type === 'ordinal' || dim.type === 'category') && (
        <div className="flex flex-wrap gap-2">
          {dim.anchors.map((a, i) => (
            <label key={i} className={`${choice(value === i)} min-w-28 flex-1`}>
              <input
                type="radio"
                name={dim.id}
                checked={value === i}
                onChange={() => onValue(i)}
                className="sr-only"
              />
              {a}
              {dim.anchorNotes[i] && (
                <span className="mt-1 block text-xs font-normal leading-snug text-muted">
                  {dim.anchorNotes[i]}
                </span>
              )}
            </label>
          ))}
        </div>
      )}

      {dim.type === 'multi' && (
        <>
          <p className="mb-2 text-xs font-semibold text-muted">Choose all that apply</p>
          <div className="flex flex-wrap gap-2">
            {dim.anchors.map((a, i) => (
              <label key={i} className={choice(picked.includes(i))}>
                <input
                  type="checkbox"
                  checked={picked.includes(i)}
                  onChange={(e) => {
                    const next = e.target.checked
                      ? [...picked, i].sort((m, n) => m - n)
                      : picked.filter((n) => n !== i);
                    onValue(next.length ? next : null);
                  }}
                  className="sr-only"
                />
                {a}
              </label>
            ))}
          </div>
        </>
      )}

      {dim.type === 'evidence' && <Records dim={dim} records={records} onChange={onRecords} />}
    </fieldset>
  );
}
