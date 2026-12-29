import React, { useEffect, useRef, useState } from 'react';
import { Lock, X } from 'lucide-react';
import { PALETTE, type Paradigm } from '../lib/vepf.ts';

interface CreateParadigmModalProps {
  open: boolean;
  paradigms: Paradigm[];
  defaultCopyFromId: string | null;
  onCreate: (opts: { name: string; color: string; copyFromId: string | null }) => void;
  onClose: () => void;
}

export function CreateParadigmModal({
  open,
  paradigms,
  defaultCopyFromId,
  onCreate,
  onClose,
}: CreateParadigmModalProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(PALETTE[0]);
  const [mode, setMode] = useState<'blank' | 'copy'>('blank');
  const [copyFromId, setCopyFromId] = useState<string>('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const usedColors = new Set(paradigms.map((p) => p.color.toUpperCase()));
    const nextColor =
      PALETTE.find((c) => !usedColors.has(c.toUpperCase())) ??
      PALETTE[paradigms.length % PALETTE.length];
    setName('');
    setColor(nextColor);
    setMode('blank');
    setCopyFromId(defaultCopyFromId ?? paradigms[0]?.id ?? '');
    window.setTimeout(() => inputRef.current?.focus(), 40);
  }, [open, paradigms, defaultCopyFromId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const trimmed = name.trim();
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed) {
      inputRef.current?.focus();
      return;
    }
    onCreate({
      name: trimmed,
      color,
      copyFromId: mode === 'copy' && copyFromId ? copyFromId : null,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-paradigm-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-rule bg-surface p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="create-paradigm-title"
              className="font-serif text-2xl font-semibold tracking-tight text-ink"
            >
              Add your paradigm
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Name it and jump straight into classifying it against locked references.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-md p-1 text-muted transition-colors hover:bg-band hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Paradigm name */}
          <label className="block">
            <span className="text-xs font-semibold text-ink">Paradigm name</span>
            <input
              ref={inputRef}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Campus Wayfinding Task"
              className="mt-1.5 w-full rounded-lg border border-rule-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </label>

          {/* Color picker */}
          <div>
            <span className="block text-xs font-semibold text-ink">Series color</span>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              {PALETTE.map((swatch) => {
                const selected = swatch.toUpperCase() === color.toUpperCase();
                return (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`Choose color ${swatch}`}
                    aria-pressed={selected}
                    onClick={() => setColor(swatch)}
                    className={`h-7 w-7 rounded-full border-2 transition-transform ${
                      selected
                        ? 'scale-110 border-ink ring-2 ring-ink/15'
                        : 'border-white shadow-sm hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch }}
                  />
                );
              })}
            </div>
          </div>

          {/* Starting point */}
          {paradigms.length > 0 && (
            <div>
              <span className="block text-xs font-semibold text-ink">Start from</span>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode('blank')}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                    mode === 'blank'
                      ? 'border-accent bg-band-accent text-accent'
                      : 'border-rule bg-paper text-muted hover:text-ink'
                  }`}
                >
                  Blank slate
                </button>
                <button
                  type="button"
                  onClick={() => setMode('copy')}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                    mode === 'copy'
                      ? 'border-accent bg-band-accent text-accent'
                      : 'border-rule bg-paper text-muted hover:text-ink'
                  }`}
                >
                  Copy an existing one
                </button>
              </div>
              {mode === 'copy' && (
                <select
                  value={copyFromId}
                  onChange={(e) => setCopyFromId(e.target.value)}
                  aria-label="Paradigm to copy from"
                  className="mt-2.5 w-full rounded-lg border border-rule-strong bg-surface px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                >
                  {paradigms.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {paradigms.length > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-rule bg-paper px-3 py-2.5 text-xs text-muted">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink/70" aria-hidden="true" />
              <span>
                Existing paradigms will be locked as reference so you can compare without editing
                them.
              </span>
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-rule-strong bg-surface px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-band"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!trimmed}
            className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
          >
            Create &amp; classify
          </button>
        </div>
      </form>
    </div>
  );
}
