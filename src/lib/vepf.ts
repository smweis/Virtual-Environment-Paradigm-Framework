export type SectionKey = 'purpose' | 'core' | 'secondary';
export type DimensionType = 'continuum' | 'ordinal' | 'category' | 'multi' | 'evidence';
export type ViewKey = 'overview' | 'profile' | 'compare' | 'dimensions' | 'paradigms' | 'json' | 'build';
export type PlacementMode = 'dot' | 'range' | 'remove';
export type ComparisonLayout = 'framework' | 'detailed';

export interface RangeValue {
  min: number;
  max: number;
}

export type DimensionValue = number | number[] | RangeValue;

export interface EvidenceField {
  id: string;
  label: string;
}

export interface Group {
  id: string;
  name: string;
  section: SectionKey;
}

export interface Dimension {
  id: string;
  groupId: string;
  label: string;
  type: DimensionType;
  anchors: string[];
  definition: string;
  anchorNotes: string[];
  fields: EvidenceField[];
}

export interface Paradigm {
  id: string;
  name: string;
  color: string;
}

export type EvidenceRecord = Record<string, string>;

export interface VepfState {
  schemaVersion: 4;
  classificationRevision: 'discrete-v1';
  title: string;
  comparisonTitle: string;
  subtitle: string;
  note: string;
  groups: Group[];
  dimensions: Dimension[];
  paradigms: Paradigm[];
  values: Record<string, Record<string, DimensionValue>>;
  evidence: Record<string, Record<string, EvidenceRecord[]>>;
  migrationNote: string;
  legacySnapshot?: unknown;
  priorContinuousPlacements?: Record<string, Record<string, DimensionValue>>;
}

export const STORAGE_KEY = 'vepf-v4-state';

export const SECTIONS: Record<SectionKey, string> = {
  purpose: 'Purpose',
  core: 'Core properties',
  secondary: 'Secondary properties',
};

export const TYPE_NAMES: Record<DimensionType, string> = {
  continuum: 'Continuum · 1–7',
  ordinal: 'Ordered categories',
  category: 'Single category',
  multi: 'Multiple categories',
  evidence: 'Structured evidence',
};

export const PALETTE = [
  '#D95B2B',
  '#2563EB',
  '#0D9488',
  '#7C3AED',
  '#DB2777',
  '#CA8A04',
  '#0891B2',
  '#4F46E5',
];

export const RECLASSIFIED_IDS = new Set(['d_perspective', 'd_refframe']);

export const hasValue = (v: unknown): v is DimensionValue => {
  if (v === undefined || v === null || v === '') return false;
  if (Array.isArray(v)) return v.length > 0;
  return true;
};

export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

export const isRange = (v: unknown): v is RangeValue =>
  Boolean(
    v &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      Number.isInteger((v as RangeValue).min) &&
      Number.isInteger((v as RangeValue).max),
  );

export const normRange = (v: RangeValue): RangeValue => ({
  min: clamp(Math.min(v.min, v.max), 1, 7),
  max: clamp(Math.max(v.min, v.max), 1, 7),
});

export const isHex = (s: unknown): s is string =>
  typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);

export const safeId = (s: unknown): s is string =>
  typeof s === 'string' && /^[a-zA-Z0-9_-]+$/.test(s);

export const uid = (prefix: string): string =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

export const deepClone = <T,>(obj: T): T => JSON.parse(JSON.stringify(obj)) as T;

export const categorySet = (v: DimensionValue | undefined | null): number[] => {
  if (Array.isArray(v)) return [...new Set(v)].filter((n) => Number.isInteger(n));
  if (typeof v === 'number' && Number.isInteger(v)) return [v];
  return [];
};

export const frac = (d: Dimension, v: number): number => {
  if (d.type === 'continuum') return (v - 1) / 6;
  if (d.type === 'ordinal') return d.anchors.length <= 1 ? 0.5 : v / (d.anchors.length - 1);
  return (v + 0.5) / Math.max(1, d.anchors.length);
};

