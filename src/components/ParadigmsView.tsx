import { Eye, Plus, Trash2 } from 'lucide-react';
import { PALETTE, type Paradigm, type VepfState } from '../lib/vepf.ts';

interface ParadigmsViewProps {
  state: VepfState;
  onAddParadigm: () => void;
  onUpdateParadigm: (paradigmId: string, patch: Partial<Pick<Paradigm, 'name' | 'color'>>) => void;
  onDeleteParadigm: (paradigm: Paradigm) => void;
  onViewProfile: (paradigmId: string) => void;
}

export function ParadigmsView({
  state,
  onAddParadigm,
  onUpdateParadigm,
  onDeleteParadigm,
  onViewProfile,
}: ParadigmsViewProps) {
  return (
    <section className="rounded-lg border border-rule bg-surface p-6">
      {state.paradigms.length === 0 ? (
        <div className="rounded-md border border-dashed border-rule-strong p-8 text-center">
          <p className="text-sm text-muted">No paradigms added yet.</p>
          <button
            type="button"
            onClick={onAddParadigm}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add paradigm
          </button>
        </div>
      ) : (
        <div className="divide-y divide-rule">
          {state.paradigms.map((p) => {
            const placedCount = Object.keys(state.values[p.id] ?? {}).length;
            const evidenceCount = Object.values(state.evidence[p.id] ?? {}).reduce(
              (acc, arr) => acc + arr.length,
              0,
            );
            return (
              <div
                key={p.id}
                className="flex flex-wrap items-center gap-4 py-4 first:pt-0 last:pb-0"
              >
                <input
                  type="color"
                  aria-label={`${p.name} color`}
                  value={p.color}
                  onChange={(e) => onUpdateParadigm(p.id, { color: e.target.value })}
                  className="h-10 w-12 shrink-0 cursor-pointer rounded-md border border-rule bg-surface p-1"
                />
                <input
                  type="text"
                  aria-label="Paradigm name"
                  value={p.name}
                  onChange={(e) => onUpdateParadigm(p.id, { name: e.target.value })}
                  className="min-w-[200px] flex-1 rounded-md border border-rule bg-surface px-3 py-2 text-sm font-medium text-ink"
                />
                <div className="hidden items-center gap-1.5 sm:flex">
                  {PALETTE.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Set color to ${hex}`}
                      onClick={() => onUpdateParadigm(p.id, { color: hex })}
                      className={`h-5 w-5 rounded-full transition-transform hover:scale-110 ${
                        p.color.toLowerCase() === hex.toLowerCase()
                          ? 'ring-2 ring-ink ring-offset-2'
                          : ''
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <span className="min-w-[120px] text-right font-mono text-xs text-muted tabular-nums">
                  {placedCount} placed · {evidenceCount} evid.
                </span>
                <button
                  type="button"
                  onClick={() => onViewProfile(p.id)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-rule-strong bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink whitespace-nowrap transition-colors hover:border-accent hover:bg-band-accent"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Display
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteParadigm(p)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-danger transition-colors hover:bg-danger-soft"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Remove
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
