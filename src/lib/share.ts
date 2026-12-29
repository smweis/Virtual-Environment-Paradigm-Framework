// Share links hold a whole paradigm, so a link can never change after it is made.
// This file runs in the browser and in scripts/library.ts, so it must not touch the DOM.
import {
  hasValue,
  isHex,
  isRange,
  validateV4,
  type Dimension,
  type DimensionValue,
  type EvidenceRecord,
  type VepfState,
} from './vepf.ts';

export interface ParadigmContent {
  name: string;
  color: string;
  summary: string;
  source: string;
  values: Record<string, DimensionValue>;
  evidence: Record<string, EvidenceRecord[]>;
}

export const LIMITS = { name: 100, summary: 600, source: 400, field: 3000 } as const;

const FORMAT = 1;
const MAX_BYTES = 300_000;

/** The parts of a dimension that give a stored answer its meaning. Wording can change freely. */
export const dimensionSignature = (d: Dimension): string =>
  JSON.stringify([d.id, d.type, d.anchors, d.fields.map((f) => f.id)]);

/** Identifies the framework version that a set of answers belongs to. */
export function frameworkHash(framework: VepfState): string {
  const text = framework.dimensions.map(dimensionSignature).join('\n');
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** A framework holding exactly one paradigm. Invalid answers are dropped. */
export function frameworkWith(
  framework: VepfState,
  id: string,
  content: ParadigmContent,
): VepfState {
  return validateV4({
    ...framework,
    paradigms: [
      {
        id,
        name: content.name,
        color: content.color,
        summary: content.summary,
        source: content.source,
      },
    ],
    values: { [id]: content.values },
    evidence: { [id]: content.evidence },
  });
}

export function contentOf(framework: VepfState, id: string): ParadigmContent {
  const p = framework.paradigms.find((x) => x.id === id);
  if (!p) throw new Error('Paradigm not found.');
  return {
    name: p.name,
    color: p.color,
    summary: p.summary ?? '',
    source: p.source ?? '',
    values: framework.values[id] ?? {},
    evidence: framework.evidence[id] ?? {},
  };
}

/** Keeps the answers whose dimension means the same thing in both frameworks. */
export function adaptContent(
  content: ParadigmContent,
  signatures: Record<string, string>,
  target: VepfState,
): ParadigmContent {
  const same = new Set(
    target.dimensions.filter((d) => signatures[d.id] === dimensionSignature(d)).map((d) => d.id),
  );
  const keep = <T,>(map: Record<string, T>): Record<string, T> =>
    Object.fromEntries(Object.entries(map).filter(([id]) => same.has(id)));
  return { ...content, values: keep(content.values), evidence: keep(content.evidence) };
}

export const signaturesOf = (framework: VepfState): Record<string, string> =>
  Object.fromEntries(framework.dimensions.map((d) => [d.id, dimensionSignature(d)]));

// Answers are stored in dimension order, which keeps links short.
function pack(framework: VepfState, c: ParadigmContent): unknown[] {
  const answers = framework.dimensions.map((d) => {
    if (d.type === 'evidence') {
      const records = (c.evidence[d.id] ?? [])
        .map((r) => d.fields.map((f) => (r[f.id] ?? '').trim()))
        .filter((r) => r.some(Boolean));
      return records.length ? records : 0;
    }
    const v = c.values[d.id];
    if (!hasValue(v)) return null;
    return isRange(v) ? [v.min, v.max] : v;
  });
  return [c.name.trim(), c.color, c.summary.trim(), c.source.trim(), answers];
}

function unpack(framework: VepfState, body: unknown): ParadigmContent {
  if (!Array.isArray(body) || !Array.isArray(body[4])) throw new Error('This link is damaged.');
  const text = (v: unknown, max: number): string =>
    typeof v === 'string' ? v.trim().slice(0, max) : '';
  const [name, color, summary, source] = body as unknown[];
  const answers = body[4] as unknown[];
  const values: Record<string, DimensionValue> = {};
  const evidence: Record<string, EvidenceRecord[]> = {};
  framework.dimensions.forEach((d, i) => {
    const v = answers[i];
    if (d.type === 'evidence') {
      if (!Array.isArray(v)) return;
      evidence[d.id] = v
        .filter((r): r is unknown[] => Array.isArray(r))
        .map((r) => Object.fromEntries(d.fields.map((f, j) => [f.id, text(r[j], LIMITS.field)])));
    } else if (d.type === 'continuum' && Array.isArray(v)) {
      values[d.id] = { min: Number(v[0]), max: Number(v[1]) };
    } else if (hasValue(v)) {
      values[d.id] = v;
    }
  });
  const content: ParadigmContent = {
    name: text(name, LIMITS.name) || 'Unnamed paradigm',
    color: isHex(color) ? color : '#2563EB',
    summary: text(summary, LIMITS.summary),
    source: text(source, LIMITS.source),
    values,
    evidence,
  };
  return contentOf(frameworkWith(framework, 'p', content), 'p');
}

/** Same text for the same name and answers, whatever the color or description. */
export const fingerprint = (framework: VepfState, c: ParadigmContent): string => {
  const [name, , , , answers] = pack(framework, c);
  return JSON.stringify([frameworkHash(framework), name, answers]);
};

async function run(
  bytes: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream,
): Promise<Uint8Array<ArrayBuffer>> {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw new Error('This link holds too much data.');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

export async function encodeShare(framework: VepfState, c: ParadigmContent): Promise<string> {
  const json = JSON.stringify([FORMAT, frameworkHash(framework), ...pack(framework, c)]);
  const bytes = await run(new TextEncoder().encode(json), new CompressionStream('deflate'));
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Reads a link. `loadFramework` supplies the version the link was made with, or null. */
export async function decodeShare(
  code: string,
  loadFramework: (hash: string) => Promise<VepfState | null>,
): Promise<{ framework: VepfState; content: ParadigmContent }> {
  let data: unknown;
  try {
    const binary = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    // The compressed format has a checksum, so a cut-off or altered link fails here.
    data = JSON.parse(
      new TextDecoder().decode(await run(bytes, new DecompressionStream('deflate'))),
    );
  } catch {
    throw new Error('This link is incomplete or damaged. Ask for it to be sent again.');
  }
  if (!Array.isArray(data) || data[0] !== FORMAT || typeof data[1] !== 'string') {
    throw new Error('This link was made by a different version of the site.');
  }
  const framework = await loadFramework(data[1]);
  if (!framework) {
    throw new Error('This link uses a framework version that this site doesn’t have.');
  }
  return { framework, content: unpack(framework, data.slice(2)) };
}
