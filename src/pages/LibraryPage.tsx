import { useState, type ReactNode } from 'react';
import { Download, ExternalLink, Plus } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { classifiedDims, countAnswers } from '../components/Sheet.tsx';
import { Signature } from '../components/Track.tsx';
import { Dot, inputClass, primaryButton, secondaryButton, titleClass } from '../components/ui.tsx';
import { downloadData } from '../lib/data.ts';
import { framework, libraryEntries } from '../lib/entries.ts';
import { deleteDraft, forgetFinished, useMine } from '../lib/mine.ts';
import { PAPER } from '../lib/paper.ts';
import { createHref, viewHref } from '../lib/route.ts';

const dims = classifiedDims(framework);

function Row({
  color,
  name,
  href,
  action,
  onRemove,
  removeLabel,
}: {
  color: string;
  name: string;
  href: string;
  action: string;
  onRemove: () => void;
  removeLabel: string;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
      <Dot color={color} />
      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{name}</span>
      <a
        href={href}
        aria-label={`${action} ${name}`}
        className="text-sm font-semibold text-accent hover:underline"
      >
        {action}
      </a>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`${removeLabel} ${name}`}
        className="text-sm text-muted hover:text-danger hover:underline"
      >
        {removeLabel}
      </button>
    </li>
  );
}

export function LibraryPage() {
  const { drafts, finished } = useMine();
  const [query, setQuery] = useState('');
  const [removing, setRemoving] = useState<{
    title: string;
    message: string;
    label: string;
    run: () => void;
  } | null>(null);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = libraryEntries.filter(({ content }) => {
    const text = `${content.name} ${content.summary} ${content.source}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });

  const rows: ReactNode[] = [
    ...drafts.map((d) => {
      const name = d.content.name.trim() || 'Untitled draft';
      return (
        <Row
          key={d.id}
          color={d.content.color}
          name={name}
          href={createHref(d.id)}
          action="Continue"
          removeLabel="Delete"
          onRemove={() =>
            setRemoving({
              title: `Delete “${name}”?`,
              message: 'This draft is saved only in this browser. It can’t be recovered.',
              label: 'Delete draft',
              run: () => deleteDraft(d.id),
            })
          }
        />
      );
    }),
    ...finished.map((f) => (
      <Row
        key={f.code}
        color={f.color}
        name={f.name}
        href={viewHref(`s.${f.code}`)}
        action="View"
        removeLabel="Remove"
        onRemove={() =>
          setRemoving({
            title: `Remove “${f.name}” from this list?`,
            message:
              'Its share link keeps working for anyone who has it. If nobody has the link, the paradigm is lost.',
            label: 'Remove',
            run: () => forgetFinished(f.code),
          })
        }
      />
    )),
  ];

  return (
    <>
      <section className="atlas-plate px-6 py-8 sm:px-9 sm:py-10">
        <h1 className={titleClass} style={{ textWrap: 'balance' }}>
          One framework for describing navigation paradigms
        </h1>
        <p className="mt-3 max-w-[66ch] text-[15px] leading-relaxed text-muted">
          A virtual environment paradigm combines an environment, a learning procedure and a set of
          tasks. The framework describes each one on the same {dims.length} dimensions, so you can
          see what a paradigm measures and how it differs from others.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a href="#/about" className={primaryButton}>
            About the framework
          </a>
          <a
            href={PAPER.url}
            target="_blank"
            rel="noopener noreferrer"
            className={secondaryButton}
          >
            Read the paper
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </section>

      {rows.length > 0 && (
        <section className="mt-9">
          <h2 className="text-sm font-semibold text-ink">Yours, saved in this browser</h2>
          <ul className="atlas-plate mt-3 divide-y divide-rule">{rows}</ul>
        </section>
      )}

      <section className="mt-9">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-ink">
            Library{' '}
            <span className="font-normal text-muted tabular-nums">({libraryEntries.length})</span>
          </h2>
          {libraryEntries.length > 6 && (
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search paradigms"
              aria-label="Search paradigms"
              className={`${inputClass} max-w-xs`}
            />
          )}
          <button
            type="button"
            onClick={() =>
              downloadData(
                'vepf-library',
                framework,
                libraryEntries.map((entry) => ({ entry, content: entry.content })),
              )
            }
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download all data
          </button>
        </div>
        <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map(({ ref, content }) => (
            <li key={ref}>
              <a
                href={viewHref(ref)}
                className="atlas-plate flex h-full flex-col p-6 transition-colors hover:border-ink/35"
              >
                <span className="flex items-center gap-2.5">
                  <Dot color={content.color} />
                  <span className="min-w-0 font-serif text-xl font-semibold leading-tight text-ink [overflow-wrap:anywhere]">
                    {content.name}
                  </span>
                </span>
                {content.summary && (
                  <span className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted">
                    {content.summary}
                  </span>
                )}
                <span className="mt-auto block pt-5">
                  <Signature dims={dims} values={content.values} color={content.color} />
                  <span className="mt-2 block text-xs text-muted tabular-nums">
                    {countAnswers(framework, content)} of {dims.length} dimensions classified
                  </span>
                </span>
              </a>
            </li>
          ))}
          <li>
            <div className="flex h-full min-h-48 flex-col items-start justify-center gap-4 rounded-xl border border-dashed border-rule-strong p-6">
              <p className="text-sm leading-relaxed text-muted">
                {words.length && !shown.length
                  ? 'Nothing matches your search. Is it missing from the library?'
                  : 'Is your paradigm missing? Describe it in a few minutes, no account needed.'}
              </p>
              <a href={createHref()} className={primaryButton}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create a paradigm
              </a>
            </div>
          </li>
        </ul>
      </section>

      <ConfirmDialog
        open={removing !== null}
        title={removing?.title ?? ''}
        message={removing?.message ?? ''}
        confirmLabel={removing?.label}
        destructive
        onConfirm={() => {
          removing?.run();
          setRemoving(null);
        }}
        onCancel={() => setRemoving(null)}
      />
    </>
  );
}
