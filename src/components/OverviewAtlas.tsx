import { ArrowLeftRight, BarChart3, FileText, Layers } from 'lucide-react';
import {
  TYPE_NAMES,
  categorySet,
  frac,
  hasValue,
  isRange,
  normRange,
  type Dimension,
  type VepfState,
} from '../lib/vepf.ts';

interface OverviewAtlasProps {
  state: VepfState;
  selectedDim: string | null;
  onSelectDim: (dimensionId: string) => void;
  onOpenCompare: () => void;
}

function ScaleGlyph({ dim, state }: { dim: Dimension; state: VepfState }) {
  const placed = state.paradigms
    .map((p) => ({ p, v: state.values[p.id]?.[dim.id] }))
    .filter((item) => hasValue(item.v));

  if (dim.type === 'continuum') {
    return (
      <div className="mt-4">
        <div className="relative h-5">
          <div className="absolute inset-x-0 top-1/2 h-[1.5px] -translate-y-1/2 rounded-full bg-rule-strong" />
          {[1, 2, 3, 4, 5, 6, 7].map((t) => (
            <span
              key={t}
              className="absolute top-1/2 h-2 w-[1px] -translate-x-1/2 -translate-y-1/2 bg-rule-strong"
              style={{ left: `${((t - 1) / 6) * 100}%` }}
            />
          ))}
          {placed.map(({ p, v }, idx) => {
            if (isRange(v)) {
              const r = normRange(v);
              const left = frac(dim, r.min) * 100;
              const width = (frac(dim, r.max) - frac(dim, r.min)) * 100;
              return (
                <span
                  key={p.id}
                  className="absolute h-2 -translate-y-1/2 rounded-full opacity-75"
                  style={{
                    left: `${left}%`,
                    width: `${Math.max(width, 2)}%`,
                    top: `${42 + idx * 8}%`,
                    backgroundColor: p.color,
                  }}
                />
              );
            }
            if (typeof v === 'number') {
              return (
                <span
                  key={p.id}
                  className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white"
                  style={{
                    left: `${frac(dim, v) * 100}%`,
                    top: '50%',
                    backgroundColor: p.color,
                  }}
                />
              );
            }
            return null;
          })}
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px] text-muted">
          <span className="truncate">{dim.anchors[0]}</span>
          <span className="truncate text-right">{dim.anchors[1]}</span>
        </div>
      </div>
    );
  }

  if (dim.type === 'ordinal') {
    const count = dim.anchors.length;
    return (
      <div className="mt-4 flex h-7 items-end gap-1">
        {dim.anchors.map((a, idx) => {
          const occupying = placed.filter(({ v }) => v === idx);
          const heightPct = 28 + ((idx + 1) / Math.max(1, count)) * 72;
          return (
            <div key={`${dim.id}-${idx}`} className="flex flex-1 flex-col items-center gap-1" title={a}>
              <div className="flex gap-0.5">
                {occupying.map(({ p }) => (
                  <span
                    key={p.id}
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: p.color }}
                  />
                ))}
              </div>
              <div
                className="w-full rounded-[3px] bg-band transition-colors group-hover:bg-rule"
                style={{ height: `${Math.round((heightPct / 100) * 16)}px` }}
              />
            </div>
          );
        })}
      </div>
    );
  }

  // Category / Multi
  const count = dim.anchors.length;
  return (
    <div className="mt-4 flex flex-wrap gap-1.5">
      {dim.anchors.slice(0, 7).map((a, idx) => {
        const occupying = placed.filter(({ v }) => categorySet(v).includes(idx));
        return (
          <div
            key={`${dim.id}-${idx}`}
            title={a}
            className="flex h-3 items-center gap-0.5 rounded-[3px] bg-band px-1"
          >
            {occupying.length > 0 ? (
              occupying.map(({ p }) => (
                <span
                  key={p.id}
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: p.color }}
                />
              ))
            ) : (
              <span className="h-1 w-2 rounded-full bg-rule-strong/60" />
            )}
          </div>
        );
      })}
      {count > 7 && (
        <span className="font-mono text-[10px] leading-3 text-muted">+{count - 7}</span>
      )}
    </div>
  );
}

