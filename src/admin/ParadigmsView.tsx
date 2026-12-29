import { Trash2 } from 'lucide-react';
import { PALETTE, type Paradigm, type VepfState } from '../lib/vepf.ts';

interface ParadigmsViewProps {
  state: VepfState;
  onUpdateParadigm: (paradigmId: string, patch: Partial<Pick<Paradigm, 'name' | 'color'>>) => void;
  onDeleteParadigm: (paradigm: Paradigm) => void;
}

export function ParadigmsView({
  state,
  onUpdateParadigm,
  onDeleteParadigm,
}: ParadigmsViewProps) {
  return (
    <section className="rounded-lg border border-rule bg-surface p-6">
      <p className="mb-5 max-w-[75ch] text-sm leading-relaxed text-muted">
        Rename, recolor or remove paradigms here. To change the answers of one, open it on the site,
        choose “Start a new paradigm from this one”, keep the name, and submit the new version.
        Merging its pull request replaces the old one.
      </p>
      {state.paradigms.length === 0 ? (
        <div className="rounded-md border border-dashed border-rule-strong p-8 text-center">
          <p className="text-sm text-muted">The library is empty.</p>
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