export const nearest = (d: Dimension, f: number): number => {
  if (d.type === 'continuum') return clamp(Math.round(f * 6) + 1, 1, 7);
  if (d.type === 'ordinal') return clamp(Math.round(f * (d.anchors.length - 1)), 0, d.anchors.length - 1);
  return clamp(Math.floor(f * d.anchors.length), 0, d.anchors.length - 1);
};

export const valueText = (d: Dimension, v: DimensionValue): string => {
  if (d.type === 'continuum') {
    if (isRange(v)) return `${v.min}–${v.max} / 7`;
    return `${v} / 7`;
  }
  if (typeof v === 'number') return d.anchors[v] ?? String(v);
  if (Array.isArray(v)) return v.map((i) => d.anchors[i] ?? String(i)).join(', ');
  return '';
};

export const rangeStr = (v: DimensionValue | undefined | null): string => {
  if (!hasValue(v)) return '';
  if (isRange(v)) return v.min === v.max ? String(v.min) : `${v.min}-${v.max}`;
  if (typeof v === 'number') return String(v);
  return '';
};

export const parseRange = (s: string): number | RangeValue | null | undefined => {
  const trimmed = s.trim();
  if (!trimmed) return null;
  const m = trimmed.match(/^([1-7])\s*(?:[-–—:]\s*([1-7]))?$/);
  if (!m) return undefined;
  const a = Number(m[1]);
  if (!m[2]) return a;
  const r = normRange({ min: a, max: Number(m[2]) });
  return r.min === r.max ? r.min : r;
};

export function wrapText(s: string, max: number): string[] {
  const parts = String(s ?? '')
    .replace(/\//g, '/\u200b')
    .split(/\s+|\u200b/)
    .filter(Boolean);
  const out: string[] = [];
  let cur = '';
  for (const p of parts) {
    const sep = cur && cur.endsWith('/') ? '' : ' ';
    const next = cur ? cur + sep + p : p;
    if (next.length > max && cur) {
      out.push(cur);
      cur = p;
    } else {
      cur = next;
    }
  }
  if (cur) out.push(cur);
  return out.length ? out : [''];
}

export function escXml(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) => {
    switch (c) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      case "'": return '&#39;';
      default: return c;
    }
  });
}

function fld(id: string, label: string): EvidenceField {
  return { id, label };
}

export function makeDimension(
  id: string,
  groupId: string,
  label: string,
  type: DimensionType,
  anchors: string[],
  definition: string,
  anchorNotes: string[] = [],
  fields: EvidenceField[] = [],
): Dimension {
  return { id, groupId, label, type, anchors, definition, anchorNotes, fields };
}

