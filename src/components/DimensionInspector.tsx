import { Pencil } from 'lucide-react';
import {
  TYPE_NAMES,
  hasValue,
  valueText,
  type Dimension,
  type Group,
  type VepfState,
} from '../lib/vepf.ts';

interface DimensionInspectorProps {
  state: VepfState;
  dimension: Dimension | null;
  group: Group | null;
  canEditDimension?: boolean;
  onEditDimension: (dimensionId: string) => void;
  onSelectParadigm?: (paradigmId: string) => void;
}

export function DimensionInspector({
  state,
  dimension,
  group,
  canEditDimension = false,
  onEditDimension,
  onSelectParadigm,
}: DimensionInspectorProps) {
  if (!dimension) {
    const coreDims = state.dimensions.filter((d) => d.type !== 'evidence');
    const secondaryDims = state.dimensions.filter((d) => d.type === 'evidence');
    const totalSlots = coreDims.length * state.paradigms.length;
    const filledSlots = state.paradigms.reduce(
      (sum, p) =>
        sum + coreDims.filter((d) => hasValue(state.values[p.id]?.[d.id])).length,
      0,
    );
    const pct = totalSlots ? Math.round((filledSlots / totalSlots) * 100) : 0;

    return (
      <aside
        id="definition-panel"
        aria-live="polite"
        className="atlas-plate p-6 xl:max-h-[calc(100vh-7.5rem)] xl:overflow-y-auto"
      >
        <p className="text-xs font-medium text-muted">Inspector</p>
        <h2 className="mt-1 font-serif text-xl font-semibold tracking-tight text-ink">
          Framework summary
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Click any dimension in the atlas to inspect its definition, scale anchors, and current
          paradigm placements.
        </p>

        <div className="mt-6 grid grid-cols-3 gap-3 border-y border-rule py-4">
          <div>
            <div className="font-mono text-lg font-semibold tabular-nums text-ink">
              {coreDims.length}
            </div>
            <div className="text-[11px] text-muted">Core dims</div>
          </div>
          <div>
            <div className="font-mono text-lg font-semibold tabular-nums text-ink">
              {state.paradigms.length}
            </div>
            <div className="text-[11px] text-muted">Paradigms</div>
          </div>
          <div>
            <div className="font-mono text-lg font-semibold tabular-nums text-ink">{pct}%</div>
            <div className="text-[11px] text-muted">Classified</div>
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-2.5 flex items-baseline justify-between text-xs">
            <span className="font-semibold text-ink">Paradigm coverage</span>
            <span className="font-mono text-[11px] tabular-nums text-muted">
              {filledSlots}/{totalSlots}
            </span>
          </div>
          <div className="space-y-3">
            {state.paradigms.map((p) => {
              const count = coreDims.filter((d) => hasValue(state.values[p.id]?.[d.id])).length;
              const ratio = coreDims.length ? (count / coreDims.length) * 100 : 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectParadigm?.(p.id)}
                  className="block w-full text-left transition-opacity hover:opacity-80"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-2 font-medium text-ink">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: p.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{p.name}</span>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-muted">
                      {count}/{coreDims.length}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-band">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{ width: `${ratio}%`, backgroundColor: p.color }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {secondaryDims.length > 0 && (
          <div className="mt-5 border-t border-rule pt-4 text-xs text-muted">
            {secondaryDims.length} qualitative evidence{' '}
            {secondaryDims.length === 1 ? 'dimension' : 'dimensions'} tracked separately from
            plotted scores.
          </div>
        )}
      </aside>
    );
  }

  return (
    <aside
      id="definition-panel"
      aria-live="polite"
      className="atlas-plate p-6 xl:max-h-[calc(100vh-7.5rem)] xl:overflow-y-auto"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
            <span className="truncate">{group?.name ?? 'Dimension'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-accent">{TYPE_NAMES[dimension.type]}</span>
          </div>
          <h2 className="mt-1.5 font-serif text-2xl font-semibold leading-snug tracking-tight text-ink">
            {dimension.label}
          </h2>
        </div>
        {canEditDimension && (
          <button
            type="button"
            onClick={() => onEditDimension(dimension.id)}
            aria-label={`Edit ${dimension.label}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-rule-strong bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-accent hover:bg-band-accent"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </button>
        )}
      </div>

      <p className="mt-4 text-sm leading-relaxed text-ink/85">
        {dimension.definition || 'No definition recorded yet.'}
      </p>

      {dimension.type !== 'evidence' && (
        <div className="mt-5 border-t border-rule pt-4">
          <div className="mb-2.5 text-xs font-semibold text-ink">
            {dimension.type === 'continuum' ? 'Endpoint anchors (1–7)' : 'Scale anchors'}
          </div>
          <div className="space-y-2">
            {dimension.anchors.map((anchor, idx) => (
              <div
                key={`${dimension.id}-a-${idx}`}
                className="rounded-lg border border-rule bg-paper px-3 py-2.5"
              >
                <div className="flex items-baseline gap-2 text-xs font-semibold text-ink">
                  <span className="font-mono text-[11px] tabular-nums text-accent">
                    {dimension.type === 'continuum'
                      ? idx === 0
                        ? '1'
                        : '7'
                      : dimension.type === 'ordinal'
                        ? `${idx + 1}`
                        : String.fromCharCode(65 + idx)}
                  </span>
                  <span>{anchor}</span>
                </div>
                {dimension.anchorNotes[idx] && (
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {dimension.anchorNotes[idx]}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {dimension.type !== 'evidence' ? (
        <div className="mt-5 border-t border-rule pt-4">
          <div className="mb-2.5 text-xs font-semibold text-ink">Current placements</div>
          <div className="divide-y divide-rule">
            {state.paradigms.map((p) => {
              const v = state.values[p.id]?.[dimension.id];
              const rowInner = (
                <>
                  <span className="inline-flex min-w-0 items-center gap-2 font-medium text-ink">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: p.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{p.name}</span>
                  </span>
                  <span
                    className={`shrink-0 text-right font-mono text-[11px] tabular-nums ${
                      hasValue(v) ? 'font-medium text-ink' : 'text-muted/70'
                    }`}
                  >
                    {hasValue(v) ? valueText(dimension, v) : '—'}
                  </span>
                </>
              );
              return onSelectParadigm ? (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectParadigm(p.id)}
                  className="flex w-full items-baseline justify-between gap-3 py-2 text-left text-xs transition-opacity hover:opacity-75"
                >
                  {rowInner}
                </button>
              ) : (
                <div key={p.id} className="flex items-baseline justify-between gap-3 py-2 text-xs">
                  {rowInner}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-5 border-t border-rule pt-4">
          <div className="mb-2 text-xs font-semibold text-ink">Evidence fields</div>
          <ul className="space-y-1 text-xs text-muted">
            {dimension.fields.map((f) => (
              <li key={f.id}>{f.label}</li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">
            Attach citations and qualitative notes below the Compare chart.
          </p>
        </div>
      )}
    </aside>
  );
}