export function OverviewAtlas({
  state,
  selectedDim,
  onSelectDim,
  onOpenCompare,
}: OverviewAtlasProps) {
  const purposeGroup = state.groups.find((g) => g.section === 'purpose');
  const purposeDims = purposeGroup
    ? state.dimensions.filter((d) => d.groupId === purposeGroup.id)
    : [];
  const coreGroups = state.groups.filter(
    (g) => g.section === 'core' && state.dimensions.some((d) => d.groupId === g.id),
  );
  const secondaryDims = state.groups
    .filter((g) => g.section === 'secondary')
    .flatMap((g) => state.dimensions.filter((d) => d.groupId === g.id));

  return (
    <div className="atlas-plate overflow-hidden">
      {/* Atlas Plate Masthead */}
      <div className="atlas-subtle-grid border-b border-rule px-7 py-8 sm:px-9">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2
              className="font-serif text-[26px] font-semibold leading-[1.15] tracking-tight text-ink sm:text-[32px]"
              style={{ textWrap: 'balance' }}
            >
              {state.title}
            </h2>
            <p className="mt-2 max-w-[64ch] text-sm leading-relaxed text-muted">
              A structured taxonomy for describing and comparing virtual environment spatial
              navigation paradigms across purpose, environment, learning, task, and interaction.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {state.paradigms.map((p) => (
              <div key={p.id} className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: p.color }}
                  aria-hidden="true"
                />
                <span>{p.name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Band 0: Purpose Continuous Hero Axis */}
      {purposeDims.length > 0 && (
        <div className="border-b border-rule bg-band-accent/45 px-7 py-6 sm:px-9">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ArrowLeftRight className="h-4 w-4 text-accent" aria-hidden="true" />
              <span className="text-xs font-semibold text-accent">
                {purposeGroup?.name ?? 'Purpose'}
              </span>
              <span className="text-xs text-muted">·</span>
              <span className="text-xs text-muted">Primary scientific inference</span>
            </div>
            <button
              type="button"
              onClick={onOpenCompare}
              className="text-xs font-semibold text-accent hover:underline"
            >
              Adjust placements →
            </button>
          </div>

          <div className="space-y-4">
            {purposeDims.map((d) => {
              const isSelected = selectedDim === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onSelectDim(d.id)}
                  className={`block w-full rounded-xl border bg-surface p-5 text-left transition-all duration-150 ${
                    isSelected
                      ? 'border-accent ring-2 ring-accent/15'
                      : 'border-rule hover:border-rule-strong hover:shadow-sm'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-ink">{d.anchors[0]}</span>
                    <span className="font-mono text-[11px] text-muted">{TYPE_NAMES[d.type]}</span>
                    <span className="font-semibold text-ink">{d.anchors[1]}</span>
                  </div>

                  {d.type === 'continuum' ? (
                    <div className="relative mt-4 pb-1 pt-2">
                      <div className="relative h-12">
                        {/* Main calibrated rail */}
                        <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-rule-strong" />
                        {[1, 2, 3, 4, 5, 6, 7].map((tick) => {
                          const left = ((tick - 1) / 6) * 100;
                          return (
                            <div
                              key={tick}
                              className="absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                              style={{ left: `${left}%` }}
                            >
                              <span className="h-3.5 w-[1.5px] rounded-full bg-rule-strong" />
                              <span className="mt-5 font-mono text-[10px] tabular-nums text-muted">
                                {tick}
                              </span>
                            </div>
                          );
                        })}

                        {/* Paradigm series plotted on Purpose continuum */}
                        {state.paradigms.map((p, idx) => {
                          const v = state.values[p.id]?.[d.id];
                          if (!hasValue(v)) return null;
                          const total = state.paradigms.length;
                          const topPct = total === 1 ? 50 : 28 + (idx / (total - 1)) * 44;

                          if (isRange(v)) {
                            const r = normRange(v);
                            const left = frac(d, r.min) * 100;
                            const right = frac(d, r.max) * 100;
                            return (
                              <div
                                key={p.id}
                                className="pointer-events-none absolute -translate-y-1/2"
                                style={{
                                  left: `${left}%`,
                                  width: `${right - left}%`,
                                  top: `${topPct}%`,
                                }}
                              >
                                <div
                                  className="h-2.5 w-full rounded-full opacity-25"
                                  style={{ backgroundColor: p.color }}
                                />
                                <div
                                  className="absolute inset-x-0 top-1/2 h-[2.5px] -translate-y-1/2 rounded-full"
                                  style={{ backgroundColor: p.color }}
                                />
                                <span
                                  className="absolute left-0 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm"
                                  style={{ backgroundColor: p.color }}
                                />
                                <span
                                  className="absolute right-0 top-1/2 h-3 w-3 translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm"
                                  style={{ backgroundColor: p.color }}
                                />
                              </div>
                            );
                          }
                          if (typeof v === 'number') {
                            return (
                              <span
                                key={p.id}
                                className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm"
                                style={{
                                  left: `${frac(d, v) * 100}%`,
                                  top: `${topPct}%`,
                                  backgroundColor: p.color,
                                }}
                              />
                            );
                          }
                          return null;
                        })}
                      </div>
                    </div>
                  ) : (
                    <ScaleGlyph dim={d} state={state} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Core Properties Matrix */}
      <div className="divide-y divide-rule px-7 sm:px-9">
        {coreGroups.map((g, gIdx) => {
          const dims = state.dimensions.filter((d) => d.groupId === g.id);
          return (
            <section key={g.id} className="py-7">
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-xs font-medium tabular-nums text-accent">
                    0{gIdx + 1}
                  </span>
                  <h3 className="font-serif text-lg font-semibold tracking-tight text-ink">
                    {g.name}
                  </h3>
                </div>
                <span className="text-xs text-muted tabular-nums">
                  {dims.length} {dims.length === 1 ? 'dimension' : 'dimensions'}
                </span>
              </div>

              <div
                className={`grid grid-cols-1 gap-3.5 sm:grid-cols-2 ${
                  dims.length >= 5
                    ? 'lg:grid-cols-3 2xl:grid-cols-5'
                    : dims.length === 3
                      ? 'lg:grid-cols-3'
                      : 'lg:grid-cols-4'
                }`}
              >
                {dims.map((d) => {
                  const isSelected = selectedDim === d.id;
                  const placedCount = state.paradigms.filter((p) =>
                    hasValue(state.values[p.id]?.[d.id]),
                  ).length;

                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onSelectDim(d.id)}
                      aria-pressed={isSelected}
                      className={`group flex flex-col justify-between rounded-xl border p-4 text-left transition-all duration-150 ${
                        isSelected
                          ? 'border-accent bg-band-accent/40 ring-2 ring-accent/15'
                          : 'border-rule bg-surface hover:border-rule-strong hover:bg-paper/60'
                      }`}
                    >
                      <div>
                        <div className="text-[13.5px] font-semibold leading-snug text-ink">
                          {d.label}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
                          <span>{TYPE_NAMES[d.type]}</span>
                        </div>
                      </div>

                      <div>
                        <ScaleGlyph dim={d} state={state} />
                        <div className="mt-3 flex items-center justify-between border-t border-rule/80 pt-2.5 text-[11px] text-muted tabular-nums">
                          <span>
                            {placedCount}/{state.paradigms.length} placed
                          </span>
                          <span className="font-medium text-accent opacity-0 transition-opacity group-hover:opacity-100">
                            Inspect
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Secondary Properties Band */}
      {secondaryDims.length > 0 && (
        <div className="border-t border-rule bg-band/60 px-7 py-7 sm:px-9">
          <div className="mb-4 flex items-center gap-2">
            <Layers className="h-4 w-4 text-muted" aria-hidden="true" />
            <h3 className="font-serif text-lg font-semibold text-ink">Secondary properties</h3>
            <span className="text-xs text-muted">· Reported qualitatively</span>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {secondaryDims.map((d) => {
              const isSelected = selectedDim === d.id;
              const recCount = state.paradigms.reduce(
                (sum, p) => sum + (state.evidence[p.id]?.[d.id]?.length ?? 0),
                0,
              );
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onSelectDim(d.id)}
                  className={`flex items-start gap-4 rounded-xl border p-5 text-left transition-all duration-150 ${
                    isSelected
                      ? 'border-accent bg-surface ring-2 ring-accent/15'
                      : 'border-rule bg-surface hover:border-rule-strong'
                  }`}
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-band text-accent">
                    {d.id === 'd_psych' ? (
                      <BarChart3 className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <FileText className="h-4 w-4" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-ink">{d.label}</span>
                      <span className="font-mono text-[11px] tabular-nums text-muted">
                        {recCount} {recCount === 1 ? 'record' : 'records'}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">
                      {d.definition}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
