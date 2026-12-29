import React, { useState } from 'react';
import { Copy, Check, Download, Globe, RotateCcw, Upload } from 'lucide-react';
import { buildStandaloneWebsiteHtml } from '../lib/standaloneSite.ts';
import { downloadBlob, loadImportedConfig, type VepfState } from '../lib/vepf.ts';

interface JsonViewProps {
  state: VepfState;
  onImportState: (next: VepfState) => void;
  onRequestReset: () => void;
  onOpenGitHub: () => void;
  onStatus: (msg: string) => void;
}

export function JsonView({
  state,
  onImportState,
  onRequestReset,
  onOpenGitHub,
  onStatus,
}: JsonViewProps) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const jsonText = JSON.stringify(state, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonText);
      setCopied(true);
      onStatus('Configuration JSON copied to clipboard.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onStatus('Clipboard access unavailable — use Download JSON instead.');
    }
  };

  const handleDownloadJson = () => {
    downloadBlob(
      'vepf-configuration-v4.json',
      new Blob([jsonText], { type: 'application/json' }),
    );
    onStatus('Downloaded vepf-configuration-v4.json');
  };

  const handleDownloadWebsite = () => {
    const html = buildStandaloneWebsiteHtml(state);
    downloadBlob('index.html', new Blob([html], { type: 'text/html;charset=utf-8' }));
    onStatus('Downloaded standalone interactive website (index.html).');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      const next = loadImportedConfig(parsed);
      onImportState(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not parse JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-lg border border-rule bg-surface p-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-accent-hover"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download JSON
          </button>
          <button
            type="button"
            onClick={handleDownloadWebsite}
            className="inline-flex items-center gap-1.5 rounded-md border border-rule-strong bg-surface px-4 py-2 text-sm font-semibold text-ink whitespace-nowrap transition-colors hover:border-accent hover:bg-band-accent"
          >
            <Globe className="h-4 w-4" aria-hidden="true" />
            Download website (.html)
          </button>
          <button
            type="button"
            onClick={onOpenGitHub}
            className="inline-flex items-center gap-1.5 rounded-md border border-rule-strong bg-surface px-4 py-2 text-sm font-semibold text-ink whitespace-nowrap transition-colors hover:border-accent hover:bg-band-accent"
          >
            Publish to GitHub Pages
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-rule-strong bg-surface px-4 py-2 text-sm font-semibold text-ink whitespace-nowrap transition-colors hover:border-accent hover:bg-band-accent">
            <Upload className="h-4 w-4" aria-hidden="true" />
            Import JSON
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-md border border-rule-strong bg-surface px-3.5 py-2 text-sm font-medium text-ink whitespace-nowrap transition-colors hover:bg-band"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-success" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copy JSON
              </>
            )}
          </button>
          <div className="flex-1" />
          <button
            type="button"
            onClick={onRequestReset}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-danger whitespace-nowrap transition-colors hover:bg-danger-soft"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Reset to example
          </button>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-md border border-[#e3b9b5] bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
          >
            Could not load configuration: {error}
          </p>
        )}

        <p className="mt-4 rounded-md bg-band px-4 py-3 text-xs leading-relaxed text-muted">
          Compatible v3 configurations can be imported directly; revised or split dimensions are left
          blank for review while preserving the original snapshot in the exported JSON. Downloading
          the standalone HTML file produces a self-contained interactive website you can host on
          GitHub Pages, Netlify, or share offline.
        </p>

        <label className="mt-5 flex flex-col gap-1.5 text-xs font-medium text-muted">
          <span>Current configuration (read-only preview)</span>
          <textarea
            readOnly
            value={jsonText}
            className="min-h-[320px] w-full resize-y rounded-md border border-rule bg-paper px-3.5 py-3 font-mono text-xs leading-relaxed text-ink"
          />
        </label>
      </section>
    </div>
  );
}
