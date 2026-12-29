import { useState } from 'react';
import { Download, Plus } from 'lucide-react';
import { DimensionName, classifiedDims } from '../components/Sheet.tsx';
import { Track } from '../components/Track.tsx';
import { CopyButton, NotReviewed, inputClass, secondaryButton, titleClass } from '../components/ui.tsx';
import {
  framework,
  isCurrent,
  isReviewed,
  libraryEntries,
  useEntry,
  type Entry,
} from '../lib/entries.ts';
import { downloadData } from '../lib/data.ts';
import { useMine } from '../lib/mine.ts';
import { absolute, compareHref, createHref, go, viewHref } from '../lib/route.ts';
import { adaptContent, frameworkWith, signaturesOf } from '../lib/share.ts';
import { buildComparisonSvgString, exportGraphic } from '../lib/svgExport.ts';
import {
  PALETTE,
  categorySet,
  hasValue,
  isRange,
  valueText,
  type Dimension,
  type DimensionValue,
} from '../lib/vepf.ts';
import { fileSlug } from './ViewPage.tsx';

type Verdict = 'same' | 'overlap' | 'differ' | 'unknown';

const spread = (d: Dimension, v: DimensionValue): number[] =>
  d.type === 'continuum' && isRange(v)
    ? Array.from({ length: v.max - v.min + 1 }, (_, i) => v.min + i)
    : categorySet(v);

function verdict(
  d: Dimension,
  a: DimensionValue | undefined,
  b: DimensionValue | undefined,
): Verdict {
  if (!hasValue(a) || !hasValue(b)) return 'unknown';
  const x = spread(d, a);
  const y = new Set(spread(d, b));
  const shared = x.filter((v) => y.has(v)).length;
  if (!shared) return 'differ';
  return shared === x.length && shared === y.size ? 'same' : 'overlap';
}

