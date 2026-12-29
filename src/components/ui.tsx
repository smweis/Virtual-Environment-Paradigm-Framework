import { useState, type ReactNode } from 'react';

const base =
  'inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors disabled:opacity-50';

export const primaryButton = `${base} bg-accent text-white hover:bg-accent-hover`;
export const secondaryButton = `${base} border border-rule-strong bg-surface text-ink hover:border-ink/40 hover:bg-band`;
export const inputClass =
  'w-full rounded-lg border border-rule-strong bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70';

export const titleClass = 'font-serif text-3xl font-semibold tracking-tight text-ink sm:text-[38px]';

export function Dot({ color, className = 'h-3 w-3' }: { color: string; className?: string }) {
  return (
    <span
      className={`inline-block shrink-0 rounded-full ${className}`}
      style={{ backgroundColor: color }}
      aria-hidden="true"
    />
  );
}

/** Marks a paradigm that exists only in a share link. Anyone can make one of those. */
export function NotReviewed() {
  return (
    <span className="inline-block whitespace-nowrap rounded-full bg-[#fef0c7] px-2.5 py-0.5 text-xs font-semibold text-[#7a2e0e]">
      Not reviewed
    </span>
  );
}

/** Copies text, or shows it for copying by hand when the browser doesn't allow that. */
export function CopyButton({
  text,
  children,
  className = secondaryButton,
}: {
  text: string;
  children: ReactNode;
  className?: string;
}) {
  const [result, setResult] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setResult('copied');
      window.setTimeout(() => setResult('idle'), 2000);
    } catch {
      setResult('failed');
    }
  };
  if (result === 'failed') {
    return (
      <input
        readOnly
        autoFocus
        value={text}
        aria-label="Copy this text"
        onFocus={(e) => e.currentTarget.select()}
        className={`${inputClass} max-w-xs font-mono text-xs`}
      />
    );
  }
  return (
    <button type="button" onClick={copy} className={className}>
      <span aria-live="polite" className="contents">
        {result === 'copied' ? 'Copied' : children}
      </span>
    </button>
  );
}

/** Links web addresses and DOIs, and leaves any other citation as text. */
export function Source({ text }: { text: string }) {
  const trimmed = text.trim();
  const href = /^https?:\/\/\S+$/i.test(trimmed)
    ? trimmed
    : /^(doi:\s*)?10\.\d{4,9}\/\S+$/i.test(trimmed)
      ? `https://doi.org/${trimmed.replace(/^doi:\s*/i, '')}`
      : null;
  if (!href) return <span className="break-words">{trimmed}</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="break-all font-medium text-accent hover:underline"
    >
      {trimmed}
    </a>
  );
}
