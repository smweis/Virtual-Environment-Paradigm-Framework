import { useSyncExternalStore } from 'react';
import { framework } from './entries.ts';
import {
  adaptContent,
  contentOf,
  frameworkWith,
  signaturesOf,
  type ParadigmContent,
} from './share.ts';
import { PALETTE, uid } from './vepf.ts';

/** An unfinished paradigm. Drafts are the only thing on the site that can be edited. */
export interface Draft {
  id: string;
  content: ParadigmContent;
  /** What each dimension meant when it was answered, in case the framework changes. */
  signatures: Record<string, string>;
}

/** A finished paradigm. The share code holds all of it, so there is nothing left to edit. */
export interface Finished {
  code: string;
  name: string;
  color: string;
}

interface Mine {
  drafts: Draft[];
  finished: Finished[];
}

// Every project site of one GitHub account shares browser storage, so the path keeps them apart.
const KEY = `vepf-mine:${window.location.pathname.replace(/index\.html$/, '')}`;

function read(): Mine {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Partial<Mine> | null;
    const drafts = (Array.isArray(raw?.drafts) ? raw.drafts : []).flatMap((d) => {
      try {
        const adapted = adaptContent(d.content, d.signatures, framework);
        // Unlike contentOf, keep the name as typed so an empty box stays empty.
        const clean = contentOf(frameworkWith(framework, 'p', adapted), 'p');
        const content = { ...clean, name: String(d.content.name ?? '') };
        return [{ id: String(d.id), content, signatures: signaturesOf(framework) }];
      } catch {
        return [];
      }
    });
    const finished = (Array.isArray(raw?.finished) ? raw.finished : []).filter(
      (f) => typeof f?.code === 'string' && typeof f.name === 'string',
    );
    return { drafts, finished };
  } catch {
    return { drafts: [], finished: [] };
  }
}

let mine = read();
let saved = true;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

function update(change: (current: Mine) => Mine): void {
  // Start from storage so that a second open tab doesn't lose its work.
  mine = change(saved ? read() : mine);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(mine));
    saved = true;
  } catch {
    saved = false;
  }
  notify();
}

window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  mine = read();
  notify();
});

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

export const useMine = (): Mine => useSyncExternalStore(subscribe, () => mine);

/** False when the browser refuses to store data, for example when storage is full. */
export const useSaved = (): boolean => useSyncExternalStore(subscribe, () => saved);

export function createDraft(from?: ParadigmContent, signatures?: Record<string, string>): string {
  const id = uid('d');
  const used = framework.paradigms.length + mine.drafts.length + mine.finished.length;
  const content: ParadigmContent = from
    ? adaptContent(from, signatures ?? signaturesOf(framework), framework)
    : {
        name: '',
        color: PALETTE[used % PALETTE.length],
        summary: '',
        source: '',
        values: {},
        evidence: {},
      };
  update((m) => ({
    ...m,
    drafts: [...m.drafts, { id, content, signatures: signaturesOf(framework) }],
  }));
  return id;
}

export function saveDraft(id: string, content: ParadigmContent): void {
  update((m) => ({ ...m, drafts: m.drafts.map((d) => (d.id === id ? { ...d, content } : d)) }));
}

export function deleteDraft(id: string): void {
  update((m) => ({ ...m, drafts: m.drafts.filter((d) => d.id !== id) }));
}

/** Locks a draft: the editable copy is deleted and only the share code is kept. */
export function finishDraft(id: string, code: string, content: ParadigmContent): void {
  update((m) => ({
    drafts: m.drafts.filter((d) => d.id !== id),
    finished: [
      ...m.finished.filter((f) => f.code !== code),
      { code, name: content.name.trim(), color: content.color },
    ],
  }));
}

export function forgetFinished(code: string): void {
  update((m) => ({ ...m, finished: m.finished.filter((f) => f.code !== code) }));
}
