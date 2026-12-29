import { useState } from 'react';
import { ArrowLeftRight, Download, ExternalLink, Link2, Lock } from 'lucide-react';
import { Sheet, classifiedDims, countAnswers } from '../components/Sheet.tsx';
import {
  CopyButton,
  Dot,
  NotReviewed,
  Source,
  primaryButton,
  secondaryButton,
  titleClass,
} from '../components/ui.tsx';
import { downloadData } from '../lib/data.ts';
import { isCurrent, isReviewed, type Entry } from '../lib/entries.ts';
import { createDraft } from '../lib/mine.ts';
import { absolute, compareHref, createHref, go, viewHref } from '../lib/route.ts';
import { frameworkWith, signaturesOf } from '../lib/share.ts';
import { submissionUrl } from '../lib/submit.ts';
import { buildProfileSvgString, exportGraphic } from '../lib/svgExport.ts';

export const fileSlug = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'paradigm';

function SharePanel({ entry }: { entry: Entry }) {
  const submission = submissionUrl(entry);
  const listed = isReviewed(entry);
  return (
    <section className="mb-6 rounded-xl border border-accent/25 bg-band-accent px-6 py-5">
      <h2 className="font-serif text-lg font-semibold text-ink">This paradigm lives in its link</h2>
      <p className="mt-1 max-w-[70ch] text-sm leading-relaxed text-muted">
        Anyone with the link can view and compare it, and nobody can change it. Keep a copy: if the
        link is lost, the paradigm can’t be recovered.
        {listed
          ? ' The same paradigm is also in the library.'
          : ' Anyone can make a link like this, and nobody has checked this one.'}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <CopyButton text={absolute(viewHref(entry.ref))} className={primaryButton}>
          <Link2 className="h-4 w-4" aria-hidden="true" />
          Copy link
        </CopyButton>
        {!listed && isCurrent(entry) && (
          <>
            {!submission.fits && <CopyButton text={submission.body}>1. Copy submission</CopyButton>}
            <a
              href={submission.url}
              target="_blank"
              rel="noopener noreferrer"
              className={secondaryButton}
            >
              {submission.fits ? 'Submit to the library' : '2. Paste it on GitHub'}
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
            <span className="text-xs text-muted">
              Needs a free GitHub account. Submissions are reviewed.
            </span>
          </>
        )}
      </div>
    </section>
  );
}

export function ViewPage({ entry }: { entry: Entry }) {
  const { framework, content } = entry;
  const [error, setError] = useState('');
  const total = classifiedDims(framework).length;

  const download = (format: 'svg' | 'png') => {
    setError('');
    const state = frameworkWith(framework, 'p', content);
    exportGraphic(
      buildProfileSvgString(state, state.paradigms[0], false),
      `vepf-${fileSlug(content.name)}`,
      format,
      setError,
    );
  };

  return (
    <>
      {!entry.inLibrary && <SharePanel entry={entry} />}
      <article className="atlas-plate overflow-hidden">
        <header className="border-b border-rule px-6 py-8 sm:px-9">
          <h1 className={`${titleClass} flex items-center gap-3.5 [overflow-wrap:anywhere]`}>
            <Dot color={content.color} className="h-4 w-4" />
            {content.name}
          </h1>
          {content.summary && (
            <p className="mt-3 max-w-[70ch] whitespace-pre-wrap text-[15px] leading-relaxed text-ink">
              {content.summary}
            </p>
          )}
          {content.source && (
            <p className="mt-2 max-w-[70ch] text-sm text-muted">
              <Source text={content.source} />
            </p>
          )}
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            {!isReviewed(entry) && <NotReviewed />}
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Locked
            </span>
            <span className="tabular-nums">
              {countAnswers(framework, content)} of {total} dimensions classified
            </span>
            {!isCurrent(entry) && <span>Uses an earlier version of the framework</span>}
          </p>
          <div className="no-print mt-6 flex flex-wrap items-center gap-3">
            <a
              href={compareHref(entry.ref)}
              className={entry.inLibrary ? primaryButton : secondaryButton}
            >
              <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              Compare
            </a>
            <button type="button" onClick={() => download('png')} className={secondaryButton}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Download figure
            </button>
            <button
              type="button"
              onClick={() => download('svg')}
              className="px-1 text-sm font-medium text-muted hover:text-ink hover:underline"
            >
              or SVG
            </button>
            <button
              type="button"
              onClick={() =>
                downloadData(`vepf-${fileSlug(content.name)}`, framework, [{ entry, content }])
              }
              className={secondaryButton}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download data
            </button>
          </div>
          {error && (
            <p role="alert" className="mt-3 text-sm text-danger">
              {error}
            </p>
          )}
        </header>
        <Sheet framework={framework} content={content} />
      </article>
      <p className="no-print mt-6 text-sm text-muted">
        Want something similar?{' '}
        <button
          type="button"
          onClick={() => go(createHref(createDraft(content, signaturesOf(framework))))}
          className="font-semibold text-accent hover:underline"
        >
          Start a new paradigm from this one
        </button>
      </p>
    </>
  );
}
