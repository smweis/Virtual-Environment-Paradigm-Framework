import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  SECTIONS,
  TYPE_NAMES,
  type Dimension,
  type DimensionType,
  type Group,
  type SectionKey,
  type VepfState,
} from '../lib/vepf.ts';

interface DimensionsViewProps {
  state: VepfState;
  highlightDimId: string | null;
  onUpdateMeta: (key: 'title' | 'comparisonTitle' | 'subtitle' | 'note', value: string) => void;
  onAddGroup: () => void;
  onUpdateGroupName: (groupId: string, name: string) => void;
  onChangeGroupSection: (group: Group, nextSection: SectionKey) => void;
  onDeleteGroup: (group: Group) => void;
  onAddDimension: (group: Group) => void;
  onUpdateDimensionField: (
    dimId: string,
    patch: Partial<Pick<Dimension, 'label' | 'definition' | 'anchorNotes'>>,
  ) => void;
  onChangeDimensionType: (dim: Dimension, nextType: DimensionType) => void;
  onChangeDimensionAnchors: (dim: Dimension, nextAnchors: string[]) => void;
  onChangeDimensionEvidenceFields: (dim: Dimension, labels: string[]) => void;
  onDeleteDimension: (dim: Dimension) => void;
  onStatus: (msg: string) => void;
}

