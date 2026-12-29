import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import type { Dimension, VepfState } from '../lib/vepf.ts';

interface EvidenceSectionProps {
  state: VepfState;
  expanded: Set<string>;
  onToggleExpanded: (dimensionId: string, open: boolean) => void;
  onAddRecord: (paradigmId: string, dimension: Dimension) => void;
  onDeleteRecord: (paradigmId: string, dimensionId: string, index: number) => void;
  onUpdateField: (
    paradigmId: string,
    dimensionId: string,
    index: number,
    fieldId: string,
    value: string,
  ) => void;
}

export function EvidenceSection({
  state,
  expanded,
  onToggleExpanded,
  onAddRecord,
  onDeleteRecord,
  onUpdateField,
}: EvidenceSectionProps) {
  const secondaryDims = state.groups
    .filter((g) => g.section === 'secondary')
    .flatMap((g) => state.dimensions.filter((d) => d.groupId === g.id));

  if (!secondaryDims.length) return null;

  return (
    <section className="mt-10 border-t border-rule pt-8">
      <div className="mb-5">
        <h2 className="font-serif text-2xl font-semibold tracking-tight text-ink">
          Secondary properties
        </h2>
        <p className="mt-1.5 max-w-[70ch] text-sm text-muted">
          Document practical deployment considerations and psychometric evidence per paradigm. These
          records are retained in exports without being collapsed into a plotted score.
        </p>
      </div>

      <div className="space-y-3">
        {secondaryDims.map((dim) => {
          const isOpen = expanded.has(dim.id);
          const totalRecords = state.paradigms.reduce(
            (sum, p) => sum + (state.evidence[p.id]?.[dim.id]?.length ?? 0),
            0,
          );

          return (
            <div
              key={dim.id}
              className="overflow-hidden rounded-lg border border-rule bg-surface"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => onToggleExpanded(dim.id, !isOpen)}
                className="flex w-full items-center justify-between gap-4 bg-band px-5 py-3.5 text-left transition-colors hover:bg-[#e8ecf2]"
              >
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-sm font-semibold text-ink">{dim.label}</span>
                  <span className="text-xs text-muted tabular-nums">
                    {totalRecords} {totalRecords === 1 ? 'record' : 'records'}
                  </span>
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-muted transition-transform duration-150 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {isOpen && (
                <div className="border-t border-rule p-5">
                  <p className="mb-5 max-w-[78ch] text-sm text-muted">{dim.definition}</p>

                  {state.paradigms.length === 0 ? (
                    <p className="rounded-md border border-dashed border-rule-strong p-5 text-center text-sm text-muted">
                      Add a paradigm first to attach structured evidence records.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {state.paradigms.map((p) => {
                        const records = state.evidence[p.id]?.[dim.id] ?? [];
                        return (
                          <div
                            key={`${dim.id}-${p.id}`}
                            className="rounded-md border border-rule bg-paper/60 p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5 text-sm font-semibold text-ink">
                                <span
                                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: p.color }}
                                  aria-hidden="true"
                                />
                                <span>{p.name}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => onAddRecord(p.id, dim)}
                                className="inline-flex items-center gap-1 rounded-md border border-rule-strong bg-surface px-2.5 py-1 text-xs font-semibold text-ink whitespace-nowrap transition-colors hover:border-accent hover:bg-band-accent"
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                Add record
                              </button>
                            </div>

                            {records.length === 0 ? (
                              <p className="mt-3 text-xs text-muted">No evidence recorded.</p>
                            ) : (
                              <div className="mt-4 divide-y divide-rule">
                                {records.map((rec, idx) => (
                                  <div
                                    key={`${dim.id}-${p.id}-rec-${idx}`}
                                    className="pt-4 first:pt-0"
                                  >
                                    <div className="mb-3 flex items-center justify-between gap-2">
                                      <span className="text-xs font-medium text-muted tabular-nums">
                                        {dim.id === 'd_psych' ? 'Outcome / evidence' : 'Deployment'}{' '}
                                        record {idx + 1}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => onDeleteRecord(p.id, dim.id, idx)}
                                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-danger transition-colors hover:bg-danger-soft"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                        Remove
                                      </button>
                                    </div>
                                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                                      {dim.fields.map((f) => (
                                        <label
                                          key={f.id}
                                          className="flex flex-col gap-1.5 text-xs font-medium text-muted"
                                        >
                                          <span>{f.label}</span>
                                          <textarea
                                            value={rec[f.id] ?? ''}
                                            placeholder="Not recorded"
                                            onChange={(e) =>
                                              onUpdateField(p.id, dim.id, idx, f.id, e.target.value)
                                            }
                                            className="min-h-[72px] w-full resize-y rounded-md border border-rule bg-surface px-3 py-2 text-xs font-normal leading-relaxed text-ink placeholder:text-muted/60"
                                          />
                                        </label>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