function Picker({
  label,
  shape,
  value,
  selected,
  other,
  color,
  onChange,
}: {
  label: string;
  shape: string;
  value: string | null;
  selected: Entry | null;
  other: string | null;
  color: string;
  onChange: (ref: string) => void;
}) {
  const { finished } = useMine();
  const listed =
    libraryEntries.some((e) => e.ref === value) || finished.some((f) => `s.${f.code}` === value);
  return (
    <label className="block min-w-0 flex-1">
      <span className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-ink">
        <span
          className={`h-3 w-3 ${shape}`}
          style={{ backgroundColor: color }}
          aria-hidden="true"
        />
        {label}
        {selected && !isReviewed(selected) && <NotReviewed />}
      </span>
      <select
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputClass} font-semibold`}
      >
        <option value="" disabled>
          Choose a paradigm
        </option>
        {value && !listed && (
          <option value={value}>{selected ? selected.content.name : 'From a link'}</option>
        )}
        <optgroup label="Library">
          {libraryEntries.map((e) => (
            <option key={e.ref} value={e.ref} disabled={e.ref === other}>
              {e.content.name}
            </option>
          ))}
        </optgroup>
        {finished.length > 0 && (
          <optgroup label="Yours">
            {finished.map((f) => (
              <option key={f.code} value={`s.${f.code}`} disabled={`s.${f.code}` === other}>
                {f.name}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </label>
  );
}

export function ComparePage({ a, b }: { a: string | null; b: string | null }) {
  const left = useEntry(a);
  const right = useEntry(b);
  const [onlyDifferences, setOnlyDifferences] = useState(false);
  const [error, setError] = useState('');

  // Answers from an earlier framework count only where the dimension hasn't changed.
  const contentFor = (e: Entry) =>
    isCurrent(e) ? e.content : adaptContent(e.content, signaturesOf(e.framework), framework);
  const x = left.entry && contentFor(left.entry);
  const y = right.entry && contentFor(right.entry);
  const colorA = x?.color ?? '#94a3b8';
  let colorB = y?.color ?? '#94a3b8';
  if (x && y && colorA.toLowerCase() === colorB.toLowerCase()) {
    colorB = PALETTE.find((c) => c.toLowerCase() !== colorA.toLowerCase()) ?? colorB;
  }

  const rows =
    x && y
      ? classifiedDims(framework).map((d) => ({
          d,
          result: verdict(d, x.values[d.id], y.values[d.id]),
        }))
      : [];
  const count = (v: Verdict) => rows.filter((r) => r.result === v).length;
  const visible = onlyDifferences
    ? rows.filter((r) => r.result === 'differ' || r.result === 'overlap')
    : rows;
  const older = [left.entry, right.entry].some((e) => e && !isCurrent(e));

  const download = () => {
    if (!x || !y) return;
    setError('');
    const one = frameworkWith(framework, 'a', x);
    const two = frameworkWith(framework, 'b', { ...y, color: colorB });
    exportGraphic(
      buildComparisonSvgString(
        {
          ...one,
          paradigms: [...one.paradigms, ...two.paradigms],
          values: { ...one.values, ...two.values },
          evidence: { ...one.evidence, ...two.evidence },
        },
        'framework',
      ),
      `vepf-${fileSlug(x.name)}-and-${fileSlug(y.name)}`,
      'png',
      setError,
    );
  };

  const saveData = () => {
    if (!x || !y || !left.entry || !right.entry) return;
    downloadData(`vepf-${fileSlug(x.name)}-and-${fileSlug(y.name)}`, framework, [
      { entry: left.entry, content: x },
      { entry: right.entry, content: y },
    ]);
  };

  return (
    <>
      <h1 className={titleClass}>Compare two paradigms</h1>
      <div className="atlas-plate mt-6 p-6 sm:px-9">
        <div className="flex flex-col gap-5 sm:flex-row sm:gap-8">
          <Picker
            label="First"
            shape="rounded-full"
            value={a}
            other={b}
            selected={left.entry}
            color={colorA}
            onChange={(ref) => go(compareHref(ref, b))}
          />
          <Picker
            label="Second"
            shape="rotate-45 rounded-[2px]"
            value={b}
            other={a}
            selected={right.entry}
            color={colorB}
            onChange={(ref) => go(compareHref(a, ref))}
          />
        </div>
        <p className="mt-4 text-sm text-muted">
          Not listed?{' '}
          <a
            href={createHref()}
            className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Create yours
          </a>{' '}
          and it appears here when you finish.
        </p>
        {[left.error, right.error, error].filter(Boolean).map((message, i) => (
          <p key={i} role="alert" className="mt-3 text-sm text-danger">
            {message}
          </p>
        ))}
      </div>

      {x && y && (
        <section className="atlas-plate mt-6 overflow-hidden">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-rule px-6 py-5 sm:px-9">
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">
                Different on {count('differ')} of the {rows.length - count('unknown')} dimensions both
                describe
              </h2>
              <p className="mt-1 text-sm text-muted tabular-nums">
                {count('overlap')} overlap, {count('same')} the same, {count('unknown')} can’t be
                compared because at least one is blank
                {older ? ' or uses an earlier version of the framework' : ''}
              </p>
            </div>
            <div className="no-print flex flex-wrap items-center gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-ink">
                <input
                  type="checkbox"
                  checked={onlyDifferences}
                  onChange={(e) => setOnlyDifferences(e.target.checked)}
                  className="h-4 w-4 accent-accent"
                />
                Only differences
              </label>
              <CopyButton text={absolute(compareHref(a, b))}>Copy link</CopyButton>
              <button type="button" onClick={download} className={secondaryButton}>
                <Download className="h-4 w-4" aria-hidden="true" />
                Download figure
              </button>
              <button type="button" onClick={saveData} className={secondaryButton}>
                <Download className="h-4 w-4" aria-hidden="true" />
                Download data
              </button>
            </div>
          </header>
          {visible.length === 0 && (
            <p className="px-6 py-8 text-sm text-muted sm:px-9">
              No differences on the dimensions they share.
            </p>
          )}
          <div className="divide-y divide-rule">
            {framework.groups.map((g) => {
              const all = visible.filter((r) => r.d.groupId === g.id);
              if (!all.length) return null;
              const inGroup = all.filter(
                ({ d }) => hasValue(x.values[d.id]) || hasValue(y.values[d.id]),
              );
              const neither = all.filter((r) => !inGroup.includes(r));
              return (
                <section key={g.id} className="px-6 py-6 sm:px-9">
                  <h3 className="font-serif text-lg font-semibold text-ink">{g.name}</h3>
                  {inGroup.map(({ d, result }) => {
                    const series = [
                      { name: x.name, color: colorA, value: x.values[d.id] },
                      { name: y.name, color: colorB, value: y.values[d.id] },
                    ];
                    return (
                      <div
                        key={d.id}
                        className={`mt-5 grid gap-2.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8 ${
                          result === 'unknown' ? 'opacity-70' : ''
                        }`}
                      >
                        <div>
                          <DimensionName dim={d} />
                          <ul className="mt-1.5 space-y-0.5 text-xs text-muted">
                            {series.map((s, i) => (
                              <li key={i}>
                                <span className="font-semibold" style={{ color: s.color }}>
                                  {s.name}:
                                </span>{' '}
                                {hasValue(s.value) ? valueText(d, s.value) : 'not classified'}
                              </li>
                            ))}
                          </ul>
                        </div>
                        <Track dim={d} series={series} />
                      </div>
                    );
                  })}
                  {neither.length > 0 && (
                    <p className="mt-5 text-xs leading-relaxed text-muted">
                      Not classified for either: {neither.map((r) => r.d.label).join(', ')}
                    </p>
                  )}
                </section>
              );
            })}
          </div>
          <footer className="no-print flex flex-wrap gap-x-6 gap-y-2 border-t border-rule px-6 py-4 text-sm sm:px-9">
            <a href={viewHref(a!)} className="font-medium text-accent hover:underline">
              View {x.name}
            </a>
            <a href={viewHref(b!)} className="font-medium text-accent hover:underline">
              View {y.name}
            </a>
          </footer>
        </section>
      )}
    </>
  );
}
