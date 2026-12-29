import { SITE_REPO, TEMPLATE_REPO } from './published.ts';
import { absolute, viewHref } from './route.ts';
import type { Entry } from './entries.ts';

/** Opens a filled-in GitHub issue. scripts/library.ts reads the link back out of it. */
export function submissionUrl({ ref, content }: Entry): { url: string; body: string; fits: boolean } {
  const body = [
    'I’d like to add this paradigm to the library.',
    '',
    absolute(viewHref(ref)),
    '',
    'Please leave the link above as it is: it contains the whole paradigm.',
  ].join('\n');
  const start = `https://github.com/${SITE_REPO || TEMPLATE_REPO}/issues/new?title=${encodeURIComponent(
    `New paradigm: ${content.name}`,
  )}`;
  const url = `${start}&body=${encodeURIComponent(body)}`;
  // GitHub refuses very long addresses, so a paradigm with long notes has to be pasted in.
  const fits = url.length < 7000;
  return { url: fits ? url : start, body, fits };
}
