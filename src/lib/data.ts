// The JSON that visitors can download. Answers are written out in words, so the file makes sense
// without this site: a scale is { min, max }, and categories are a list of their names.
import { frameworkHash, type ParadigmContent } from './share.ts';
import { isReviewed, type Entry } from './entries.ts';
import { PAPER } from './paper.ts';
import { absolute, viewHref } from './route.ts';
import {
  categorySet,
  downloadBlob,
  hasValue,
  isRange,
  type Dimension,
  type VepfState,
} from './vepf.ts';

function answer(d: Dimension, content: ParadigmContent): unknown {
  if (d.type === 'evidence') {
    return (content.evidence[d.id] ?? [])
      .map((record) =>
        Object.fromEntries(
          d.fields.filter((f) => record[f.id]?.trim()).map((f) => [f.label, record[f.id]]),
        ),
      )
      .filter((record) => Object.keys(record).length > 0);
  }
  const v = content.values[d.id];
  if (!hasValue(v)) return null;
  if (d.type === 'continuum') return isRange(v) ? { min: v.min, max: v.max } : { min: v, max: v };
  return categorySet(v).map((i) => d.anchors[i]);
}

function describe(d: Dimension, framework: VepfState): object {
  const base = {
    id: d.id,
    name: d.label,
    group: framework.groups.find((g) => g.id === d.groupId)?.name ?? '',
    type: d.type,
    definition: d.definition,
  };
  if (d.type === 'evidence') return { ...base, fields: d.fields.map((f) => f.label) };
  if (d.type === 'continuum') {
    return { ...base, scale: { min: 1, max: 7, minLabel: d.anchors[0], maxLabel: d.anchors[1] } };
  }
  return { ...base, categories: d.anchors };
}

/** `content` is what the page shows, which can differ from the entry's own for an old link. */
export function downloadData(
  fileName: string,
  framework: VepfState,
  items: { entry: Entry; content: ParadigmContent }[],
): void {
  const data = {
    framework: {
      title: framework.title,
      version: frameworkHash(framework),
      citation: `${PAPER.authors}. ${PAPER.title}. ${PAPER.where}. ${PAPER.url}`,
      dimensions: framework.dimensions.map((d) => describe(d, framework)),
    },
    paradigms: items.map(({ entry, content }) => ({
      name: content.name,
      description: content.summary,
      source: content.source,
      reviewed: isReviewed(entry),
      link: absolute(viewHref(entry.ref)),
      answers: Object.fromEntries(framework.dimensions.map((d) => [d.id, answer(d, content)])),
    })),
  };
  downloadBlob(
    `${fileName}.json`,
    new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: 'application/json' }),
  );
}
