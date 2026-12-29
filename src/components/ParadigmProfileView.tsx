import { useState } from 'react';
import { Download, Eye, EyeOff, FileText, Lock, Plus, SlidersHorizontal } from 'lucide-react';
import {
  TYPE_NAMES,
  categorySet,
  frac,
  hasValue,
  isRange,
  normRange,
  valueText,
  type Dimension,
  type DimensionValue,
  type Paradigm,
  type VepfState,
} from '../lib/vepf.ts';

interface ParadigmProfileViewProps {
  state: VepfState;
  paradigmId: string | null;
  onSelectParadigm: (paradigmId: string) => void;
  onSelectDim: (dimensionId: string) => void;
  onExportProfile: (paradigm: Paradigm, format: 'svg' | 'png', includeUnclassified: boolean) => void;
  onOpenCompare: (paradigmId: string) => void;
  onCreateParadigm: (copyFromId: string) => void;
}

function ContinuumDisplay({
  dim,
  value,
  color,
}: {
  dim: Dimension;
  value: DimensionValue | undefined;
  color: string;
}) {
  const filled = hasValue(value);

  return (
    <div className="w-full">
      <div className="relative h-8">
        <div className="absolute inset-x-1.5 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-rule" />
        {[1, 2, 3, 4, 5, 6, 7].map((tick) => {
          const left = `calc(6px + ${(tick - 1) / 6} * (100% - 12px))`;
          return (
            <span
              key={tick}
              className="absolute top-1/2 h-2.5 w-[1.5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-rule-strong"
              style={{ left }}
            />
          );
        })}

        {filled && isRange(value) && (() => {
          const r = normRange(value);
          const fMin = frac(dim, r.min);
          const fMax = frac(dim, r.max);
          return (
            <div
              className="pointer-events-none absolute top-1/2 -translate-y-1/2"
              style={{
                left: `calc(6px + ${fMin} * (100% - 12px))`,
                width: `calc(${fMax - fMin} * (100% - 12px))`,
              }}
            >
              <div className="h-3.5 w-full rounded-full opacity-20" style={{ backgroundColor: color }} />
              <div
                className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full"
                style={{ backgroundColor: color }}
              />
              <span
                className="absolute left-0 top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm"
                style={{ backgroundColor: color }}
              />
              <span
                className="absolute right-0 top-1/2 h-3.5 w-3.5 translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm"
                style={{ backgroundColor: color }}
              />
            </div>
          );
        })()}

        {filled && typeof value === 'number' && (
          <span
            className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm"
            style={{
              left: `calc(6px + ${frac(dim, value)} * (100% - 12px))`,
              backgroundColor: color,
            }}
          />
        )}
      </div>

      <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted">
        <span className="truncate">{dim.anchors[0]}</span>
        <span className="hidden font-mono text-[10px] tracking-[0.18em] text-muted/55 sm:inline">
          1 · 2 · 3 · 4 · 5 · 6 · 7
        </span>
        <span className="truncate text-right">{dim.anchors[1]}</span>
      </div>
    </div>
  );
}