function AnchorsEditor({
  dim,
  onCommit,
  onStatus,
}: {
  dim: Dimension;
  onCommit: (nextAnchors: string[]) => void;
  onStatus: (msg: string) => void;
}) {
  const joined = dim.anchors.join('\n');
  const [draft, setDraft] = useState(joined);
  const [focused, setFocused] = useState(false);

  const commit = () => {
    setFocused(false);
    const lines = draft
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if ((dim.type === 'continuum' && lines.length !== 2) || (dim.type !== 'continuum' && lines.length < 2)) {
      onStatus(
        dim.type === 'continuum'
          ? 'A continuum requires exactly two anchors.'
          : 'Enter at least two categories.',
      );
      setDraft(joined);
      return;
    }
    if (JSON.stringify(lines) !== JSON.stringify(dim.anchors)) {
      onCommit(lines);
    }
  };

  return (
    <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
      <span>Anchors / categories (one per line)</span>
      <textarea
        value={focused ? draft : joined}
        onFocus={() => {
          setFocused(true);
          setDraft(joined);
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        className="min-h-[82px] w-full resize-y rounded-md border border-rule bg-surface px-3 py-2 text-xs font-normal leading-relaxed text-ink"
      />
    </label>
  );
}

function EvidenceFieldsEditor({
  dim,
  onCommit,
  onStatus,
}: {
  dim: Dimension;
  onCommit: (labels: string[]) => void;
  onStatus: (msg: string) => void;
}) {
  const joined = dim.fields.map((f) => f.label).join('\n');
  const [draft, setDraft] = useState(joined);
  const [focused, setFocused] = useState(false);

  const commit = () => {
    setFocused(false);
    const lines = draft
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!lines.length) {
      onStatus('Enter at least one evidence field.');
      setDraft(joined);
      return;
    }
    if (lines.join('\n') !== joined) {
      onCommit(lines);
    }
  };

  return (
    <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
      <span>Evidence fields (one per line)</span>
      <textarea
        value={focused ? draft : joined}
        onFocus={() => {
          setFocused(true);
          setDraft(joined);
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        className="min-h-[82px] w-full resize-y rounded-md border border-rule bg-surface px-3 py-2 text-xs font-normal leading-relaxed text-ink"
      />
    </label>
  );
}

export function DimensionsView({
  state,
  highlightDimId,
  onUpdateMeta,
  onAddGroup,
  onUpdateGroupName,
  onChangeGroupSection,
  onDeleteGroup,
  onAddDimension,
  onUpdateDimensionField,
  onChangeDimensionType,
  onChangeDimensionAnchors,
  onChangeDimensionEvidenceFields,
  onDeleteDimension,
  onStatus,
}: DimensionsViewProps) {
  return (
    <div className="space-y-5">
      <section className="rounded-lg border border-rule bg-surface p-6">
        <h3 className="mb-4 font-serif text-lg font-semibold text-ink">Plate titles & notes</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
            <span>Framework title</span>
            <input
              type="text"
              value={state.title}
              onChange={(e) => onUpdateMeta('title', e.target.value)}
              className="w-full rounded-md border border-rule bg-surface px-3 py-2 text-sm font-normal text-ink"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
            <span>Comparison title</span>
            <input
              type="text"
              value={state.comparisonTitle}
              onChange={(e) => onUpdateMeta('comparisonTitle', e.target.value)}
              className="w-full rounded-md border border-rule bg-surface px-3 py-2 text-sm font-normal text-ink"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
            <span>Comparison subtitle</span>
            <textarea
              value={state.subtitle}
              onChange={(e) => onUpdateMeta('subtitle', e.target.value)}
              className="min-h-[68px] w-full resize-y rounded-md border border-rule bg-surface px-3 py-2 text-sm font-normal leading-relaxed text-ink"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
            <span>Optional note</span>
            <textarea
              value={state.note}
              onChange={(e) => onUpdateMeta('note', e.target.value)}
              placeholder="Appears beneath the comparison subtitle"
              className="min-h-[68px] w-full resize-y rounded-md border border-rule bg-surface px-3 py-2 text-sm font-normal leading-relaxed text-ink"
            />
          </label>
        </div>
      </section>

      {state.groups.map((g) => {
        const dims = state.dimensions.filter((d) => d.groupId === g.id);
        const allowedTypes: DimensionType[] =
          g.section === 'secondary'
            ? ['evidence']
            : ['continuum', 'ordinal', 'category', 'multi'];

        return (
          <section
            key={g.id}
            className="overflow-hidden rounded-lg border border-rule bg-surface"
          >
            <div className="flex flex-wrap items-center gap-2.5 border-b border-rule bg-band px-5 py-3.5">
              <input
                type="text"
                aria-label="Group name"
                value={g.name}
                onChange={(e) => onUpdateGroupName(g.id, e.target.value)}
                className="min-w-[200px] flex-1 rounded-md border border-rule-strong bg-surface px-3 py-1.5 text-sm font-semibold text-ink"
              />
              <select
                aria-label="Section"
                value={g.section}
                onChange={(e) => onChangeGroupSection(g, e.target.value as SectionKey)}
                className="rounded-md border border-rule-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink"
              >
                {(Object.entries(SECTIONS) as Array<[SectionKey, string]>).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onAddDimension(g)}
                className="inline-flex items-center gap-1 rounded-md border border-rule-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink whitespace-nowrap transition-colors hover:border-accent hover:bg-band-accent"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Dimension
              </button>
              <button
                type="button"
                onClick={() => onDeleteGroup(g)}
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-danger whitespace-nowrap transition-colors hover:bg-danger-soft"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete group
              </button>
            </div>

            {dims.length === 0 ? (
              <p className="p-5 text-sm text-muted">No dimensions in this group yet.</p>
            ) : (
              <div className="divide-y divide-rule">
                {dims.map((d) => (
                  <div
                    key={d.id}
                    id={`edit-${d.id}`}
                    className={`p-5 transition-colors ${
                      highlightDimId === d.id ? 'bg-band-accent/45' : ''
                    }`}
                  >
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_200px_1.35fr]">
                      <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
                        <span>Dimension name</span>
                        <input
                          type="text"
                          value={d.label}
                          onChange={(e) => onUpdateDimensionField(d.id, { label: e.target.value })}
                          className="w-full rounded-md border border-rule bg-surface px-3 py-2 text-sm font-medium text-ink"
                        />
                      </label>
                      <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
                        <span>Classification type</span>
                        <select
                          value={d.type}
                          onChange={(e) =>
                            onChangeDimensionType(d, e.target.value as DimensionType)
                          }
                          className="w-full rounded-md border border-rule bg-surface px-3 py-2 text-sm font-normal text-ink"
                        >
                          {allowedTypes.map((t) => (
                            <option key={t} value={t}>
                              {TYPE_NAMES[t]}
                            </option>
                          ))}
                        </select>
                      </label>
                      {d.type === 'evidence' ? (
                        <EvidenceFieldsEditor
                          dim={d}
                          onCommit={(labels) => onChangeDimensionEvidenceFields(d, labels)}
                          onStatus={onStatus}
                        />
                      ) : (
                        <AnchorsEditor
                          dim={d}
                          onCommit={(nextAnchors) => onChangeDimensionAnchors(d, nextAnchors)}
                          onStatus={onStatus}
                        />
                      )}
                    </div>

                    <div
                      className={`mt-4 grid grid-cols-1 gap-4 ${
                        d.type === 'evidence' ? '' : 'md:grid-cols-2'
                      }`}
                    >
                      <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
                        <span>Definition</span>
                        <textarea
                          value={d.definition}
                          onChange={(e) =>
                            onUpdateDimensionField(d.id, { definition: e.target.value })
                          }
                          className="min-h-[76px] w-full resize-y rounded-md border border-rule bg-surface px-3 py-2 text-xs font-normal leading-relaxed text-ink"
                        />
                      </label>
                      {d.type !== 'evidence' && (
                        <label className="flex flex-col gap-1.5 text-xs font-medium text-muted">
                          <span>Anchor descriptions (same order; one per line)</span>
                          <textarea
                            value={d.anchors.map((_, idx) => d.anchorNotes[idx] ?? '').join('\n')}
                            onChange={(e) =>
                              onUpdateDimensionField(d.id, {
                                anchorNotes: e.target.value.split('\n').slice(0, d.anchors.length),
                              })
                            }
                            className="min-h-[76px] w-full resize-y rounded-md border border-rule bg-surface px-3 py-2 text-xs font-normal leading-relaxed text-ink"
                          />
                        </label>
                      )}
                    </div>

                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        onClick={() => onDeleteDimension(d)}
                        className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-danger transition-colors hover:bg-danger-soft"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove dimension
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })}

      <div className="flex justify-start">
        <button
          type="button"
          onClick={onAddGroup}
          className="inline-flex items-center gap-1.5 rounded-md border border-rule-strong bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-accent hover:bg-band-accent"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add group
        </button>
      </div>
    </div>
  );
}
