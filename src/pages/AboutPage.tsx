import { useState } from 'react';
import { PaperFigure } from '../components/PaperFigure.tsx';
import { ExternalLink } from 'lucide-react';
import { framework } from '../lib/entries.ts';
import { PAPER } from '../lib/paper.ts';
import { titleClass } from '../components/ui.tsx';

export function AboutPage() {
  const [selected, setSelected] = useState<string | null>(null);
  const select = (id: string) => {
    setSelected(id);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  return (
    <>
      <h1 className={titleClass}>About the framework</h1>
      <p className="mt-3 max-w-[70ch] text-[15px] leading-relaxed text-muted">
        Every paradigm on this site is described on the same dimensions. Select one in the figure to
        read its definition.
      </p>
      {[framework.subtitle, framework.note].filter(Boolean).map((text) => (
        <p key={text} className="mt-2 max-w-[70ch] text-sm leading-relaxed text-muted">
          {text}
        </p>
      ))}
      <a
        href={PAPER.url}
        target="_blank"
        rel="noopener noreferrer"
        className="atlas-plate mt-7 flex flex-col items-start justify-between gap-x-6 gap-y-3 px-6 py-5 transition-colors hover:border-ink/35 sm:flex-row sm:px-9"
      >
        <span>
          <span className="block font-serif text-lg font-semibold leading-snug text-ink">
            {PAPER.title}
          </span>
          <span className="mt-1.5 block text-sm text-muted">
            {PAPER.authors}, {PAPER.where}
          </span>
        </span>
        <span className="mt-1 inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-accent">
          Read the paper
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </span>
      </a>
      <div className="mt-6">
        <PaperFigure state={framework} selectedDim={selected} onSelectDim={select} />
      </div>
      <div className="atlas-plate mt-6 divide-y divide-rule">
        {framework.groups.map((g) => (
          <section key={g.id} className="px-6 py-6 sm:px-9">
            <h2 className="font-serif text-xl font-semibold text-ink">{g.name}</h2>
            <dl>
              {framework.dimensions
                .filter((d) => d.groupId === g.id)
                .map((d) => (
                  <div
                    key={d.id}
                    id={d.id}
                    className={`-mx-3 mt-3 rounded-lg px-3 py-2 ${
                      selected === d.id ? 'bg-band-accent' : ''
                    }`}
                  >
                    <dt className="text-sm font-semibold text-ink">{d.label}</dt>
                    <dd className="mt-1 max-w-[75ch] text-sm leading-relaxed text-muted">
                      {d.definition}
                      {d.anchors.length > 0 && (
                        <span className="mt-1 block text-xs">
                          {d.type === 'continuum'
                            ? `From ${d.anchors[0]} (1) to ${d.anchors[1]} (7)`
                            : d.anchors.join(' · ')}
                        </span>
                      )}
                    </dd>
                  </div>
                ))}
            </dl>
          </section>
        ))}
      </div>
    </>
  );
}
