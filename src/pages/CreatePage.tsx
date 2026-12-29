import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Lock } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { Question } from '../components/Question.tsx';
import { Sheet, classifiedDims, countAnswers } from '../components/Sheet.tsx';
import { Signature } from '../components/Track.tsx';
import { Dot, inputClass, primaryButton, secondaryButton, titleClass } from '../components/ui.tsx';
import { framework } from '../lib/entries.ts';
import { finishDraft, saveDraft, useSaved, type Draft } from '../lib/mine.ts';
import { go, viewHref } from '../lib/route.ts';
import { LIMITS, encodeShare, type ParadigmContent } from '../lib/share.ts';
import { PALETTE, hasValue } from '../lib/vepf.ts';

const groups = framework.groups.filter((g) => framework.dimensions.some((d) => d.groupId === g.id));
const steps = ['Name it', ...groups.map((g) => g.name.replace(/^Properties of the /, '')), 'Finish'];
const dims = classifiedDims(framework);

export function CreatePage({ draft }: { draft: Draft }) {
  const { id, content } = draft;
  const [step, setStep] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');
  const top = useRef<HTMLHeadingElement>(null);
  const current = useRef<HTMLButtonElement>(null);
  const firstRender = useRef(true);
  const saved = useSaved();
  const last = steps.length - 1;
  const group = groups[step - 1];
  const answers = countAnswers(framework, content);
  const named = content.name.trim() !== '';

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    current.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
    window.scrollTo({ top: 0 });
    top.current?.focus({ preventScroll: true });
  }, [step]);

  const change = (patch: Partial<ParadigmContent>) => saveDraft(id, { ...content, ...patch });

  const finish = async () => {
    setConfirming(false);
    try {
      const code = await encodeShare(framework, content);
      finishDraft(id, code, content);
      go(viewHref(`s.${code}`), true);
    } catch {
      setError('Your browser couldn’t create the link. Update it, or try a different browser.');
    }
  };

  const isDone = (i: number): boolean => {
    if (i === 0) return named;
    if (i === last) return false;
    return framework.dimensions
      .filter((d) => d.groupId === groups[i - 1].id)
      .every((d) =>
        d.type === 'evidence'
          ? content.evidence[d.id]?.some((r) => Object.values(r).some((t) => t.trim()))
          : hasValue(content.values[d.id]),
      );
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[230px_minmax(0,1fr)]">
      <aside className="no-print min-w-0 lg:sticky lg:top-24 lg:self-start">
        <p className="flex items-center gap-2.5 font-serif text-lg font-semibold text-ink">
          <Dot color={content.color} />
          <span className="min-w-0 truncate">{content.name.trim() || 'New paradigm'}</span>
        </p>
        <div className="mt-3 hidden lg:block">
          <Signature dims={dims} values={content.values} color={content.color} />
        </div>
        <p className="mt-2 text-xs text-muted tabular-nums">
          {answers} of {dims.length} answered
        </p>
        <nav aria-label="Steps" className="mt-4">
          <ol className="flex gap-1 overflow-x-auto pb-1 lg:flex-col">
            {steps.map((label, i) => (
              <li key={i} className="shrink-0">
                <button
                  type="button"
                  ref={i === step ? current : undefined}
                  onClick={() => setStep(i)}
                  aria-current={i === step ? 'step' : undefined}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    i === step
                      ? 'bg-band-accent font-semibold text-accent'
                      : 'text-muted hover:bg-band hover:text-ink'
                  }`}
                >
                  {label}
                  {isDone(i) && (
                    <span className="text-success">
                      <span aria-hidden="true">✓</span>
                      <span className="sr-only">complete</span>
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <p role="status" className={`mt-4 text-xs ${saved ? 'text-muted' : 'text-danger'}`}>
          {saved
            ? 'Saved in this browser as you go.'
            : 'Your browser isn’t saving this draft. Finish before you close the page.'}
        </p>
      </aside>

      <div className="min-w-0">
        <h1 ref={top} tabIndex={-1} className={`${titleClass} outline-none!`}>
          {step === 0 ? 'Create a paradigm' : step === last ? 'Check and finish' : group.name}
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          {step === 0
            ? 'Describe your paradigm by answering one question per dimension.'
            : step === last
              ? 'Finishing locks your paradigm and gives you a link to share.'
              : 'Skip anything that doesn’t apply or that you don’t know.'}
        </p>

        <div className={`atlas-plate mt-6 ${step === last ? 'overflow-hidden' : 'p-6 sm:p-9'}`}>
          {step === 0 && (
            <div className="space-y-6">
              <label className="block text-sm font-semibold text-ink">
                Name
                <input
                  type="text"
                  value={content.name}
                  maxLength={LIMITS.name}
                  onChange={(e) => change({ name: e.target.value })}
                  placeholder="For example, Virtual Silcton"
                  className={`${inputClass} mt-1.5 font-normal`}
                />
              </label>
              <label className="block text-sm font-semibold text-ink">
                What is it? <span className="font-normal text-muted">(optional)</span>
                <textarea
                  rows={3}
                  value={content.summary}
                  maxLength={LIMITS.summary}
                  onChange={(e) => change({ summary: e.target.value })}
                  placeholder="What participants do, in a sentence or two"
                  className={`${inputClass} mt-1.5 resize-y font-normal`}
                />
              </label>
              <label className="block text-sm font-semibold text-ink">
                Citation, DOI or web address{' '}
                <span className="font-normal text-muted">(optional)</span>
                <input
                  type="text"
                  value={content.source}
                  maxLength={LIMITS.source}
                  onChange={(e) => change({ source: e.target.value })}
                  className={`${inputClass} mt-1.5 font-normal`}
                />
              </label>
              <fieldset>
                <legend className="text-sm font-semibold text-ink">Color</legend>
                <div className="mt-2 flex flex-wrap gap-3">
                  {PALETTE.map((hex, i) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Color ${i + 1}`}
                      aria-pressed={content.color.toLowerCase() === hex.toLowerCase()}
                      onClick={() => change({ color: hex })}
                      className={`h-8 w-8 rounded-full ${
                        content.color.toLowerCase() === hex.toLowerCase()
                          ? 'ring-2 ring-ink ring-offset-2'
                          : ''
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </fieldset>
            </div>
          )}

          {group && step !== last && (
            <div className="divide-y divide-rule">
              {framework.dimensions
                .filter((d) => d.groupId === group.id)
                .map((d) => (
                  <Question
                    key={d.id}
                    dim={d}
                    value={content.values[d.id]}
                    records={content.evidence[d.id] ?? []}
                    onValue={(v) => {
                      const values = { ...content.values };
                      if (v === null) delete values[d.id];
                      else values[d.id] = v;
                      change({ values });
                    }}
                    onRecords={(r) => change({ evidence: { ...content.evidence, [d.id]: r } })}
                  />
                ))}
            </div>
          )}

          {step === last && (
            <>
              {(!named || answers === 0) && (
                <p className="border-b border-rule bg-danger-soft px-6 py-4 text-sm text-danger sm:px-9">
                  {named ? 'Answer at least one question before you finish.' : 'Give it a name first. '}
                  {!named && (
                    <button
                      type="button"
                      onClick={() => setStep(0)}
                      className="font-semibold underline"
                    >
                      Add a name
                    </button>
                  )}
                </p>
              )}
              <Sheet framework={framework} content={content} />
            </>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-4 text-sm text-danger">
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center justify-between gap-3">
          {step > 0 ? (
            <button type="button" onClick={() => setStep(step - 1)} className={secondaryButton}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </button>
          ) : (
            <span />
          )}
          {step === last ? (
            <button
              type="button"
              disabled={!named || answers === 0}
              onClick={() => setConfirming(true)}
              className={primaryButton}
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              Finish and lock
            </button>
          ) : (
            <button type="button" onClick={() => setStep(step + 1)} className={primaryButton}>
              Next
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        title={`Lock “${content.name.trim()}”?`}
        message="You won’t be able to change it afterwards. To correct something later, you can start a new version from it."
        confirmLabel="Finish and lock"
        onConfirm={finish}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
