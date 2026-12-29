import { useCallback, useEffect, useState } from 'react';
import { Download, GitBranch, Plus } from 'lucide-react';
import { BuildYourOwnView } from './components/BuildYourOwnView.tsx';
import { ComparisonStudio } from './components/ComparisonStudio.tsx';
import { ConfirmDialog } from './components/ConfirmDialog.tsx';
import { CreateParadigmModal } from './components/CreateParadigmModal.tsx';
import { DimensionInspector } from './components/DimensionInspector.tsx';
import { DimensionsView } from './components/DimensionsView.tsx';
import { EvidenceSection } from './components/EvidenceSection.tsx';
import { GitHubModal } from './components/GitHubModal.tsx';
import { JsonView } from './components/JsonView.tsx';
import { OverviewAtlas } from './components/OverviewAtlas.tsx';
import { PaperFigure } from './components/PaperFigure.tsx';
import { ParadigmProfileView } from './components/ParadigmProfileView.tsx';
import { ParadigmsView } from './components/ParadigmsView.tsx';
import {
  PALETTE,
  STORAGE_KEY,
  defaultState,
  deepClone,
  hasValue,
  isHex,
  makeDimension,
  uid,
  validateV4,
  type ComparisonLayout,
  type Dimension,
  type DimensionType,
  type DimensionValue,
  type Group,
  type Paradigm,
  type PlacementMode,
  type SectionKey,
  type VepfState,
  type ViewKey,
} from './lib/vepf.ts';
import {
  buildComparisonSvgString,
  buildOverviewSvgString,
  buildProfileSvgString,
  exportGraphic,
} from './lib/svgExport.ts';

interface PendingConfirm {
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}

function loadInitialState(): { state: VepfState; message: string } {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const validated = validateV4(JSON.parse(saved));
      return {
        state: validated,
        message: 'Saved configuration restored from this browser.',
      };
    }
  } catch {
    // Fall back to default state
  }
  return {
    state: defaultState(),
    message: '',
  };
}

function clearDimensionData(next: VepfState, dimensionId: string) {
  for (const p of next.paradigms) {
    if (next.values[p.id]) delete next.values[p.id][dimensionId];
    if (next.evidence[p.id]) delete next.evidence[p.id][dimensionId];
  }
}

