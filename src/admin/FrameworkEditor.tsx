import { useCallback, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { primaryButton, titleClass } from '../components/ui.tsx';
import { clearDraft, loadDraft, publishedState, saveDraft } from '../lib/published.ts';
import {
  deepClone,
  isHex,
  makeDimension,
  uid,
  type Dimension,
  type DimensionType,
  type Group,
  type Paradigm,
  type SectionKey,
  type VepfState,
} from '../lib/vepf.ts';
import { DimensionsView } from './DimensionsView.tsx';
import { JsonView } from './JsonView.tsx';
import { ParadigmsView } from './ParadigmsView.tsx';
import { PublishSteps } from './PublishSteps.tsx';

interface PendingConfirm {
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}

type Tab = 'dimensions' | 'paradigms' | 'file' | 'publish';

const TABS: Array<[Tab, string]> = [
  ['dimensions', 'Dimensions'],
  ['paradigms', 'Library'],
  ['file', 'Import / export'],
  ['publish', 'Publish'],
];

function clearDimensionData(next: VepfState, dimensionId: string) {
  for (const p of next.paradigms) {
    if (next.values[p.id]) delete next.values[p.id][dimensionId];
    if (next.evidence[p.id]) delete next.evidence[p.id][dimensionId];
  }
}

/** For the site owner, at ?admin=1. Edits stay in this browser until the file is uploaded. */
export default function FrameworkEditor() {
  const [draft] = useState(loadDraft);
  const [state, setState] = useState<VepfState>(() => draft ?? publishedState());
  const [hasDraft, setHasDraft] = useState(draft !== null);
  const [statusMessage, setStatusMessage] = useState('');
  const [tab, setTab] = useState<Tab>('dimensions');
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);

  const persistState = useCallback((updater: (prev: VepfState) => VepfState, notice?: string) => {
    setState((prev) => {
      const next = updater(prev);
      try {
        saveDraft(next);
        setStatusMessage(notice ?? 'Changes saved in this browser.');
      } catch {
        setStatusMessage('This browser isn’t saving your edits. Download the file to keep them.');
      }
      return next;
    });
    setHasDraft(true);
  }, []);

  const requestDiscard = () =>
    setPendingConfirm({
      title: 'Discard your edits?',
      message: 'All edits saved in this browser will be deleted and the published version shown.',
      confirmLabel: 'Discard edits',
      destructive: true,
      onConfirm: () => {
        setPendingConfirm(null);
        clearDraft();
        setState(publishedState());
        setHasDraft(false);
        setStatusMessage('Showing the published version.');
      },
    });

  return (
    <div className="min-h-screen bg-paper text-ink">
      <main className="mx-auto max-w-[1120px] px-5 pb-20 pt-9 sm:px-8">
        <a href={window.location.pathname} className="text-sm font-medium text-accent hover:underline">
          Back to the site
        </a>
        <h1 className={`${titleClass} mt-3`}>Framework editor</h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
          <p>
            {hasDraft
              ? 'You have edits that aren’t published yet. They are saved only in this browser.'
              : 'You are looking at the published version.'}
          </p>
          {hasDraft && (
            <button
              type="button"
              onClick={requestDiscard}
              className="font-medium text-danger hover:underline"
            >
              Discard edits
            </button>
          )}
        </div>

        <div className="my-6 flex flex-wrap items-center gap-2" role="tablist" aria-label="Editor">
          {TABS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                tab === key ? 'bg-ink text-white' : 'text-muted hover:bg-band hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
          <span role="status" className="ml-auto text-xs text-muted">
            {statusMessage}
          </span>
        </div>

        {tab === 'dimensions' && (
          <>
            <DimensionsView
              state={state}
              highlightDimId={null}
              onUpdateMeta={(key, value) => persistState((prev) => ({ ...prev, [key]: value }))}
              onAddGroup={() =>
                persistState(
                  (prev) => ({
                    ...prev,
                    groups: [...prev.groups, { id: uid('g'), name: 'New group', section: 'core' }],
                  }),
                  'Added new group.',
                )
              }
              onUpdateGroupName={(groupId, name) =>
                persistState((prev) => ({
                  ...prev,
                  groups: prev.groups.map((g) =>
                    g.id === groupId ? { ...g, name: name || 'Unnamed group' } : g,
                  ),
                }))
              }
              onChangeGroupSection={(group: Group, nextSection: SectionKey) => {
                const affectsRepresentation =
                  group.section === 'secondary' || nextSection === 'secondary';
                const hasDims = state.dimensions.some((d) => d.groupId === group.id);
                const applyChange = () =>
                  persistState((prev) => {
                    const next = deepClone(prev);
                    const target = next.groups.find((g) => g.id === group.id);
                    if (!target) return prev;
                    target.section = nextSection;
                    if (affectsRepresentation) {
                      for (const d of next.dimensions.filter((x) => x.groupId === group.id)) {
                        clearDimensionData(next, d.id);
                        if (nextSection === 'secondary') {
                          d.type = 'evidence';
                          d.anchors = [];
                          d.anchorNotes = [];
                          d.fields = [{ id: 'notes', label: 'Notes / evidence' }];
                        } else {
                          d.type = 'continuum';
                          d.anchors = ['Low', 'High'];
                          d.anchorNotes = [];
                          d.fields = [];
                        }
                      }
                    }
                    return next;
                  }, `Moved "${group.name}" to ${nextSection}.`);

                if (affectsRepresentation && hasDims) {
                  setPendingConfirm({
                    title: 'Change group section?',
                    message:
                      'Moving between core and secondary properties changes the data representation and clears existing classifications or evidence for dimensions in this group.',
                    confirmLabel: 'Move group',
                    destructive: true,
                    onConfirm: () => {
                      setPendingConfirm(null);
                      applyChange();
                    },
                  });
                } else {
                  applyChange();
                }
              }}
              onDeleteGroup={(group: Group) => {
                setPendingConfirm({
                  title: `Delete "${group.name}"?`,
                  message:
                    'All dimensions, classifications, and evidence records in this group will be permanently cleared.',
                  confirmLabel: 'Delete group',
                  destructive: true,
                  onConfirm: () => {
                    setPendingConfirm(null);
                    persistState((prev) => {
                      const next = deepClone(prev);
                      const removedIds = new Set(
                        next.dimensions.filter((d) => d.groupId === group.id).map((d) => d.id),
                      );
                      removedIds.forEach((id) => clearDimensionData(next, id));
                      next.dimensions = next.dimensions.filter((d) => d.groupId !== group.id);
                      next.groups = next.groups.filter((g) => g.id !== group.id);
                      return next;
                    }, `Deleted group "${group.name}".`);
                  },
                });
              }}
              onAddDimension={(group: Group) =>
                persistState((prev) => ({
                  ...prev,
                  dimensions: [
                    ...prev.dimensions,
                    group.section === 'secondary'
                      ? makeDimension(
                          uid('d'),
                          group.id,
                          'New property',
                          'evidence',
                          [],
                          '',
                          [],
                          [{ id: 'notes', label: 'Notes / evidence' }],
                        )
                      : makeDimension(
                          uid('d'),
                          group.id,
                          'New dimension',
                          'continuum',
                          ['Low', 'High'],
                          '',
                        ),
                  ],
                }), `Added dimension to ${group.name}.`)
              }
              onUpdateDimensionField={(dimId, patch) =>
                persistState((prev) => ({
                  ...prev,
                  dimensions: prev.dimensions.map((d) =>
                    d.id === dimId
                      ? {
                          ...d,
                          ...patch,
                          label: patch.label !== undefined ? patch.label || 'Unnamed dimension' : d.label,
                        }
                      : d,
                  ),
                }))
              }
              onChangeDimensionType={(dim: Dimension, nextType: DimensionType) => {
                setPendingConfirm({
                  title: 'Change classification type?',
                  message: `Switching "${dim.label}" to a different scale type clears its existing placements across all paradigms.`,
                  confirmLabel: 'Change type',
                  destructive: true,
                  onConfirm: () => {
                    setPendingConfirm(null);
                    persistState((prev) => {
                      const next = deepClone(prev);
                      const target = next.dimensions.find((x) => x.id === dim.id);
                      if (!target) return prev;
                      clearDimensionData(next, dim.id);
                      target.type = nextType;
                      if (nextType === 'continuum') {
                        target.anchors = [
                          target.anchors[0] || 'Low',
                          target.anchors[target.anchors.length - 1] || 'High',
                        ];
                      } else if (target.anchors.length < 2) {
                        target.anchors = ['Category 1', 'Category 2'];
                      }
                      target.anchorNotes = [];
                      return next;
                    }, `Updated classification type for ${dim.label}.`);
                  },
                });
              }}
              onChangeDimensionAnchors={(dim: Dimension, nextAnchors: string[]) => {
                setPendingConfirm({
                  title: 'Update anchors / categories?',
                  message: `Changing the anchors for "${dim.label}" clears existing placements on this dimension so values remain valid.`,
                  confirmLabel: 'Update anchors',
                  destructive: true,
                  onConfirm: () => {
                    setPendingConfirm(null);
                    persistState((prev) => {
                      const next = deepClone(prev);
                      const target = next.dimensions.find((x) => x.id === dim.id);
                      if (!target) return prev;
                      clearDimensionData(next, dim.id);
                      target.anchors = nextAnchors;
                      target.anchorNotes = [];
                      return next;
                    }, `Updated anchors for ${dim.label}.`);
                  },
                });
              }}
              onChangeDimensionEvidenceFields={(dim: Dimension, labels: string[]) =>
                persistState((prev) => {
                  const next = deepClone(prev);
                  const target = next.dimensions.find((x) => x.id === dim.id);
                  if (!target) return prev;
                  target.fields = labels.map(
                    (label) =>
                      target.fields.find((f) => f.label === label) ?? { id: uid('field'), label },
                  );
                  return next;
                }, `Updated evidence fields for ${dim.label}.`)
              }
              onDeleteDimension={(dim: Dimension) => {
                setPendingConfirm({
                  title: `Remove "${dim.label}"?`,
                  message:
                    'Existing classifications or evidence records for this dimension will be removed across all paradigms.',
                  confirmLabel: 'Remove dimension',
                  destructive: true,
                  onConfirm: () => {
                    setPendingConfirm(null);
                    persistState((prev) => {
                      const next = deepClone(prev);
                      clearDimensionData(next, dim.id);
                      next.dimensions = next.dimensions.filter((d) => d.id !== dim.id);
                      return next;
                    }, `Removed "${dim.label}".`);
                  },
                });
              }}
              onStatus={setStatusMessage}
            />
            <button
              type="button"
              onClick={() =>
                persistState(
                  (prev) => ({
                    ...prev,
                    groups: [...prev.groups, { id: uid('g'), name: 'New group', section: 'core' }],
                  }),
                  'Added new group.',
                )
              }
              className={`${primaryButton} mt-5`}
            >
              Add group
            </button>
          </>
        )}

        {tab === 'paradigms' && (
          <ParadigmsView
            state={state}
            onUpdateParadigm={(paradigmId, patch) =>
              persistState((prev) => ({
                ...prev,
                paradigms: prev.paradigms.map((p) => {
                  if (p.id !== paradigmId) return p;
                  return {
                    ...p,
                    name: patch.name !== undefined ? patch.name || 'Unnamed paradigm' : p.name,
                    color: patch.color !== undefined && isHex(patch.color) ? patch.color : p.color,
                  };
                }),
              }))
            }
            onDeleteParadigm={(p: Paradigm) => {
              setPendingConfirm({
                title: `Remove "${p.name}"?`,
                message:
                  'This removes the paradigm along with all of its placements and evidence records.',
                confirmLabel: 'Remove paradigm',
                destructive: true,
                onConfirm: () => {
                  setPendingConfirm(null);
                  persistState((prev) => {
                    const nextValues = { ...prev.values };
                    const nextEvidence = { ...prev.evidence };
                    delete nextValues[p.id];
                    delete nextEvidence[p.id];
                    return {
                      ...prev,
                      paradigms: prev.paradigms.filter((x) => x.id !== p.id),
                      values: nextValues,
                      evidence: nextEvidence,
                    };
                  }, `Removed "${p.name}".`);
                },
              });
            }}
          />
        )}

        {tab === 'file' && (
          <JsonView
            state={state}
            onImportState={(next) =>
              setPendingConfirm({
                title: 'Replace everything with this file?',
                message: 'Its dimensions and paradigms replace the ones you see here.',
                confirmLabel: 'Replace',
                onConfirm: () => {
                  setPendingConfirm(null);
                  persistState(() => next, 'File imported.');
                },
              })
            }
            onStatus={setStatusMessage}
          />
        )}

        {tab === 'publish' && <PublishSteps state={state} onStatus={setStatusMessage} />}
      </main>

      <ConfirmDialog
        open={pendingConfirm !== null}
        title={pendingConfirm?.title ?? ''}
        message={pendingConfirm?.message ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel}
        destructive={pendingConfirm?.destructive}
        onConfirm={() => pendingConfirm?.onConfirm()}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}