export function defaultState(): VepfState {
  const groups: Group[] = [
    { id: 'g_purpose', name: 'Purpose', section: 'purpose' },
    { id: 'g_env', name: 'Properties of the Environment', section: 'core' },
    { id: 'g_learn', name: 'Properties of the Learning Procedure', section: 'core' },
    { id: 'g_task', name: 'Properties of the Task(s)', section: 'core' },
    { id: 'g_interaction', name: 'Properties of the Interaction', section: 'core' },
    { id: 'g_secondary', name: 'Secondary properties', section: 'secondary' },
  ];

  const dimensions: Dimension[] = [
    makeDimension(
      'd_purpose',
      'g_purpose',
      'Purpose',
      'continuum',
      ['Procedural measurement', 'Functional measurement'],
      'The balance between isolating a specific process, strategy, or representation (procedural measurement) and evaluating successful navigation regardless of the means used (functional measurement). The intended scientific inference determines the appropriate configuration of other properties.',
      [
        'Strictly isolates a specific cognitive process, strategy, or spatial representation.',
        'Evaluates overall navigational success regardless of the strategy or means used.',
      ],
    ),
    makeDimension(
      'd_scale',
      'g_env',
      'Scale',
      'ordinal',
      ['Vista', 'Environmental', 'Geographical'],
      'The navigationally relevant extent of the space, including whether knowledge of the space can be acquired from one viewpoint or requires moving between locations.',
      [
        'The space can be apprehended from a single viewpoint.',
        'Learning the space requires moving between distinct locations.',
        'The space exceeds what an individual can readily traverse through ordinary locomotion.',
      ],
    ),
    makeDimension(
      'd_complex',
      'g_env',
      'Environmental Complexity',
      'ordinal',
      ['Very low', 'Low', 'Moderate', 'High', 'Very high'],
      'The extent to which the spatial organization can be readily understood or mapped onto an existing schema, versus requiring experience to learn its structure. These qualitative anchors are provisional.',
    ),
    makeDimension(
      'd_cue',
      'g_env',
      'Cue Richness',
      'ordinal',
      ['Minimal', 'Low', 'Moderate', 'High', 'Very high'],
      'The range of navigational strategies and spatial representations afforded by the available cues, rather than their abundance or diversity alone.',
      [
        'Few or no distinctive environmental cues provide reliable spatial information.',
        'Cues provide limited spatial information and support a narrow range of navigational strategies or representations.',
        'Multiple sources of spatial information enable alternative strategies or representations.',
        'Complementary spatial information across locations and scales supports a range of strategies and representations.',
        'Extensive, complementary, and redundant spatial information supports multiple strategies and representations across much of the environment.',
      ],
    ),
    makeDimension(
      'd_fam',
      'g_env',
      'Familiarity',
      'continuum',
      ['Novel', 'Familiar'],
      'The extent to which participants already know the environment, recognize it as an existing place, or can use familiar spatial schemas or elements.',
    ),
    makeDimension(
      'd_learnstruct',
      'g_learn',
      'Learning Structure',
      'continuum',
      ['Constrained', 'Open-ended'],
      'The extent to which exposure during learning follows predetermined paths, locations, or sequences versus allowing relatively open exploration.',
    ),
    makeDimension(
      'd_scaffold',
      'g_learn',
      'Scaffolding',
      'continuum',
      ['Minimal', 'Extensive'],
      'The extent to which learning is supported through staged exposure, graduated difficulty, instructions, practice, or other supports.',
    ),
    makeDimension(
      'd_guidance',
      'g_learn',
      'Guided/Unguided',
      'continuum',
      ['Unguided', 'Guided'],
      'The extent to which explicit guidance directs participants through the environment, independently of how constrained or open the learning structure is.',
    ),
    makeDimension(
      'd_tools',
      'g_learn',
      'Tools Available/Unavailable',
      'continuum',
      ['None', 'Many'],
      'The availability of additional aids to acquire environmental knowledge, such as maps, compasses, directions, beacons, or alternative views.',
    ),
    makeDimension(
      'd_perspective',
      'g_task',
      'Perspective',
      'multi',
      ['Navigator-level', 'Bird’s-eye'],
      'The viewpoint from which spatial knowledge must be accessed or expressed, including ground-level and survey perspectives and transformations between them.',
    ),
    makeDimension(
      'd_refframe',
      'g_task',
      'Reference Frame',
      'multi',
      ['Egocentric', 'Allocentric'],
      'The coordinate system in which spatial information must be represented or reported, relative to the navigator or to the environment.',
    ),
    makeDimension(
      'd_knowledge',
      'g_task',
      'Landmark/Route/Survey Knowledge',
      'multi',
      ['Landmark', 'Route', 'Survey'],
      'The type or types of spatial knowledge primarily assessed by the task. Multiple types may be probed within a single VEP.',
    ),
    makeDimension(
      'd_dynamic',
      'g_task',
      'Static/Dynamic',
      'continuum',
      ['Static', 'Dynamic'],
      'The extent to which the task involves stationary judgments versus active movement or changing spatial information.',
    ),
    makeDimension(
      'd_realism',
      'g_interaction',
      'Realism',
      'continuum',
      ['Low', 'High'],
      'The extent to which the virtual environment is rendered or behaves like a plausible real environment. Greater realism is not necessarily preferable for a given research purpose.',
    ),
    makeDimension(
      'd_immersion',
      'g_interaction',
      'Immersion',
      'continuum',
      ['Low', 'High'],
      'The extent to which the display and interaction system surround the participant and support sensory engagement with the virtual environment.',
    ),
    makeDimension(
      'd_motor',
      'g_interaction',
      'Motor Interface',
      'multi',
      [
        'Passive viewing',
        'Keyboard / mouse',
        'Joystick / gamepad',
        'Hand-held VR controller',
        'Specialized simulator',
        'Body / head movement',
        'Physical locomotion',
        'Gaze / BCI',
        'Other',
      ],
      'The physical device or action through which participants generate or control simulated movement. Passive exposure may require no control. Multiple interfaces can be present.',
    ),
    makeDimension(
      'd_locomotion_mode',
      'g_interaction',
      'Mode of Locomotion',
      'multi',
      [
        'Walking / running',
        'Cycling',
        'Driving / riding',
        'Flying',
        'Swimming',
        'Teleportation',
        'Other',
        'No locomotion',
      ],
      'How movement is instantiated in the virtual environment, independently of the physical actions or devices that control it. Modes may differ in dynamics and constraints.',
    ),
    makeDimension(
      'd_selfmotion',
      'g_interaction',
      'Self-Motion Cues',
      'multi',
      ['Visual', 'Vestibular', 'Proprioceptive', 'Auditory', 'Haptic'],
      'Sensory information available to estimate changes in position or orientation. Availability and correspondence may be manipulated even with the same motor interface and mode of locomotion.',
    ),
    makeDimension(
      'd_deploy',
      'g_secondary',
      'Ease of Deployment',
      'evidence',
      [],
      'Practical considerations affecting deployment, such as access, hardware, installation, training, administration time, maintenance, and population-specific constraints.',
      [],
      [
        fld('availability', 'Availability / access'),
        fld('requirements', 'Hardware / software requirements'),
        fld('setup', 'Setup / technical support'),
        fld('burden', 'Administration time / burden'),
        fld('constraints', 'Other practical constraints'),
        fld('source', 'Source / notes'),
      ],
    ),
    makeDimension(
      'd_psych',
      'g_secondary',
      'Psychometric Properties',
      'evidence',
      [],
      'Measurement quality of specific outcome measures in particular populations and contexts, including reliability, normative data, sensitivity, and validity evidence. Evidence is reported rather than reduced to a single score.',
      [],
      [
        fld('outcome', 'Outcome measure'),
        fld('population', 'Population / sample / protocol'),
        fld('reliability', 'Reliability (e.g., test–retest, internal consistency)'),
        fld('validity', 'Validity evidence / intended inference'),
        fld('sensitivity', 'Sensitivity / floor and ceiling effects'),
        fld('norms', 'Normative data'),
        fld('source', 'Citation / DOI / source'),
        fld('notes', 'Additional qualifications'),
      ],
    ),
  ];

  const paradigms: Paradigm[] = [
    { id: 'p_silcton', name: 'Virtual Silcton', color: PALETTE[0] },
    { id: 'p_space', name: 'SPACE', color: PALETTE[1] },
    { id: 'p_shq', name: 'Sea Hero Quest', color: PALETTE[2] },
  ];

  const values: Record<string, Record<string, DimensionValue>> = {
    p_silcton: {
      d_purpose: { min: 2, max: 5 },
      d_fam: 2,
      d_learnstruct: { min: 2, max: 7 },
      d_scaffold: 5,
      d_guidance: { min: 1, max: 7 },
      d_tools: 3,
      d_perspective: [0, 1],
      d_knowledge: [1, 2],
      d_dynamic: { min: 1, max: 4 },
      d_immersion: { min: 1, max: 7 },
    },
    p_space: {
      d_purpose: 3,
      d_fam: 1,
      d_learnstruct: 2,
      d_scaffold: 6,
      d_guidance: 6,
      d_tools: 4,
      d_perspective: [0, 1],
      d_refframe: [0, 1],
      d_knowledge: [0, 1, 2],
      d_dynamic: { min: 2, max: 5 },
      d_immersion: 1,
    },
    p_shq: {
      d_purpose: 6,
      d_fam: 1,
      d_learnstruct: 4,
      d_scaffold: 4,
      d_guidance: 3,
      d_tools: 4,
      d_knowledge: [1, 2],
      d_dynamic: 6,
      d_immersion: 1,
    },
  };

  return {
    schemaVersion: 4,
    classificationRevision: 'discrete-v1',
    title: 'Virtual Environment Paradigm Framework',
    comparisonTitle: 'Comparative paradigm profiles',
    subtitle:
      'Illustrative placements are schematic rather than quantitative. Empty tracks indicate dimensions not yet classified.',
    note: '',
    groups,
    dimensions,
    paradigms,
    values,
    evidence: {},
    migrationNote:
      'Illustrative example placements only. Purpose (Procedural–Functional) is modeled as a continuous 1–7 axis; Perspective and Reference Frame use discrete categories.',
  };
}