export function ParadigmProfileView({
  state,
  paradigmId,
  onSelectParadigm,
  onSelectDim,
  onExportProfile,
  onOpenCompare,
  onCreateParadigm,
}: ParadigmProfileViewProps) {
  const [showUnclassified, setShowUnclassified] = useState(true);

  const paradigm =
    state.paradigms.find((p) => p.id === paradigmId) ?? state.paradigms[0] ?? null;

  if (!paradigm) {
    return (
      <div className="atlas-plate p-10 text-center">
        <p className="font-serif text-xl font-semibold text-ink">No paradigms yet</p>
        <p className="mt-2 text-sm text-muted">
          Add a paradigm in Settings to display its individual profile sheet.
        </p>
      </div>
    );
  }

  const coreDims = state.dimensions.filter((d) => d.type !== 'evidence');
  const classifiedCount = coreDims.filter((d) => hasValue(state.values[paradigm.id]?.[d.id])).length;
  const coveragePct = coreDims.length ? Math.round((classifiedCount / coreDims.length) * 100) : 0;

  const secondaryDims = state.groups
    .filter((g) => g.section === 'secondary')
    .flatMap((g) => state.dimensions.filter((d) => d.groupId === g.id));
  const totalEvidenceRecords = secondaryDims.reduce(
    (sum, d) => sum + (state.evidence[paradigm.id]?.[d.id]?.length ?? 0),
    0,
  );

  const purposeGroup = state.groups.find((g) => g.section === 'purpose');
  const purposeDims = purposeGroup
    ? state.dimensions.filter((d) => d.groupId === purposeGroup.id && d.type !== 'evidence')
    : [];
  const coreGroups = state.groups.filter(
    (g) =>
      g.section === 'core' &&
      state.dimensions.some((d) => d.groupId === g.id && d.type !== 'evidence'),
  );

  const renderDimensionRow = (d: Dimension) => {
    const v = state.values[paradigm.id]?.[d.id];
    const filled = hasValue(v);
    if (!showUnclassified && !filled) return null;

    return (
      <div
        key={d.id}
        className={`grid grid-cols-1 gap-3 px-6 py-4 transition-colors sm:px-8 lg:grid-cols-[235px_minmax(0,1fr)_120px] lg:items-center lg:gap-7 ${
          filled ? 'bg-surface' : 'bg-paper/40'
        }`}
      >
        <button
          type="button"
          onClick={() => onSelectDim(d.id)}
          className="group min-w-0 text-left"
        >
          <div
            className={`text-[13.5px] font-semibold leading-snug transition-colors group-hover:text-accent ${
              filled ? 'text-ink' : 'text-muted'
            }`}
          >
            {d.label}
          </div>
          <div className="mt-0.5 text-[11px] text-muted">{TYPE_NAMES[d.type]}</div>
        </button>

        {/* Read-only visual display */}
        <div className="min-w-0">
          {d.type === 'continuum' && (
            <ContinuumDisplay dim={d} value={v} color={paradigm.color} />
          )}

          {d.type === 'ordinal' && (
            <div className="flex flex-wrap gap-1.5 sm:flex-nowrap">
              {d.anchors.map((a, idx) => {
                const isSelected = filled && v === idx;
                return (
                  <div key={idx} className="min-w-[70px] flex-1 px-1 py-1">
                    <span
                      className={`mb-1.5 block h-2 w-full rounded-full ${
                        isSelected ? '' : 'bg-band'
                      }`}
                      style={isSelected ? { backgroundColor: paradigm.color } : undefined}
                    />
                    <span
                      className={`block text-center text-[11px] leading-tight ${
                        isSelected ? 'font-semibold text-ink' : 'text-muted'
                      }`}
                    >
                      {a}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {(d.type === 'multi' || d.type === 'category') && (
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {d.anchors.map((a, idx) => {
                const selectedSet = categorySet(v);
                const isSelected = filled && selectedSet.includes(idx);
                if (!showUnclassified && !isSelected) return null;

                return (
                  <span key={idx} className="inline-flex items-center gap-2 py-0.5">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full border ${
                        isSelected ? 'border-transparent' : 'border-rule-strong bg-transparent'
                      }`}
                      style={isSelected ? { backgroundColor: paradigm.color } : undefined}
                      aria-hidden="true"
                    />
                    <span
                      className={`text-xs leading-snug ${
                        isSelected ? 'font-semibold text-ink' : 'text-muted/75'
                      }`}
                    >
                      {a}
                    </span>
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* Exact readout */}
        <div className="text-left font-mono text-[11px] tabular-nums lg:text-right">
          {filled ? (
            <span className="font-semibold text-ink">
              {d.type === 'multi' ? `${categorySet(v).length} selected` : valueText(d, v)}
            </span>
          ) : (
            <span className="text-muted/65">Unclassified</span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Selector & Export Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        {/* Paradigm switcher */}
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Select paradigm profile"
        >
          {state.paradigms.map((p) => {
            const active = p.id === paradigm.id;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectParadigm(p.id)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-all ${
                  active
                    ? 'border-ink/25 bg-surface text-ink shadow-[0_1px_3px_rgba(15,23,42,0.08)]'
                    : 'border-rule bg-surface/70 text-muted hover:border-rule-strong hover:text-ink'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: p.color }}
                  aria-hidden="true"
                />
                <span>{p.name}</span>
              </button>
            );
          })}
        </div>

        {/* Read-only view controls & export */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowUnclassified((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule-strong bg-surface px-3 py-2 text-xs font-medium text-ink whitespace-nowrap transition-colors hover:bg-band"
          >
            {showUnclassified ? (
              <>
                <EyeOff className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                Hide blank
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                Show blank
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onExportProfile(paradigm, 'svg', showUnclassified)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule-strong bg-surface px-3 py-2 text-xs font-semibold text-ink whitespace-nowrap transition-colors hover:border-ink/40 hover:bg-band"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            SVG
          </button>
          <button
            type="button"
            onClick={() => onExportProfile(paradigm, 'png', showUnclassified)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule-strong bg-surface px-3 py-2 text-xs font-semibold text-ink whitespace-nowrap transition-colors hover:border-ink/40 hover:bg-band"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            PNG
          </button>
        </div>
      </div>

      {/* Publication-Ready Read-Only Single-Paradigm Profile Sheet */}
      <article className="atlas-plate overflow-hidden">
        {/* Paradigm Banner */}
        <header
          className="border-b border-rule px-6 py-7 sm:px-8"
          style={{
            background: `linear-gradient(180deg, ${paradigm.color}10 0%, rgba(255,255,255,0) 100%)`,
          }}
        >
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 text-xs font-medium text-muted">
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: paradigm.color }}
                  aria-hidden="true"
                />
                <span>{state.title}</span>
              </div>
              <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-[36px]">
                {paradigm.name}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted tabular-nums">
                <span>
                  {classifiedCount} of {coreDims.length} core dimensions classified ({coveragePct}%)
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {totalEvidenceRecords} evidence {totalEvidenceRecords === 1 ? 'record' : 'records'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-medium text-ink/75">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Read-only
                </span>
              </div>
            </div>

            <div className="no-print flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenCompare(paradigm.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rule-strong bg-surface px-3.5 py-2 text-xs font-semibold text-ink whitespace-nowrap transition-colors hover:bg-band"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Compare
              </button>
              <button
                type="button"
                onClick={() => onCreateParadigm(paradigm.id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-accent-hover"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add your paradigm
              </button>
            </div>
          </div>

          <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-band">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${coveragePct}%`, backgroundColor: paradigm.color }}
            />
          </div>
        </header>

        {/* Purpose Spectrum */}
        {purposeDims.length > 0 && (
          <section className="border-b border-rule bg-paper/50">
            <div className="px-6 pt-5 text-[11px] font-semibold tracking-wide text-accent sm:px-8">
              Purpose
            </div>
            <div className="divide-y divide-rule/70">
              {purposeDims.map((d) => renderDimensionRow(d))}
            </div>
          </section>
        )}

        {/* Core Properties */}
        <div className="divide-y divide-rule">
          {coreGroups.map((g, gIdx) => {
            const dims = state.dimensions.filter((d) => d.groupId === g.id && d.type !== 'evidence');
            const rows = dims.map((d) => renderDimensionRow(d)).filter(Boolean);
            if (!rows.length) return null;

            return (
              <section key={g.id}>
                <div className="flex items-baseline gap-2.5 border-b border-rule bg-band/70 px-6 py-3 sm:px-8">
                  <span className="font-mono text-[11px] font-medium tabular-nums text-accent">
                    0{gIdx + 1}
                  </span>
                  <h3 className="text-xs font-semibold text-ink">{g.name}</h3>
                </div>
                <div className="divide-y divide-rule/75">{rows}</div>
              </section>
            );
          })}
        </div>

        {/* Qualitative Evidence Records */}
        {secondaryDims.length > 0 && (showUnclassified || totalEvidenceRecords > 0) && (
          <section className="border-t border-rule bg-paper/50 px-6 py-6 sm:px-8">
            <div className="mb-4 flex items-center gap-2">
              <FileText className="h-4 w-4 text-muted" aria-hidden="true" />
              <h3 className="font-serif text-lg font-semibold text-ink">Secondary evidence</h3>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {secondaryDims.map((d) => {
                const records = state.evidence[paradigm.id]?.[d.id] ?? [];
                if (!showUnclassified && records.length === 0) return null;

                return (
                  <div key={d.id} className="rounded-xl border border-rule bg-surface p-5">
                    <div className="flex items-baseline justify-between gap-2 border-b border-rule pb-3">
                      <span className="text-sm font-semibold text-ink">{d.label}</span>
                      <span className="font-mono text-[11px] tabular-nums text-muted">
                        {records.length} {records.length === 1 ? 'record' : 'records'}
                      </span>
                    </div>

                    {records.length === 0 ? (
                      <p className="mt-3 text-xs text-muted">No evidence recorded yet.</p>
                    ) : (
                      <div className="mt-3 divide-y divide-rule">
                        {records.map((rec, idx) => {
                          const entries = d.fields.filter((f) => rec[f.id]?.trim());
                          return (
                            <dl key={idx} className="space-y-2 py-3 first:pt-1 last:pb-0">
                              {entries.length === 0 ? (
                                <p className="text-xs italic text-muted">Empty record {idx + 1}</p>
                              ) : (
                                entries.map((f) => (
                                  <div key={f.id}>
                                    <dt className="text-[11px] font-semibold text-muted">
                                      {f.label}
                                    </dt>
                                    <dd className="mt-0.5 text-xs leading-relaxed text-ink">
                                      {rec[f.id]}
                                    </dd>
                                  </div>
                                ))
                              )}
                            </dl>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </article>
    </div>
  );
}
