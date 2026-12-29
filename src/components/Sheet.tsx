import type { ParadigmContent } from '../lib/share.ts';
import { hasValue, valueText, type Dimension, type VepfState } from '../lib/vepf.ts';
import { Track } from './Track.tsx';

export const classifiedDims = (framework: VepfState): Dimension[] =>
  framework.dimensions.filter((d) => d.type !== 'evidence');

export const countAnswers = (framework: VepfState, content: ParadigmContent): number =>
  classifiedDims(framework).filter((d) => hasValue(content.values[d.id])).length;

/** A dimension's name. Opening it shows the definition. */
export function DimensionName({ dim }: { dim: Dimension }) {
  if (!dim.definition) return <span className="text-sm font-semibold text-ink">{dim.label}</span>;
  return (
    <details>
      <summary className="cursor-pointer text-sm font-semibold text-ink hover:text-accent">
        {dim.label}
      </summary>
      <p className="mt-1.5 text-xs leading-relaxed text-muted">{dim.definition}</p>
    </details>
  );
}

/** Every answer of one paradigm. Nothing here can be edited. */
export function Sheet({ framework, content }: { framework: VepfState; content: ParadigmContent }) {
  return (
    <div className="divide-y divide-rule">
      {framework.groups.map((g) => {
        const dims = framework.dimensions.filter((d) => d.groupId === g.id);
        const answered = dims.filter((d) =>
          d.type === 'evidence'
            ? content.evidence[d.id]?.some((r) => Object.values(r).some((t) => t.trim()))
            : hasValue(content.values[d.id]),
        );
        const blank = dims.filter((d) => !answered.includes(d));
        if (!dims.length) return null;
        return (
          <section key={g.id} className="px-6 py-6 sm:px-9">
            <h2 className="font-serif text-lg font-semibold text-ink">{g.name}</h2>
            {answered.map((d) =>
              d.type === 'evidence' ? (
                <div key={d.id} className="mt-5">
                  <DimensionName dim={d} />
                  {content.evidence[d.id].map((record, i) => (
                    <dl key={i} className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                      {d.fields
                        .filter((f) => record[f.id]?.trim())
                        .map((f) => (
                          <div key={f.id}>
                            <dt className="text-xs font-semibold text-muted">{f.label}</dt>
                            <dd className="mt-0.5 whitespace-pre-wrap text-sm leading-relaxed text-ink [overflow-wrap:anywhere]">
                              {record[f.id]}
                            </dd>
                          </div>
                        ))}
                    </dl>
                  ))}
                </div>
              ) : (
                <div
                  key={d.id}
                  className="mt-5 grid gap-2.5 sm:grid-cols-[210px_minmax(0,1fr)] sm:gap-8"
                >
                  <div>
                    <DimensionName dim={d} />
                    <p className="mt-0.5 text-xs text-muted">{valueText(d, content.values[d.id])}</p>
                  </div>
                  <Track
                    dim={d}
                    series={[
                      { name: content.name, color: content.color, value: content.values[d.id] },
                    ]}
                  />
                </div>
              ),
            )}
            {blank.length > 0 && (
              <p className="mt-5 text-xs leading-relaxed text-muted">
                Not classified: {blank.map((d) => d.label).join(', ')}
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