function asString(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

function validIds(arr: Array<{ id?: unknown }>, label: string): Set<string> {
  const ids = new Set<string>();
  for (const x of arr) {
    if (!x || !safeId(x.id) || ['__proto__', 'constructor', 'prototype'].includes(x.id) || ids.has(x.id)) {
      throw new Error(`Invalid or duplicate ${label} ID.`);
    }
    ids.add(x.id);
  }
  return ids;
}

function normalizeValue(d: Dimension, v: unknown): DimensionValue | null {
  if (!hasValue(v)) return null;
  if (d.type === 'continuum') {
    if (isRange(v) && v.min >= 1 && v.min <= 7 && v.max >= 1 && v.max <= 7) {
      return normRange(v);
    }
    return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 7 ? v : null;
  }
  if (d.type === 'multi') {
    const arr = categorySet(v as DimensionValue)
      .filter((i) => Number.isInteger(i) && i >= 0 && i < d.anchors.length)
      .sort((a, b) => a - b);
    return arr.length ? arr : null;
  }
  if (d.type === 'ordinal' || d.type === 'category') {
    return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < d.anchors.length ? v : null;
  }
  return null;
}

function convertOldContinuum(v: unknown): number[] | null {
  if (v === 1) return [0];
  if (v === 7) return [1];
  if (isRange(v)) {
    const r = normRange(v);
    if (r.min === 1 && r.max === 7) return [0, 1];
    if (r.min === r.max && r.min === 1) return [0];
    if (r.min === r.max && r.min === 7) return [1];
  }
  return null;
}

function migrateDiscrete(raw: Record<string, unknown>): Record<string, unknown> {
  if (!raw || raw.classificationRevision === 'discrete-v1' || !Array.isArray(raw.dimensions)) {
    return raw;
  }
  const dims = raw.dimensions as Array<Record<string, unknown>>;
  const revised = dims.filter(
    (d) =>
      typeof d.id === 'string' &&
      RECLASSIFIED_IDS.has(d.id) &&
      d.type === 'continuum' &&
      Array.isArray(d.anchors) &&
      d.anchors.length === 2,
  );
  if (!revised.length) return { ...raw, classificationRevision: 'discrete-v1' };

  const next = deepClone(raw) as Record<string, unknown>;
  next.classificationRevision = 'discrete-v1';
  const priorContinuous = (next.priorContinuousPlacements ?? {}) as Record<string, Record<string, DimensionValue>>;
  const nextDims = next.dimensions as Array<Record<string, unknown>>;
  const nextParadigms = (next.paradigms ?? []) as Array<{ id: string }>;
  const nextValues = (next.values ?? {}) as Record<string, Record<string, unknown>>;

  let changed = 0;
  let unclassified = 0;
  for (const d of nextDims.filter((x) => revised.some((r) => r.id === x.id))) {
    d.type = 'multi';
    const dId = d.id as string;
    if (dId === 'd_purpose') {
      d.definition =
        'Whether the paradigm isolates a specific process, strategy, or representation (procedural measurement), evaluates successful navigation regardless of the means used (functional measurement), or serves both purposes.';
    }
    for (const p of nextParadigms) {
      const prior = nextValues?.[p.id]?.[dId];
      if (!hasValue(prior)) continue;
      priorContinuous[p.id] ??= {};
      priorContinuous[p.id][dId] = deepClone(prior);
      const converted = convertOldContinuum(prior);
      if (converted) {
        nextValues[p.id][dId] = converted;
        changed++;
      } else {
        delete nextValues[p.id][dId];
        unclassified++;
      }
    }
  }
  next.priorContinuousPlacements = priorContinuous;
  next.migrationNote = [
    asString(next.migrationNote),
    `Categorical revision: ${changed} prior endpoint/full-range placements mapped to categories; ${unclassified} intermediate placements left blank for review. Original values are retained in priorContinuousPlacements in the JSON export.`,
  ]
    .filter(Boolean)
    .join(' ');
  return next;
}

function restoreContinuousPurpose(raw: Record<string, unknown>): Record<string, unknown> {
  if (!raw || !Array.isArray(raw.dimensions)) return raw;
  const dims = raw.dimensions as Array<Record<string, unknown>>;
  const purposeDim = dims.find((d) => d && d.id === 'd_purpose');
  if (!purposeDim || purposeDim.type !== 'multi') return raw;

  const next = deepClone(raw) as Record<string, unknown>;
  const nextDims = next.dimensions as Array<Record<string, unknown>>;
  const target = nextDims.find((d) => d && d.id === 'd_purpose');
  if (!target) return raw;

  const anchors = Array.isArray(target.anchors) ? target.anchors.map(String) : [];
  if (anchors.length !== 2) return raw;

  target.type = 'continuum';
  target.definition =
    'The balance between isolating a specific process, strategy, or representation (procedural measurement) and evaluating successful navigation regardless of the means used (functional measurement). The intended scientific inference determines the appropriate configuration of other properties.';
  target.anchorNotes = [
    'Strictly isolates a specific cognitive process, strategy, or spatial representation.',
    'Evaluates overall navigational success regardless of the strategy or means used.',
  ];

  const priorMap = (next.priorContinuousPlacements ?? {}) as Record<string, Record<string, unknown>>;
  const valuesMap = (next.values ?? {}) as Record<string, Record<string, unknown>>;
  const paradigms = (next.paradigms ?? []) as Array<{ id?: string }>;

  for (const p of paradigms) {
    if (!p?.id) continue;
    const restored = priorMap?.[p.id]?.['d_purpose'];
    if (restored !== undefined) {
      valuesMap[p.id] ??= {};
      valuesMap[p.id]['d_purpose'] = deepClone(restored);
      continue;
    }
    const existing = valuesMap?.[p.id]?.['d_purpose'];
    if (Array.isArray(existing)) {
      const sorted = [...new Set(existing)].filter((n) => typeof n === 'number').sort((a, b) => a - b);
      if (sorted.length === 1 && sorted[0] === 0) valuesMap[p.id]['d_purpose'] = 1;
      else if (sorted.length === 1 && sorted[0] === 1) valuesMap[p.id]['d_purpose'] = 7;
      else if (sorted.length >= 2) valuesMap[p.id]['d_purpose'] = { min: 1, max: 7 };
      else delete valuesMap[p.id]['d_purpose'];
    }
  }
  if (typeof next.migrationNote === 'string' && next.migrationNote.includes('Purpose, Perspective and Reference Frame use categories')) {
    next.migrationNote =
      'Illustrative example placements only. Purpose (Procedural–Functional) is modeled as a continuous 1–7 axis; Perspective and Reference Frame use discrete categories.';
  }
  return next;
}

export function validateV4(input: unknown): VepfState {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Configuration must be a JSON object.');
  }
  const raw = restoreContinuousPurpose(migrateDiscrete(input as Record<string, unknown>));
  if (
    raw.schemaVersion !== 4 ||
    !Array.isArray(raw.groups) ||
    !Array.isArray(raw.dimensions) ||
    !Array.isArray(raw.paradigms)
  ) {
    throw new Error('A v4 configuration must include groups, dimensions, and paradigms.');
  }

  const rawGroups = raw.groups as Array<Record<string, unknown>>;
  const rawDims = raw.dimensions as Array<Record<string, unknown>>;
  const rawParadigms = raw.paradigms as Array<Record<string, unknown>>;

  const gIds = validIds(rawGroups, 'group');
  validIds(rawDims, 'dimension');
  validIds(rawParadigms, 'paradigm');

  const groups: Group[] = rawGroups.map((g) => {
    if (typeof g.section !== 'string' || !Object.hasOwn(SECTIONS, g.section)) {
      throw new Error('Unknown group section.');
    }
    return {
      id: g.id as string,
      name: asString(g.name, 'Unnamed group'),
      section: g.section as SectionKey,
    };
  });

  const dimensions: Dimension[] = rawDims.map((d) => {
    if (
      typeof d.groupId !== 'string' ||
      !gIds.has(d.groupId) ||
      typeof d.type !== 'string' ||
      !Object.hasOwn(TYPE_NAMES, d.type)
    ) {
      throw new Error('Unknown dimension group or classification type.');
    }
    const g = groups.find((x) => x.id === d.groupId)!;
    const type = d.type as DimensionType;
    const anchors = Array.isArray(d.anchors) ? d.anchors.map((a) => asString(a)) : [];
    const fieldsRaw = Array.isArray(d.fields) ? (d.fields as Array<Record<string, unknown>>) : [];
    if ((g.section === 'secondary') !== (type === 'evidence')) {
      throw new Error('Secondary properties must use the structured-evidence type.');
    }
    if ((type === 'continuum' && anchors.length !== 2) || (type !== 'continuum' && type !== 'evidence' && anchors.length < 2)) {
      throw new Error(`Invalid anchors for ${asString(d.label, 'dimension')}.`);
    }
    if (type === 'evidence') {
      validIds(fieldsRaw, 'evidence field');
      if (!fieldsRaw.length) throw new Error('Evidence fields are required.');
    }
    return {
      id: d.id as string,
      groupId: d.groupId,
      label: asString(d.label, 'Unnamed dimension'),
      type,
      anchors,
      definition: asString(d.definition),
      anchorNotes: Array.isArray(d.anchorNotes) ? d.anchorNotes.map((a) => asString(a)) : [],
      fields: fieldsRaw.map((f) => ({
        id: f.id as string,
        label: asString(f.label, 'Evidence'),
      })),
    };
  });

  const paradigms: Paradigm[] = rawParadigms.map((p, i) => ({
    id: p.id as string,
    name: asString(p.name, 'Unnamed paradigm'),
    color: isHex(p.color) ? p.color : PALETTE[i % PALETTE.length],
  }));

  const rawValues = (raw.values ?? {}) as Record<string, Record<string, unknown>>;
  const rawEvidence = (raw.evidence ?? {}) as Record<string, Record<string, unknown>>;

  const values: Record<string, Record<string, DimensionValue>> = {};
  const evidence: Record<string, Record<string, EvidenceRecord[]>> = {};

  for (const p of paradigms) {
    values[p.id] = {};
    evidence[p.id] = {};
    for (const d of dimensions) {
      if (d.type === 'evidence') {
        const rs = rawEvidence?.[p.id]?.[d.id];
        if (Array.isArray(rs)) {
          evidence[p.id][d.id] = rs
            .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object' && !Array.isArray(r)))
            .map((r) =>
              Object.fromEntries(
                Object.entries(r).filter((entry): entry is [string, string] => safeId(entry[0]) && typeof entry[1] === 'string'),
              ),
            );
        }
      } else {
        const v = normalizeValue(d, rawValues?.[p.id]?.[d.id]);
        if (hasValue(v)) values[p.id][d.id] = v;
      }
    }
  }

  return {
    schemaVersion: 4,
    classificationRevision: 'discrete-v1',
    title: asString(raw.title, 'Virtual Environment Paradigm Framework (VEPF)'),
    comparisonTitle: asString(raw.comparisonTitle, 'Comparative VEP profiles'),
    subtitle: asString(raw.subtitle),
    note: asString(raw.note),
    groups,
    dimensions,
    paradigms,
    values,
    evidence,
    migrationNote: asString(raw.migrationNote),
    ...(raw.legacySnapshot !== undefined ? { legacySnapshot: raw.legacySnapshot } : {}),
    ...(raw.priorContinuousPlacements !== undefined
      ? { priorContinuousPlacements: raw.priorContinuousPlacements as Record<string, Record<string, DimensionValue>> }
      : {}),
  };
}

