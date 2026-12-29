import { useEffect, useState } from 'react';
import { publishedState } from './published.ts';
import {
  contentOf,
  decodeShare,
  fingerprint,
  frameworkHash,
  type ParadigmContent,
} from './share.ts';
import { validateV4, type VepfState } from './vepf.ts';

/**
 * A locked paradigm. `ref` is what addresses use: "l.<id>" for one in the library,
 * "s.<code>" for one held entirely in a share link.
 */
export interface Entry {
  ref: string;
  inLibrary: boolean;
  framework: VepfState;
  content: ParadigmContent;
}

export const framework = publishedState();
export const currentHash = frameworkHash(framework);

export const libraryEntries: Entry[] = framework.paradigms.map((p) => ({
  ref: `l.${p.id}`,
  inLibrary: true,
  framework,
  content: contentOf(framework, p.id),
}));

const libraryPrints = new Set(libraryEntries.map((e) => print(e.framework, e.content)));

// The name, answers, description and source all have to match, since all of them are reviewed.
function print(state: VepfState, c: ParadigmContent): string {
  return JSON.stringify([fingerprint(state, c), c.summary, c.source]);
}

/** Whether the owner has approved exactly this, even when it was opened from a share link. */
export const isReviewed = (entry: Entry): boolean =>
  entry.inLibrary || libraryPrints.has(print(entry.framework, entry.content));

export const isCurrent = (entry: Entry): boolean =>
  entry.framework === framework || frameworkHash(entry.framework) === currentHash;

const loaded = new Map<string, Promise<VepfState | null>>();

/** Earlier framework versions are published next to the site, see frameworkHistory.ts. */
async function loadFramework(hash: string): Promise<VepfState | null> {
  if (hash === currentHash) return framework;
  if (!/^[a-z0-9]+$/.test(hash)) return null;
  let request = loaded.get(hash);
  if (!request) {
    request = fetch(`frameworks/${hash}.json`).then(async (resp) => {
      if (resp.status === 404) return null;
      if (!resp.ok) throw new Error('Could not load this paradigm. Check your connection.');
      return validateV4(await resp.json());
    });
    loaded.set(hash, request);
    request.catch(() => loaded.delete(hash));
  }
  return request;
}

export async function resolveEntry(ref: string): Promise<Entry> {
  if (ref.startsWith('s.')) {
    const result = await decodeShare(ref.slice(2), loadFramework);
    return { ref, inLibrary: false, ...result };
  }
  const entry = libraryEntries.find((e) => e.ref === ref);
  if (!entry) throw new Error('This paradigm isn’t in the library.');
  return entry;
}

export interface EntryResult {
  entry: Entry | null;
  error: string | null;
}

export function useEntry(ref: string | null): EntryResult {
  const [result, setResult] = useState<EntryResult & { ref: string | null }>({
    ref: null,
    entry: null,
    error: null,
  });
  useEffect(() => {
    if (!ref) return;
    let active = true;
    resolveEntry(ref).then(
      (entry) => active && setResult({ ref, entry, error: null }),
      (err: unknown) =>
        active &&
        setResult({
          ref,
          entry: null,
          error: err instanceof Error ? err.message : 'Could not open this paradigm.',
        }),
    );
    return () => {
      active = false;
    };
  }, [ref]);
  return result.ref === ref ? result : { entry: null, error: null };
}