export default function App() {
  const [initial] = useState(loadInitialState);
  const [state, setState] = useState<VepfState>(initial.state);
  const [statusMessage, setStatusMessage] = useState(initial.message);
  const [activeView, setActiveView] = useState<ViewKey>('overview');
  const [overviewMode, setOverviewMode] = useState<'atlas' | 'paper'>('paper');
  const [lastGraphic, setLastGraphic] = useState<'overview' | 'compare'>('overview');
  const [selectedDimId, setSelectedDimId] = useState<string | null>('d_purpose');
  const [highlightDimId, setHighlightDimId] = useState<string | null>(null);
  const [expandedEvidence, setExpandedEvidence] = useState<Set<string>>(() => new Set());
  const [comparisonLayout, setComparisonLayout] = useState<ComparisonLayout>('framework');
  const [placementMode, setPlacementMode] = useState<PlacementMode>('dot');
  const [profileParadigmId, setProfileParadigmId] = useState<string | null>(
    initial.state.paradigms[0]?.id ?? null,
  );
  const [activeParadigmId, setActiveParadigmId] = useState<string | null>(
    initial.state.paradigms[0]?.id ?? null,
  );
  const [lockedParadigmIds, setLockedParadigmIds] = useState<Set<string>>(() => new Set());
  const [createOpen, setCreateOpen] = useState(false);
  const [createCopyFromId, setCreateCopyFromId] = useState<string | null>(null);
  const [adminMode, setAdminMode] = useState<boolean>(() => {
    try {
      return new URLSearchParams(window.location.search).get('admin') === '1';
    } catch {
      return false;
    }
  });
  const [githubOpen, setGithubOpen] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);

  const persistState = useCallback((updater: (prev: VepfState) => VepfState, notice?: string) => {
    setState((prev) => {
      const next = updater(prev);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        setStatusMessage(notice ?? 'Changes saved in this browser.');
      } catch {
        setStatusMessage('Export JSON to preserve changes.');
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (activeView === 'overview' || activeView === 'compare') {
      setLastGraphic(activeView);
    }
  }, [activeView]);

  useEffect(() => {
    if (!state.paradigms.some((p) => p.id === profileParadigmId)) {
      setProfileParadigmId(state.paradigms[0]?.id ?? null);
    }
    if (!state.paradigms.some((p) => p.id === activeParadigmId)) {
      setActiveParadigmId(state.paradigms[0]?.id ?? null);
    }
    setLockedParadigmIds((prev) => {
      const validIds = new Set(state.paradigms.map((p) => p.id));
      let changed = false;
      const next = new Set<string>();
      prev.forEach((id) => {
        if (validIds.has(id)) next.add(id);
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [state.paradigms, profileParadigmId, activeParadigmId]);

  const openCompareWithReference = (referenceId: string | null) => {
    const refParadigm = referenceId
      ? state.paradigms.find((p) => p.id === referenceId) ?? null
      : null;
    if (refParadigm) {
      const nextLocked = new Set(lockedParadigmIds);
      nextLocked.add(refParadigm.id);
      setLockedParadigmIds(nextLocked);
      const firstUnlocked = state.paradigms.find((p) => !nextLocked.has(p.id));
      if (firstUnlocked) setActiveParadigmId(firstUnlocked.id);
      setStatusMessage(`${refParadigm.name} locked as reference in Compare.`);
    }
    setActiveView('compare');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleLockParadigm = (paradigmId: string) => {
    const pName = state.paradigms.find((p) => p.id === paradigmId)?.name ?? 'Paradigm';
    const nextLocked = new Set(lockedParadigmIds);
    if (nextLocked.has(paradigmId)) {
      nextLocked.delete(paradigmId);
      setLockedParadigmIds(nextLocked);
      setActiveParadigmId(paradigmId);
      setStatusMessage(`Unlocked ${pName}.`);
    } else {
      nextLocked.add(paradigmId);
      setLockedParadigmIds(nextLocked);
      const firstUnlocked = state.paradigms.find((p) => !nextLocked.has(p.id));
      if (firstUnlocked && activeParadigmId === paradigmId) {
        setActiveParadigmId(firstUnlocked.id);
      }
      setStatusMessage(`${pName} locked as reference.`);
    }
  };

  const openCreateParadigm = (copyFromId: string | null = null) => {
    setCreateCopyFromId(copyFromId ?? (activeView === 'profile' ? profileParadigmId : activeParadigmId));
    setCreateOpen(true);
  };

  const handleCreateParadigm = ({
    name,
    color,
    copyFromId,
  }: {
    name: string;
    color: string;
    copyFromId: string | null;
  }) => {
    const newId = uid('p');
    const existingIds = new Set(state.paradigms.map((p) => p.id));
    persistState((prev) => {
      const copiedValues =
        copyFromId && prev.values[copyFromId] ? deepClone(prev.values[copyFromId]) : {};
      const copiedEvidence =
        copyFromId && prev.evidence[copyFromId] ? deepClone(prev.evidence[copyFromId]) : {};
      return {
        ...prev,
        paradigms: [...prev.paradigms, { id: newId, name, color }],
        values: { ...prev.values, [newId]: copiedValues },
        evidence: { ...prev.evidence, [newId]: copiedEvidence },
      };
    }, `Created "${name}" — existing paradigms are locked as reference.`);
    setLockedParadigmIds(existingIds);
    setActiveParadigmId(newId);
    setCreateOpen(false);
    setActiveView('compare');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigate = (view: ViewKey) => {
    if (view === 'compare' && activeView === 'profile' && profileParadigmId) {
      openCompareWithReference(profileParadigmId);
      return;
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectDim = (dimId: string) => {
    setSelectedDimId(dimId);
  };

  const handleEditSelectedDim = (dimId: string) => {
    setHighlightDimId(dimId);
    setActiveView('dimensions');
    window.setTimeout(() => {
      document.getElementById(`edit-${dimId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 80);
    window.setTimeout(() => setHighlightDimId(null), 2600);
  };

  const handleSetValue = (
    paradigmId: string,
    dimensionId: string,
    value: DimensionValue | null,
  ) => {
    persistState((prev) => {
      const nextValues = { ...prev.values };
      const pMap = { ...(nextValues[paradigmId] ?? {}) };
      if (hasValue(value)) pMap[dimensionId] = value;
      else delete pMap[dimensionId];
      nextValues[paradigmId] = pMap;
      return { ...prev, values: nextValues };
    });
  };

  const handleExportGraphic = (format: 'svg' | 'png') => {
    const svgString =
      lastGraphic === 'overview'
        ? buildOverviewSvgString(state)
        : buildComparisonSvgString(state, comparisonLayout);
    const fileName = lastGraphic === 'overview' ? 'vepf-framework-overview' : 'vepf-comparison';
    exportGraphic(svgString, fileName, format, setStatusMessage);
    setStatusMessage(`Exported ${fileName}.${format}`);
  };

  const handleExportProfile = (
    paradigm: Paradigm,
    format: 'svg' | 'png',
    includeUnclassified: boolean,
  ) => {
    const slug =
      paradigm.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'paradigm';
    const fileName = `vepf-profile-${slug}`;
    const svgString = buildProfileSvgString(state, paradigm, includeUnclassified);
    exportGraphic(svgString, fileName, format, setStatusMessage);
    setStatusMessage(`Exported ${fileName}.${format}`);
  };

  const handleToggleEvidence = (dimId: string, open: boolean) => {
    setExpandedEvidence((prev) => {
      const next = new Set(prev);
      if (open) next.add(dimId);
      else next.delete(dimId);
      return next;
    });
  };

  const handleAddEvidenceRecord = (paradigmId: string, dim: Dimension) => {
    setExpandedEvidence((prev) => new Set(prev).add(dim.id));
    persistState((prev) => {
      const nextEvidence = deepClone(prev.evidence);
      nextEvidence[paradigmId] ??= {};
      const list = nextEvidence[paradigmId][dim.id] ?? [];
      list.push(Object.fromEntries(dim.fields.map((f) => [f.id, ''])));
      nextEvidence[paradigmId][dim.id] = list;
      return { ...prev, evidence: nextEvidence };
    }, `Added record to ${dim.label}.`);
  };

  const handleDeleteEvidenceRecord = (paradigmId: string, dimId: string, index: number) => {
    setPendingConfirm({
      title: 'Remove evidence record?',
      message: 'This evidence entry will be permanently removed from the paradigm.',
      confirmLabel: 'Remove record',
      destructive: true,
      onConfirm: () => {
        setPendingConfirm(null);
        persistState((prev) => {
          const nextEvidence = deepClone(prev.evidence);
          const list = nextEvidence[paradigmId]?.[dimId] ?? [];
          if (nextEvidence[paradigmId]) {
            nextEvidence[paradigmId][dimId] = list.filter((_, i) => i !== index);
          }
          return { ...prev, evidence: nextEvidence };
        }, 'Evidence record removed.');
      },
    });
  };

  const handleUpdateEvidenceField = (
    paradigmId: string,
    dimId: string,
    index: number,
    fieldId: string,
    value: string,
  ) => {
    persistState((prev) => {
      const nextEvidence = deepClone(prev.evidence);
      const record = nextEvidence[paradigmId]?.[dimId]?.[index];
      if (record) record[fieldId] = value;
      return { ...prev, evidence: nextEvidence };
    });
  };

  const handleImportState = (next: VepfState, sourceLabel?: string) => {
    setPendingConfirm({
      title: sourceLabel
        ? `Load configuration from ${sourceLabel}?`
        : 'Replace current configuration?',
      message:
        'Importing will replace your current groups, dimensions, paradigms, placements, and evidence records.',
      confirmLabel: 'Replace configuration',
      onConfirm: () => {
        setPendingConfirm(null);
        persistState(
          () => next,
          sourceLabel
            ? `Loaded configuration from ${sourceLabel}.`
            : 'Configuration imported.',
        );
        setSelectedDimId('d_purpose');
        setExpandedEvidence(new Set());
        setActiveView('overview');
      },
    });
  };

  const handleRequestReset = () => {
    setPendingConfirm({
      title: 'Reset to default examples?',
      message:
        'All current edits in this browser will be discarded and replaced with the starter framework.',
      confirmLabel: 'Reset framework',
      destructive: true,
      onConfirm: () => {
        setPendingConfirm(null);
        persistState(() => defaultState(), 'Reset to default VEPF examples.');
        setSelectedDimId('d_purpose');
        setExpandedEvidence(new Set());
        setActiveView('overview');
      },
    });
  };

  const selectedDimension = state.dimensions.find((d) => d.id === selectedDimId) ?? null;
  const selectedGroup = selectedDimension
    ? state.groups.find((g) => g.id === selectedDimension.groupId) ?? null
    : null;

  const profileParadigm =
    state.paradigms.find((p) => p.id === profileParadigmId) ?? state.paradigms[0] ?? null;
  const activeParadigm =
    state.paradigms.find((p) => p.id === activeParadigmId) ?? state.paradigms[0] ?? null;
  const profileTabLabel = profileParadigm?.name || 'Profile';

  const isSettingsView =
    activeView === 'paradigms' || activeView === 'dimensions' || activeView === 'json';

  const navItems: Array<{ key: ViewKey; label: string; isActive: boolean; truncate?: boolean }> = [
    { key: 'overview', label: 'Overview', isActive: activeView === 'overview' },
    {
      key: 'profile',
      label: profileTabLabel,
      isActive: activeView === 'profile',
      truncate: true,
    },
    { key: 'compare', label: 'Compare', isActive: activeView === 'compare' },
    { key: 'paradigms', label: 'Settings', isActive: isSettingsView },
    { key: 'build', label: 'Build Your Own', isActive: activeView === 'build' },
  ];

  const settingsTabs: Array<[ViewKey, string]> = adminMode
    ? [
        ['paradigms', 'Paradigms'],
        ['dimensions', 'Dimensions'],
        ['json', 'Import / export'],
      ]
    : [
        ['paradigms', 'Paradigms'],
        ['json', 'Import / export'],
      ];

  const exportButtons = (
    <>
      <button
        type="button"
        onClick={() => handleExportGraphic('svg')}
        className="inline-flex items-center gap-1.5 rounded-lg border border-rule-strong bg-surface px-3 py-2 text-xs font-semibold text-ink whitespace-nowrap transition-colors hover:border-ink/40 hover:bg-band"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        SVG
      </button>
      <button
        type="button"
        onClick={() => handleExportGraphic('png')}
        className="inline-flex items-center gap-1.5 rounded-lg border border-rule-strong bg-surface px-3 py-2 text-xs font-semibold text-ink whitespace-nowrap transition-colors hover:border-ink/40 hover:bg-band"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        PNG
      </button>
    </>
  );

  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* 3-Zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-30 border-b border-rule bg-surface/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1520px] items-center justify-between gap-8 px-6 lg:px-10">
          <button
            type="button"
            onClick={() => navigate('overview')}
            className="shrink-0 whitespace-nowrap font-serif text-xl font-semibold tracking-tight text-ink"
          >
            Paradigm Atlas
          </button>

          <nav aria-label="Editor views" className="hidden items-center gap-6 lg:gap-7 md:flex">
            {navItems.map(({ key, label, isActive, truncate }) => (
              <button
                key={key}
                type="button"
                onClick={() => navigate(key)}
                title={truncate ? label : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-5 text-[13.5px] whitespace-nowrap shrink-0 transition-colors ${
                  truncate ? 'max-w-[170px] truncate' : ''
                } ${
                  isActive ? 'font-semibold text-accent' : 'font-medium text-muted hover:text-ink'
                }`}
              >
                {label}
                {isActive && (
                  <span
                    className="absolute inset-x-0 bottom-0 h-[2px] rounded-t bg-accent"
                    aria-hidden="true"
                  />
                )}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => setGithubOpen(true)}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#1e293b]"
          >
            <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
            Publish on GitHub
          </button>
        </div>

        <nav
          aria-label="Mobile views"
          className="flex items-center gap-1 overflow-x-auto border-t border-rule px-4 py-1.5 md:hidden"
        >
          {navItems.map(({ key, label, isActive, truncate }) => (
            <button
              key={key}
              type="button"
              onClick={() => navigate(key)}
              title={truncate ? label : undefined}
              className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                truncate ? 'max-w-[150px] truncate' : ''
              } ${isActive ? 'bg-band-accent text-accent' : 'text-muted'}`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-[1520px] px-6 pb-24 pt-8 lg:px-10">
        {/* View Header — minimal on Overview, focused everywhere */}
        {activeView === 'overview' ? (
          <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
            <div
              className="inline-flex rounded-lg border border-rule bg-surface p-1 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              role="group"
              aria-label="Overview style"
            >
              <button
                type="button"
                onClick={() => setOverviewMode('paper')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  overviewMode === 'paper'
                    ? 'bg-ink text-white shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Paper figure
              </button>
              <button
                type="button"
                onClick={() => setOverviewMode('atlas')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  overviewMode === 'atlas'
                    ? 'bg-ink text-white shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Interactive atlas
              </button>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {exportButtons}
              <button
                type="button"
                onClick={() => navigate('compare')}
                className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-accent-hover"
              >
                Open comparison
              </button>
            </div>
          </div>
        ) : activeView === 'profile' || activeView === 'build' ? null : (
          <div className="no-print mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-3">
              <h1
                className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-[34px]"
                style={{ textWrap: 'balance' }}
              >
                {activeView === 'compare' && 'Compare paradigms'}
                {activeView === 'dimensions' && 'Edit dimensions'}
                {activeView === 'paradigms' && 'Edit paradigms'}
                {activeView === 'json' && 'Import & export'}
              </h1>

              {isSettingsView && (
                <div
                  className="inline-flex w-fit rounded-lg border border-rule bg-surface p-1 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                  role="tablist"
                  aria-label="Settings sections"
                >
                  {settingsTabs.map(([tabKey, tabLabel]) => {
                    const active = activeView === tabKey;
                    return (
                      <button
                        key={tabKey}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => navigate(tabKey)}
                        className={`rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${
                          active
                            ? 'bg-ink text-white shadow-sm'
                            : 'text-muted hover:text-ink'
                        }`}
                      >
                        {tabLabel}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {activeView === 'compare' && exportButtons}

              {activeView === 'dimensions' && (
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
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-accent-hover"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add group
                </button>
              )}

              {activeView === 'paradigms' && (
                <button
                  type="button"
                  onClick={() =>
                    persistState((prev) => {
                      const p: Paradigm = {
                        id: uid('p'),
                        name: 'New paradigm',
                        color: PALETTE[prev.paradigms.length % PALETTE.length],
                      };
                      return {
                        ...prev,
                        paradigms: [...prev.paradigms, p],
                        values: { ...prev.values, [p.id]: {} },
                      };
                    }, 'Added new paradigm.')
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-accent-hover"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add paradigm
                </button>
              )}
            </div>
          </div>
        )}

        {/* OVERVIEW — Toggle between Paper figure and Interactive atlas */}
        {activeView === 'overview' && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
            {overviewMode === 'paper' ? (
              <PaperFigure
                state={state}
                selectedDim={selectedDimId}
                onSelectDim={handleSelectDim}
              />
            ) : (
              <OverviewAtlas
                state={state}
                selectedDim={selectedDimId}
                onSelectDim={handleSelectDim}
                onOpenCompare={() => navigate('compare')}
              />
            )}
            <div className="no-print xl:sticky xl:top-[72px]">
              <DimensionInspector
                state={state}
                dimension={selectedDimension}
                group={selectedGroup}
                canEditDimension={adminMode}
                onEditDimension={handleEditSelectedDim}
                onSelectParadigm={(id) => {
                  setProfileParadigmId(id);
                  navigate('profile');
                }}
              />
            </div>
          </div>
        )}

        {/* PROFILE — Single-Paradigm Read-Only Display Sheet */}
        {activeView === 'profile' && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
            <ParadigmProfileView
              state={state}
              paradigmId={profileParadigmId}
              onSelectParadigm={setProfileParadigmId}
              onSelectDim={handleSelectDim}
              onExportProfile={handleExportProfile}
              onOpenCompare={openCompareWithReference}
              onCreateParadigm={(sourceId) => openCreateParadigm(sourceId)}
            />
            <div className="no-print xl:sticky xl:top-[72px]">
              <DimensionInspector
                state={state}
                dimension={selectedDimension}
                group={selectedGroup}
                canEditDimension={adminMode}
                onEditDimension={handleEditSelectedDim}
                onSelectParadigm={setProfileParadigmId}
              />
            </div>
          </div>
        )}

        {/* COMPARE — Interactive Studio + Sticky Inspector */}
        {activeView === 'compare' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
              <ComparisonStudio
                state={state}
                layout={comparisonLayout}
                placementMode={placementMode}
                activeParadigmId={activeParadigmId}
                lockedIds={lockedParadigmIds}
                selectedDim={selectedDimId}
                onLayoutChange={setComparisonLayout}
                onPlacementModeChange={setPlacementMode}
                onActiveParadigmChange={setActiveParadigmId}
                onToggleLock={toggleLockParadigm}
                onCreateParadigm={() => openCreateParadigm(null)}
                onViewProfile={(id) => {
                  setProfileParadigmId(id);
                  navigate('profile');
                }}
                onSelectDim={handleSelectDim}
                onSetValue={handleSetValue}
                onStatus={setStatusMessage}
              />
              <div className="no-print xl:sticky xl:top-[72px]">
                <DimensionInspector
                  state={state}
                  dimension={selectedDimension}
                  group={selectedGroup}
                  canEditDimension={adminMode}
                  onEditDimension={handleEditSelectedDim}
                  onSelectParadigm={setActiveParadigmId}
                />
              </div>
            </div>

            <div className="no-print">
              <EvidenceSection
                state={state}
                expanded={expandedEvidence}
                onToggleExpanded={handleToggleEvidence}
                onAddRecord={handleAddEvidenceRecord}
                onDeleteRecord={handleDeleteEvidenceRecord}
                onUpdateField={handleUpdateEvidenceField}
              />
            </div>
          </div>
        )}

        {/* DIMENSIONS */}
        {activeView === 'dimensions' && adminMode && (
          <DimensionsView
            state={state}
            highlightDimId={highlightDimId}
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
                    if (selectedDimId && removedIds.has(selectedDimId)) setSelectedDimId(null);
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
                    if (selectedDimId === dim.id) setSelectedDimId(null);
                    return next;
                  }, `Removed "${dim.label}".`);
                },
              });
            }}
            onStatus={setStatusMessage}
          />
        )}

        {/* PARADIGMS */}
        {activeView === 'paradigms' && (
          <ParadigmsView
            state={state}
            onAddParadigm={() =>
              persistState((prev) => {
                const p: Paradigm = {
                  id: uid('p'),
                  name: 'New paradigm',
                  color: PALETTE[prev.paradigms.length % PALETTE.length],
                };
                return {
                  ...prev,
                  paradigms: [...prev.paradigms, p],
                  values: { ...prev.values, [p.id]: {} },
                };
              }, 'Added new paradigm.')
            }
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
            onViewProfile={(paradigmId) => {
              setProfileParadigmId(paradigmId);
              navigate('profile');
            }}
          />
        )}

        {/* IMPORT / EXPORT */}
        {activeView === 'json' && (
          <JsonView
            state={state}
            onImportState={(next) => handleImportState(next)}
            onRequestReset={handleRequestReset}
            onOpenGitHub={() => setGithubOpen(true)}
            onStatus={setStatusMessage}
          />
        )}

        {/* BUILD YOUR OWN */}
        {activeView === 'build' && (
          <BuildYourOwnView
            activeParadigm={activeParadigm}
            onCreateParadigm={() => openCreateParadigm(null)}
            onOpenCompare={() => navigate('compare')}
            onOpenGitHub={() => setGithubOpen(true)}
            onOpenExport={() => navigate('json')}
          />
        )}

        <footer className="no-print mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-rule pt-6 text-xs text-muted">
          <div className="flex flex-wrap items-center gap-3">
            <span>{state.title}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {state.paradigms.length} paradigms · {state.dimensions.length} dimensions
            </span>
          </div>
          <div className="flex items-center gap-5">
            <span aria-live="polite">{statusMessage}</span>
            <button
              type="button"
              onClick={() => navigate('json')}
              className="font-medium text-ink transition-colors hover:text-accent hover:underline"
            >
              Import / export
            </button>
            <button
              type="button"
              onClick={() => setGithubOpen(true)}
              className="font-medium text-ink transition-colors hover:text-accent hover:underline"
            >
              GitHub Pages
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !adminMode;
                setAdminMode(next);
                if (!next && activeView === 'dimensions') setActiveView('paradigms');
                setStatusMessage(
                  next
                    ? 'Framework editor enabled — you can now edit dimensions.'
                    : 'Returned to public framework view.',
                );
              }}
              className={`transition-colors hover:underline ${
                adminMode ? 'font-semibold text-accent' : 'text-muted hover:text-ink'
              }`}
            >
              {adminMode ? 'Exit framework editor' : 'Framework editor'}
            </button>
          </div>
        </footer>
      </main>

      <GitHubModal
        open={githubOpen}
        state={state}
        onClose={() => setGithubOpen(false)}
        onImportState={(next, sourceLabel) => handleImportState(next, sourceLabel)}
        onStatus={setStatusMessage}
      />

      <CreateParadigmModal
        open={createOpen}
        paradigms={state.paradigms}
        defaultCopyFromId={createCopyFromId}
        onCreate={handleCreateParadigm}
        onClose={() => setCreateOpen(false)}
      />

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