export function migrateV3(input: unknown): VepfState {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Unrecognized configuration format.');
  }
  const old = input as Record<string, unknown>;
  if (
    !Array.isArray(old.groups) ||
    !Array.isArray(old.dimensions) ||
    !Array.isArray(old.paradigms) ||
    !old.values ||
    typeof old.values !== 'object'
  ) {
    throw new Error('Unrecognized configuration format.');
  }
  const oldGroupsArr = old.groups as Array<Record<string, unknown>>;
  const oldDimsArr = old.dimensions as Array<Record<string, unknown>>;
  const oldParadigmsArr = old.paradigms as Array<Record<string, unknown>>;
  const oldValues = old.values as Record<string, Record<string, unknown>>;

  validIds(oldGroupsArr, 'group');
  validIds(oldDimsArr, 'dimension');
  validIds(oldParadigmsArr, 'paradigm');

  const s = defaultState();
  s.paradigms = oldParadigmsArr.map((p, i) => ({
    id: p.id as string,
    name: asString(p.name, 'Unnamed paradigm'),
    color: isHex(p.color) ? p.color : PALETTE[i % PALETTE.length],
  }));
  s.values = {};
  s.evidence = {};
  s.legacySnapshot = deepClone(old);

  const legacyChanged = new Set(['d_scale', 'd_complex', 'd_cue', 'd_locomotion', 'd_deploy']);
  const oldGroups = new Map(oldGroupsArr.map((g) => [g.id as string, g]));
  const existingIds = new Set(s.dimensions.map((d) => d.id));

  for (const d of oldDimsArr) {
    const id = d.id as string;
    if (legacyChanged.has(id)) continue;
    if (!existingIds.has(id) && Array.isArray(d.anchors) && d.anchors.length >= 2) {
      let gid = asString(d.groupId, 'g_interaction');
      if (gid === 'g_secondary') gid = 'g_interaction';
      if (!s.groups.some((g) => g.id === gid)) {
        if (!safeId(gid) || !oldGroups.has(gid)) {
          gid = 'g_interaction';
        } else {
          s.groups.push({ id: gid, name: asString(oldGroups.get(gid)?.name, 'Imported group'), section: 'core' });
        }
      }
      s.dimensions.push(
        makeDimension(
          id,
          gid,
          asString(d.label, 'Imported dimension'),
          d.anchors.length === 2 ? 'continuum' : 'multi',
          d.anchors.map(String),
          'Imported from v3; review the definition and classification.',
        ),
      );
    }
  }

  for (const p of s.paradigms) {
    s.values[p.id] = {};
    for (const d of s.dimensions) {
      const prior = oldDimsArr.find((x) => x.id === d.id);
      if (!prior || legacyChanged.has(d.id) || d.type === 'evidence') continue;
      const aa = Array.isArray(prior.anchors) ? prior.anchors : [];
      const oldType = aa.length === 2 ? 'continuum' : 'multi';
      const same =
        JSON.stringify(aa.map((a) => String(a).replace(/’/g, "'"))) ===
        JSON.stringify(d.anchors.map((a) => String(a).replace(/’/g, "'")));
      if (!same) continue;
      if (RECLASSIFIED_IDS.has(d.id) && oldType === 'continuum' && d.type === 'multi') {
        const v = convertOldContinuum(oldValues?.[p.id]?.[d.id]);
        if (v) s.values[p.id][d.id] = v;
        continue;
      }
      if (oldType !== d.type) continue;
      const v = normalizeValue(d, oldValues?.[p.id]?.[d.id]);
      if (hasValue(v)) s.values[p.id][d.id] = v;
    }
  }

  s.note = asString(old.note);
  s.migrationNote =
    'Imported from v3. Compatible placements were carried over; revised dimensions and any conflicting anchors were left blank for review. The original imported configuration is retained as legacySnapshot in the JSON export.';
  return validateV4(s);
}

export function loadImportedConfig(raw: unknown): VepfState {
  if (raw && typeof raw === 'object' && (raw as { schemaVersion?: unknown }).schemaVersion === 4) {
    return validateV4(raw);
  }
  return migrateV3(raw);
}

export function downloadBlob(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 3000);
}
