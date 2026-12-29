import { SECTIONS, type Dimension, type VepfState } from '../lib/vepf.ts';

interface PaperFigureProps {
  state: VepfState;
  selectedDim: string | null;
  onSelectDim: (dimensionId: string) => void;
}

/** Insert zero-width break opportunities after slashes so long labels wrap inside narrow cells. */
function formatLabel(label: string): string {
  return label.replace(/\//g, '/\u200b');
}

export function PaperFigure({ state, selectedDim, onSelectDim }: PaperFigureProps) {
  const purposeGroups = state.groups.filter(
    (g) => g.section === 'purpose' && state.dimensions.some((d) => d.groupId === g.id),
  );
  const coreGroups = state.groups.filter(
    (g) => g.section === 'core' && state.dimensions.some((d) => d.groupId === g.id),
  );
  const secondaryDims = state.groups
    .filter((g) => g.section === 'secondary')
    .flatMap((g) => state.dimensions.filter((d) => d.groupId === g.id));

  const renderPurposeRow = (d: Dimension, groupName: string) => {
    const isSelected = selectedDim === d.id;
    return (
      <div
        key={d.id}
        className={`grid overflow-hidden rounded-[10px] border bg-surface transition-shadow @[540px]:grid-cols-[minmax(130px,22%)_1fr] ${
          isSelected
            ? 'border-accent ring-2 ring-accent/15'
            : 'border-rule-strong/80 hover:border-rule-strong'
        }`}
      >
        <div className="flex items-center border-b border-rule-strong/60 bg-[#eaf0fa] px-4 py-3 @[540px]:border-b-0 @[540px]:border-r @[720px]:px-5 @[720px]:py-4">
          <span className="min-w-0 break-words text-[clamp(0.8rem,1.5cqi,0.95rem)] font-semibold leading-snug tracking-tight text-ink">
            {formatLabel(groupName)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onSelectDim(d.id)}
          aria-pressed={isSelected}
          className="group flex w-full min-w-0 flex-col items-center justify-center gap-3 px-4 py-4 text-center transition-colors hover:bg-band-accent/45 @[460px]:flex-row @[460px]:gap-4 @[720px]:gap-6 @[720px]:px-6 @[720px]:py-5"
        >
          {d.type === 'continuum' && d.anchors.length === 2 ? (
            <>
              <span className="min-w-0 max-w-[18ch] break-words text-[clamp(0.74rem,1.4cqi,0.92rem)] font-medium leading-tight text-ink">
                {formatLabel(d.anchors[0])}
              </span>
              <div
                className="relative flex w-full max-w-[200px] min-w-[44px] flex-1 items-center"
                aria-hidden="true"
              >
                <span className="h-2.5 w-2.5 shrink-0 rounded-full border-[1.75px] border-[#3b5b92] bg-surface" />
                <span className="h-[1.75px] flex-1 bg-[#3b5b92]" />
                <span className="h-2.5 w-2.5 shrink-0 rounded-full border-[1.75px] border-[#3b5b92] bg-surface" />
              </div>
              <span className="min-w-0 max-w-[18ch] break-words text-[clamp(0.74rem,1.4cqi,0.92rem)] font-medium leading-tight text-ink">
                {formatLabel(d.anchors[1])}
              </span>
            </>
          ) : (
            <div className="flex w-full min-w-0 divide-x divide-rule">
              {d.anchors.map((a, idx) => (
                <span
                  key={idx}
                  className="min-w-0 flex-1 break-words px-2 text-[clamp(0.74rem,1.4cqi,0.92rem)] font-medium leading-tight text-ink"
                >
                  {formatLabel(a)}
                </span>
              ))}
            </div>
          )}
        </button>
      </div>
    );
  };

  return (
    <figure className="atlas-plate @container w-full min-w-0 overflow-hidden px-4 py-6 @[540px]:px-6 @[540px]:py-8 @[800px]:px-10 @[800px]:py-10">
      {/* Centered journal-style plate title */}
      <figcaption className="mb-5 text-center @[720px]:mb-7">
        <h2
          className="break-words font-serif text-[clamp(1.25rem,3.3cqi,1.95rem)] font-semibold leading-tight tracking-tight text-ink"
          style={{ textWrap: 'balance' }}
        >
          {state.title}
        </h2>
      </figcaption>

      <div className="space-y-4 @[720px]:space-y-6">
        {/* Purpose band */}
        {purposeGroups.length > 0 && (
          <div className="space-y-2.5">
            {purposeGroups.map((g) => {
              const dims = state.dimensions.filter((d) => d.groupId === g.id);
              return dims.map((d) => renderPurposeRow(d, g.name));
            })}
          </div>
        )}

        {/* Core properties bands */}
        {coreGroups.length > 0 && (
          <div>
            <div className="mb-2 px-0.5 text-[clamp(0.78rem,1.4cqi,0.9rem)] font-semibold tracking-tight text-[#2b4d85]">
              {SECTIONS.core}
            </div>
            <div className="space-y-2.5">
              {coreGroups.map((g) => {
                const dims = state.dimensions.filter((d) => d.groupId === g.id);
                const colCount = Math.max(1, dims.length);
                return (
                  <div
                    key={g.id}
                    className="grid overflow-hidden rounded-[10px] border border-rule-strong/80 bg-surface @[540px]:grid-cols-[minmax(130px,22%)_1fr]"
                  >
                    <div className="flex items-center border-b border-rule-strong/60 bg-[#f1f3f7] px-4 py-3 @[540px]:border-b-0 @[540px]:border-r @[720px]:px-5 @[720px]:py-4">
                      <span className="min-w-0 break-words text-[clamp(0.8rem,1.45cqi,0.94rem)] font-semibold leading-snug tracking-tight text-ink">
                        {formatLabel(g.name)}
                      </span>
                    </div>

                    {/* Single column on very small widths, balanced equal cells at container >= 540px */}
                    <div
                      className="grid grid-cols-2 divide-x divide-y divide-rule @[540px]:grid-cols-[var(--cols)] @[540px]:divide-y-0"
                      style={{ '--cols': `repeat(${colCount}, minmax(0, 1fr))` } as React.CSSProperties}
                    >
                      {dims.map((d) => {
                        const isSelected = selectedDim === d.id;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => onSelectDim(d.id)}
                            aria-pressed={isSelected}
                            className={`flex min-h-[64px] min-w-0 items-center justify-center overflow-hidden px-2 py-3 text-center text-[clamp(0.68rem,1.25cqi,0.86rem)] font-medium leading-tight text-ink transition-colors @[720px]:min-h-[86px] @[720px]:px-3 @[720px]:py-4 ${
                              isSelected
                                ? 'bg-band-accent text-accent shadow-[inset_0_0_0_1.5px_#1d4ed8]'
                                : 'bg-surface hover:bg-[#f4f7fc]'
                            }`}
                          >
                            <span
                              className="min-w-0 break-words hyphens-auto"
                              style={{ textWrap: 'balance', overflowWrap: 'anywhere' }}
                            >
                              {formatLabel(d.label)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Secondary properties */}
        {secondaryDims.length > 0 && (
          <div>
            <div className="mb-2 px-0.5 text-[clamp(0.78rem,1.4cqi,0.9rem)] font-semibold tracking-tight text-[#2b4d85]">
              {SECTIONS.secondary}
            </div>
            <div
              className="grid grid-cols-1 gap-2.5 @[480px]:grid-cols-[var(--sec-cols)] @[720px]:gap-3"
              style={
                {
                  '--sec-cols': `repeat(${Math.max(1, secondaryDims.length)}, minmax(0, 1fr))`,
                } as React.CSSProperties
              }
            >
              {secondaryDims.map((d) => {
                const isSelected = selectedDim === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onSelectDim(d.id)}
                    aria-pressed={isSelected}
                    className={`flex min-h-[56px] min-w-0 items-center justify-center overflow-hidden rounded-[10px] border px-4 py-3.5 text-center text-[clamp(0.8rem,1.45cqi,0.94rem)] font-semibold leading-snug tracking-tight text-ink transition-colors @[720px]:min-h-[68px] @[720px]:px-6 ${
                      isSelected
                        ? 'border-accent bg-band-accent text-accent ring-2 ring-accent/15'
                        : 'border-rule-strong/80 bg-[#f1f3f7] hover:border-rule-strong hover:bg-[#e8edf4]'
                    }`}
                  >
                    <span className="min-w-0 break-words">{formatLabel(d.label)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </figure>
  );
}
