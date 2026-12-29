import { Download, ExternalLink } from 'lucide-react';
import { primaryButton, secondaryButton } from '../components/ui.tsx';
import { CONFIG_FILE_NAME, SITE_REPO, TEMPLATE_REPO, configToJson } from '../lib/published.ts';
import { downloadBlob, type VepfState } from '../lib/vepf.ts';

export function PublishSteps({
  state,
  onStatus,
}: {
  state: VepfState;
  onStatus: (msg: string) => void;
}) {
  const repo = SITE_REPO || TEMPLATE_REPO;
  const download = () => {
    downloadBlob(CONFIG_FILE_NAME, new Blob([configToJson(state)], { type: 'application/json' }));
    onStatus(`Downloaded ${CONFIG_FILE_NAME}`);
  };
  return (
    <ol className="atlas-plate divide-y divide-rule text-sm leading-relaxed text-muted">
      <li className="p-6 sm:px-9">
        <h2 className="text-base font-semibold text-ink">1. Download your version</h2>
        <p className="mt-1">
          If you approved submissions since you started editing, discard your edits and redo them
          first. This file replaces the whole library.
        </p>
        <button type="button" onClick={download} className={`${primaryButton} mt-4`}>
          <Download className="h-4 w-4" aria-hidden="true" />
          Download {CONFIG_FILE_NAME}
        </button>
      </li>
      <li className="p-6 sm:px-9">
        <h2 className="text-base font-semibold text-ink">2. Upload it to GitHub</h2>
        <p className="mt-1">
          Add the file and click Commit changes. The site updates itself within a few minutes. The
          file must be named exactly {CONFIG_FILE_NAME}, so rename it if your browser added a number.
        </p>
        <a
          href={`https://github.com/${repo}/upload/main`}
          target="_blank"
          rel="noopener noreferrer"
          className={`${secondaryButton} mt-4`}
        >
          Upload to GitHub
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
      </li>
    </ol>
  );
}
