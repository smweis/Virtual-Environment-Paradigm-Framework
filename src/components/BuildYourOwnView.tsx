import { ArrowRight, GitBranch, Lock, Plus } from 'lucide-react';
import type { Paradigm } from '../lib/vepf.ts';

interface BuildYourOwnViewProps {
  activeParadigm: Paradigm | null;
  onCreateParadigm: () => void;
  onOpenCompare: () => void;
  onOpenGitHub: () => void;
  onOpenExport: () => void;
}

const STEPS = [
  {
    num: '01',
    title: 'Start separate from the reference',
    body: 'Click Add your paradigm to name your entry, pick a color, and choose either a blank slate or a copy of an existing paradigm as a starting point. Every existing paradigm is automatically locked as a reference so you never alter the original.',
  },
  {
    num: '02',
    title: 'Classify it in Compare',
    body: 'You land right in Compare with your new paradigm active. Click any track to place markers, drag to adjust, switch to Draw range (or hold Shift) for continuous spans, and add citations or notes below the chart under Secondary evidence.',
  },
  {
    num: '03',
    title: 'Display and export your sheet',
    body: 'Open your paradigm’s tab in the top bar anytime for a clean, read-only profile sheet. Toggle Hide blank to focus on classified dimensions, then download high-resolution SVG or PNG figures for papers or slides.',
  },
  {
    num: '04',
    title: 'Publish your own permanent copy',
    body: 'While you work, changes stay private in your browser. Click Publish on GitHub to save your paradigm inside your own GitHub repository with a live website—anyone else can view it or fork a copy, but only you can edit yours.',
  },
];

export function BuildYourOwnView({
  activeParadigm,
  onCreateParadigm,
  onOpenCompare,
  onOpenGitHub,
  onOpenExport,
}: BuildYourOwnViewProps) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Hero Plate */}
      <section className="atlas-plate px-7 py-9 sm:px-10 sm:py-10">
        <h1
          className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-[38px]"
          style={{ textWrap: 'balance' }}
        >
          Build your own paradigm
        </h1>
        <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-muted">
          Create a separate paradigm, place it alongside locked references, and publish a version
          that only you can edit.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onCreateParadigm}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-accent-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add your paradigm
          </button>

          <button
            type="button"
            onClick={onOpenGitHub}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rule-strong bg-surface px-4 py-2.5 text-sm font-semibold text-ink whitespace-nowrap transition-colors hover:border-ink/40 hover:bg-band"
          >
            <GitBranch className="h-4 w-4" aria-hidden="true" />
            Publish on GitHub
          </button>

          {activeParadigm && (
            <button
              type="button"
              onClick={onOpenCompare}
              className="inline-flex items-center gap-1 px-2 py-2 text-xs font-semibold text-muted transition-colors hover:text-ink"
            >
              Open Compare
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      {/* Four-Step Guide */}
      <section className="atlas-plate overflow-hidden">
        <div className="border-b border-rule bg-band/60 px-7 py-3.5 sm:px-10">
          <h2 className="text-xs font-semibold text-ink">How it works</h2>
        </div>

        <ol className="divide-y divide-rule">
          {STEPS.map((step) => (
            <li
              key={step.num}
              className="grid grid-cols-1 gap-2 px-7 py-6 sm:grid-cols-[52px_minmax(0,1fr)] sm:gap-5 sm:px-10"
            >
              <span className="font-mono text-sm font-semibold tabular-nums text-accent">
                {step.num}
              </span>
              <div>
                <h3 className="font-serif text-xl font-semibold tracking-tight text-ink">
                  {step.title}
                </h3>
                <p className="mt-1.5 max-w-[65ch] text-sm leading-relaxed text-muted">
                  {step.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Separation & Offline Note */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="atlas-plate p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Lock className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Why others can&apos;t overwrite yours</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Your draft stays local to your browser until you publish. Once published to GitHub,
            GitHub repository permissions ensure only you (or invited collaborators) can change it.
            Visitors can only view your sheet or fork their own separate copy.
          </p>
        </div>

        <div className="atlas-plate flex flex-col justify-between p-6">
          <div>
            <h3 className="text-sm font-semibold text-ink">Prefer not to use GitHub?</h3>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              You can download your configuration as a JSON file or export a standalone interactive
              HTML webpage to archive locally or share with colleagues.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenExport}
            className="mt-4 inline-flex w-fit items-center gap-1 text-xs font-semibold text-accent hover:underline"
          >
            Go to Import / export
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
