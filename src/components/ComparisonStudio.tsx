import React, { useRef, useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Plus, Unlock } from 'lucide-react';
import {
  TYPE_NAMES,
  categorySet,
  clamp,
  frac,
  hasValue,
  isRange,
  nearest,
  normRange,
  valueText,
  type ComparisonLayout,
  type Dimension,
  type DimensionValue,
  type PlacementMode,
  type VepfState,
} from '../lib/vepf.ts';

interface ComparisonStudioProps {
  state: VepfState;
  layout: ComparisonLayout;
  placementMode: PlacementMode;
  activeParadigmId: string | null;
  lockedIds: Set<string>;
  selectedDim: string | null;
  onLayoutChange: (layout: ComparisonLayout) => void;
  onPlacementModeChange: (mode: PlacementMode) => void;
  onActiveParadigmChange: (paradigmId: string) => void;
  onToggleLock: (paradigmId: string) => void;
  onCreateParadigm: () => void;
  onViewProfile: (paradigmId: string) => void;
  onSelectDim: (dimensionId: string) => void;
  onSetValue: (paradigmId: string, dimensionId: string, value: DimensionValue | null) => void;
  onStatus: (msg: string) => void;
}

type DragMode = 'point' | 'multi' | 'min' | 'max' | 'move' | 'new-range';

interface ActiveDrag {
  pointerId: number;
  dim: Dimension;
  paradigmId: string;
  orient: 'x' | 'y';
  mode: DragMode;
  initial: DimensionValue | undefined;
  startVal: number;
  currentVal: DimensionValue;
  category: number | null;
  moved: boolean;
  trackRect: DOMRect;
}

function computeNextValue(
  mode: DragMode,
  initial: DimensionValue | undefined,
  startVal: number,
  nowVal: number,
): DimensionValue {
  if (mode === 'new-range') return normRange({ min: startVal, max: nowVal });
  if (mode === 'min' && isRange(initial)) {
    return { min: Math.min(nowVal, initial.max), max: initial.max };
  }
  if (mode === 'max' && isRange(initial)) {
    return { min: initial.min, max: Math.max(nowVal, initial.min) };
  }
  if (mode === 'move' && isRange(initial)) {
    const delta = clamp(nowVal - startVal, 1 - initial.min, 7 - initial.max);
    return { min: initial.min + delta, max: initial.max + delta };
  }
  return nowVal;
}

function valueFromClient(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  orient: 'x' | 'y',
  dim: Dimension,
): number {
  const f =
    orient === 'y'
      ? clamp((clientY - rect.top) / Math.max(1, rect.height), 0, 1)
      : clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
  return nearest(dim, f);
}

export function ComparisonStudio({
  state,
  layout,
  placementMode,
  activeParadigmId,
  lockedIds,
  selectedDim,
  onLayoutChange,
  onPlacementModeChange,
  onActiveParadigmChange,
  onToggleLock,
  onCreateParadigm,
  onViewProfile,
  onSelectDim,
  onSetValue,
  onStatus,
}: ComparisonStudioProps) {
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set());
  const [drag, setDrag] = useState<ActiveDrag | null>(null);
  const dragRef = useRef<ActiveDrag | null>(null);

  const visibleParadigms = state.paradigms.filter((p) => !hiddenIds.has(p.id));
  const unlockedVisible = visibleParadigms.filter((p) => !lockedIds.has(p.id));
  const activeP =
    unlockedVisible.find((p) => p.id === activeParadigmId) ??
    unlockedVisible[0] ??
    visibleParadigms.find((p) => p.id === activeParadigmId) ??
    state.paradigms.find((p) => p.id === activeParadigmId) ??
    state.paradigms[0] ??
    null;
  const activeIsLocked = activeP ? lockedIds.has(activeP.id) : false;

  const toggleHidden = (id: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const beginDrag = (
    e: React.PointerEvent,
    trackEl: HTMLElement,
    dim: Dimension,
    paradigmId: string,
    orient: 'x' | 'y',
    requestedMode: DragMode,
    isPlaceNew: boolean,
    category: number | null = null,
  ) => {
    if (e.button !== 0 || dragRef.current) return;
    if (lockedIds.has(paradigmId)) {
      e.preventDefault();
      e.stopPropagation();
      const pName = state.paradigms.find((p) => p.id === paradigmId)?.name ?? 'This paradigm';
      onStatus(`${pName} is locked as a reference. Unlock it to edit.`);
      return;
    }
    const rect = trackEl.getBoundingClientRect();
    const initial = state.values[paradigmId]?.[dim.id];
    const startVal = valueFromClient(e.clientX, e.clientY, rect, orient, dim);

    if (placementMode === 'remove') {
      if (isPlaceNew || !hasValue(initial)) return;
      e.preventDefault();
      e.stopPropagation();
      if (dim.type === 'multi' && category !== null) {
        const next = categorySet(initial).filter((i) => i !== category);
        onSetValue(paradigmId, dim.id, next.length ? next : null);
      } else {
        onSetValue(paradigmId, dim.id, null);
      }
      const pName = state.paradigms.find((p) => p.id === paradigmId)?.name ?? '';
      onStatus(`Removed ${dim.label} · ${pName}`);
      return;
    }

    if (isPlaceNew && dim.type === 'multi') {
      e.preventDefault();
      const arr = categorySet(initial);
      const next = arr.includes(startVal)
        ? arr.filter((i) => i !== startVal)
        : [...arr, startVal].sort((a, b) => a - b);
      onSetValue(paradigmId, dim.id, next.length ? next : null);
      onStatus(`${dim.label} · ${dim.anchors[startVal] ?? ''}`);
      return;
    }

    if (isPlaceNew && hasValue(initial)) return;

    e.preventDefault();
    e.stopPropagation();

    let mode = requestedMode;
    let origin = startVal;
    if (
      dim.type === 'continuum' &&
      (mode === 'point' || isPlaceNew) &&
      (placementMode === 'range' || e.shiftKey)
    ) {
      mode = 'new-range';
      if (!isPlaceNew && typeof initial === 'number') origin = initial;
    }

    const currentVal = computeNextValue(mode, initial, origin, startVal);
    const session: ActiveDrag = {
      pointerId: e.pointerId,
      dim,
      paradigmId,
      orient,
      mode,
      initial,
      startVal: origin,
      currentVal,
      category,
      moved: false,
      trackRect: rect,
    };
    dragRef.current = session;
    setDrag(session);
    onStatus(mode === 'multi' ? dim.anchors[Number(currentVal)] ?? '' : valueText(dim, currentVal));

    const onMove = (ev: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || ev.pointerId !== cur.pointerId) return;
      const nowVal = valueFromClient(ev.clientX, ev.clientY, cur.trackRect, cur.orient, cur.dim);
      const nextVal = computeNextValue(cur.mode, cur.initial, cur.startVal, nowVal);
      const updated: ActiveDrag = {
        ...cur,
        currentVal: nextVal,
        moved: cur.moved || nowVal !== cur.startVal,
      };
      dragRef.current = updated;
      setDrag(updated);
      onStatus(
        cur.mode === 'multi'
          ? cur.dim.anchors[nowVal] ?? ''
          : valueText(cur.dim, nextVal),
      );
    };

    const onUp = (ev: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || ev.pointerId !== cur.pointerId) return;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      dragRef.current = null;
      setDrag(null);

      const nowVal = valueFromClient(ev.clientX, ev.clientY, cur.trackRect, cur.orient, cur.dim);
      let next: DimensionValue | null = computeNextValue(cur.mode, cur.initial, cur.startVal, nowVal);
      if (cur.mode === 'multi') {
        const arr = categorySet(cur.initial).filter((i) => i !== cur.category);
        const merged =
          cur.moved || nowVal !== cur.startVal
            ? [...new Set([...arr, nowVal])].sort((a, b) => a - b)
            : arr;
        next = merged.length ? merged : null;
      } else if (isRange(next) && next.min === next.max) {
        next = next.min;
      }
      onSetValue(cur.paradigmId, cur.dim.id, next);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const displayValueFor = (pId: string, dId: string): DimensionValue | undefined => {
    if (drag && drag.paradigmId === pId && drag.dim.id === dId) {
      return drag.currentVal;
    }
    return state.values[pId]?.[dId];
  };

  const renderHorizontalTrack = (dim: Dimension, compact = false) => {
    const trackH = Math.max(compact ? 42 : 52, visibleParadigms.length * 22 + 12);
    const activeCanPlace =
      placementMode !== 'remove' &&
      activeP &&
      !hiddenIds.has(activeP.id) &&
      !lockedIds.has(activeP.id) &&
      (dim.type === 'multi' || !hasValue(state.values[activeP.id]?.[dim.id]));

    return (
      <div className="min-w-0 flex-1">
        <div
          className={`relative select-none rounded-lg ${
            activeCanPlace ? 'cursor-crosshair hover:bg-band-accent/35' : ''
          }`}
          style={{ height: `${trackH}px` }}
          onPointerDown={(e) => {
            if (!activeCanPlace || !activeP) return;
            beginDrag(e, e.currentTarget, dim, activeP.id, 'x', 'point', true);
          }}
        >
          {/* Guide rails */}
          {dim.type === 'continuum' ? (
            <>
              <div className="pointer-events-none absolute inset-x-2 top-1/2 h-[1.5px] -translate-y-1/2 bg-rule-strong" />
              {[1, 2, 3, 4, 5, 6, 7].map((tick) => (
                <span
                  key={tick}
                  className="pointer-events-none absolute top-1/2 h-3 w-[1px] -translate-x-1/2 -translate-y-1/2 bg-rule-strong"
                  style={{ left: `calc(8px + ${(tick - 1) / 6} * (100% - 16px))` }}
                />
              ))}
            </>
          ) : (
            <div className="pointer-events-none absolute inset-0 flex">
              {dim.anchors.map((_, i) => (
                <div
                  key={i}
                  className={`flex-1 ${i > 0 ? 'border-l border-dashed border-rule-strong/70' : ''}`}
                />
              ))}
            </div>
          )}

          {/* Series markers */}
          {visibleParadigms.map((p, idx) => {
            const v = displayValueFor(p.id, dim.id);
            if (!hasValue(v)) return null;
            const total = visibleParadigms.length;
            const topPct = total === 1 ? 50 : 20 + (idx / Math.max(1, total - 1)) * 60;
            const isDraggingThis = drag && drag.paradigmId === p.id && drag.dim.id === dim.id;
            const isLocked = lockedIds.has(p.id);
            const posX = (valNum: number) =>
              `calc(8px + ${frac(dim, valNum)} * (100% - 16px))`;

            if (dim.type === 'continuum' && isRange(v)) {
              const r = normRange(v);
              const fMin = frac(dim, r.min);
              const fMax = frac(dim, r.max);
              return (
                <div
                  key={p.id}
                  className={`group/range absolute -translate-y-1/2 ${
                    isLocked ? 'cursor-default' : placementMode === 'remove' ? 'cursor-crosshair' : ''
                  }`}
                  style={{
                    top: `${topPct}%`,
                    left: `calc(8px + ${fMin} * (100% - 16px))`,
                    width: `calc(${fMax - fMin} * (100% - 16px))`,
                    zIndex: isDraggingThis ? 20 : 10,
                  }}
                >
                  <div
                    className="h-3.5 w-full rounded-full transition-opacity"
                    style={{ backgroundColor: p.color, opacity: isDraggingThis ? 0.35 : 0.2 }}
                  />
                  <div
                    className={`absolute inset-x-0 top-1/2 h-[2.5px] -translate-y-1/2 rounded-full ${
                      isLocked
                        ? 'cursor-default'
                        : placementMode === 'remove'
                          ? 'cursor-crosshair'
                          : 'cursor-grab active:cursor-grabbing'
                    }`}
                    style={{ backgroundColor: p.color }}
                    title={`${p.name}${isLocked ? ' (locked reference)' : ''}: ${valueText(dim, r)}`}
                    onPointerDown={(e) => {
                      const track = e.currentTarget.parentElement?.parentElement;
                      if (track) beginDrag(e, track, dim, p.id, 'x', 'move', false);
                    }}
                  />
                  <button
                    type="button"
                    aria-label={`${p.name}${isLocked ? ' (locked)' : ''} minimum ${r.min}`}
                    className={`absolute left-0 top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm ${
                      isLocked
                        ? 'cursor-default ring-1 ring-ink/35'
                        : placementMode === 'remove'
                          ? 'cursor-crosshair'
                          : 'cursor-ew-resize'
                    }`}
                    style={{ backgroundColor: p.color }}
                    onPointerDown={(e) => {
                      const track = e.currentTarget.parentElement?.parentElement;
                      if (track) beginDrag(e, track, dim, p.id, 'x', 'min', false);
                    }}
                  />
                  <button
                    type="button"
                    aria-label={`${p.name}${isLocked ? ' (locked)' : ''} maximum ${r.max}`}
                    className={`absolute right-0 top-1/2 h-3.5 w-3.5 translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm ${
                      isLocked
                        ? 'cursor-default ring-1 ring-ink/35'
                        : placementMode === 'remove'
                          ? 'cursor-crosshair'
                          : 'cursor-ew-resize'
                    }`}
                    style={{ backgroundColor: p.color }}
                    onPointerDown={(e) => {
                      const track = e.currentTarget.parentElement?.parentElement;
                      if (track) beginDrag(e, track, dim, p.id, 'x', 'max', false);
                    }}
                  />
                </div>
              );
            }

            if (dim.type === 'multi') {
              return categorySet(v).map((cat) => (
                <button
                  key={`${p.id}-${cat}`}
                  type="button"
                  title={`${p.name}${isLocked ? ' (locked reference)' : ''}: ${dim.anchors[cat] ?? ''}`}
                  aria-label={`${p.name}${isLocked ? ' (locked)' : ''}: ${dim.anchors[cat] ?? ''}`}
                  className={`absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm ${
                    isLocked
                      ? 'cursor-default ring-1 ring-ink/35'
                      : `transition-transform hover:scale-125 ${
                          placementMode === 'remove'
                            ? 'cursor-crosshair'
                            : 'cursor-grab active:cursor-grabbing'
                        }`
                  }`}
                  style={{
                    left: posX(cat),
                    top: `${topPct}%`,
                    backgroundColor: p.color,
                    zIndex: isDraggingThis ? 20 : 10,
                  }}
                  onPointerDown={(e) => {
                    const track = e.currentTarget.parentElement;
                    if (track) beginDrag(e, track, dim, p.id, 'x', 'multi', false, cat);
                  }}
                />
              ));
            }

            if (typeof v === 'number') {
              return (
                <button
                  key={p.id}
                  type="button"
                  title={`${p.name}${isLocked ? ' (locked reference)' : ''}: ${valueText(dim, v)}`}
                  aria-label={`${p.name}${isLocked ? ' (locked)' : ''}: ${valueText(dim, v)}`}
                  className={`absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm ${
                    isLocked
                      ? 'cursor-default ring-1 ring-ink/35'
                      : `transition-transform hover:scale-125 ${
                          placementMode === 'remove'
                            ? 'cursor-crosshair'
                            : 'cursor-grab active:cursor-grabbing'
                        }`
                  }`}
                  style={{
                    left: posX(v),
                    top: `${topPct}%`,
                    backgroundColor: p.color,
                    zIndex: isDraggingThis ? 20 : 10,
                  }}
                  onPointerDown={(e) => {
                    const track = e.currentTarget.parentElement;
                    if (track) beginDrag(e, track, dim, p.id, 'x', 'point', false);
                  }}
                />
              );
            }
            return null;
          })}
        </div>

        {/* Anchor labels */}
        {dim.type === 'continuum' ? (
          <div className="mt-1.5 flex items-center justify-between gap-2 px-1 text-[11px] font-medium text-muted">
            <span>{dim.anchors[0]}</span>
            <span className="hidden font-mono text-[10px] tracking-[0.2em] text-muted/60 sm:inline">
              1 · 2 · 3 · 4 · 5 · 6 · 7
            </span>
            <span>{dim.anchors[1]}</span>
          </div>
        ) : (
          <div className="mt-1.5 flex">
            {dim.anchors.map((a, i) => (
              <div
                key={i}
                className="flex-1 px-0.5 text-center text-[10.5px] leading-tight text-muted"
              >
                {a}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderVerticalCard = (dim: Dimension) => {
    const isSelected = selectedDim === dim.id;
    const activeCanPlace =
      placementMode !== 'remove' &&
      activeP &&
      !hiddenIds.has(activeP.id) &&
      !lockedIds.has(activeP.id) &&
      (dim.type === 'multi' || !hasValue(state.values[activeP.id]?.[dim.id]));
    const levels = dim.type === 'continuum' ? 7 : dim.anchors.length;
    const plotHeight = Math.max(176, Math.min(310, levels * 30));

    return (
      <div
        key={dim.id}
        className={`flex flex-col rounded-xl border bg-surface transition-all ${
          isSelected
            ? 'border-accent ring-2 ring-accent/15'
            : 'border-rule hover:border-rule-strong'
        }`}
      >
        <button
          type="button"
          onClick={() => onSelectDim(dim.id)}
          className="border-b border-rule px-4 py-3 text-left transition-colors hover:bg-paper"
        >
          <div className="text-[13px] font-semibold leading-snug text-ink">{dim.label}</div>
          <div className="mt-0.5 text-[10.5px] text-muted">{TYPE_NAMES[dim.type]}</div>
        </button>

        <div className="flex flex-1 gap-2 p-3.5">
          {/* Left anchor labels aligned vertically with track */}
          <div
            className="relative min-w-0 flex-1 pr-1"
            style={{ height: `${plotHeight}px` }}
          >
            {dim.type === 'continuum' ? (
              <>
                <div className="absolute left-0 right-0 top-1.5 text-[10.5px] leading-tight text-muted">
                  {dim.anchors[0]}
                </div>
                <div className="absolute bottom-1.5 left-0 right-0 text-[10.5px] leading-tight text-muted">
                  {dim.anchors[1]}
                </div>
              </>
            ) : (
              dim.anchors.map((a, idx) => (
                <div
                  key={idx}
                  className="pointer-events-none absolute left-0 right-0 -translate-y-1/2 text-[10.5px] leading-tight text-muted"
                  style={{ top: `calc(10px + ${frac(dim, idx)} * (100% - 20px))` }}
                >
                  {a}
                </div>
              ))
            )}
          </div>

          {/* Right interactive vertical plot track */}
          <div
            className={`relative shrink-0 select-none rounded-md bg-paper/70 ${
              activeCanPlace ? 'cursor-crosshair hover:bg-band-accent/55' : ''
            }`}
            style={{
              width: `${Math.max(54, visibleParadigms.length * 16 + 18)}px`,
              height: `${plotHeight}px`,
            }}
            onPointerDown={(e) => {
              if (!activeCanPlace || !activeP) return;
              beginDrag(e, e.currentTarget, dim, activeP.id, 'y', 'point', true);
            }}
          >
            {dim.type === 'continuum' ? (
              <>
                <div className="pointer-events-none absolute inset-y-2.5 left-1/2 w-[1.5px] -translate-x-1/2 bg-rule-strong" />
                {[1, 2, 3, 4, 5, 6, 7].map((t) => (
                  <span
                    key={t}
                    className="pointer-events-none absolute left-1/2 h-[1px] w-3 -translate-x-1/2 -translate-y-1/2 bg-rule-strong"
                    style={{ top: `calc(10px + ${(t - 1) / 6} * (100% - 20px))` }}
                  />
                ))}
              </>
            ) : (
              Array.from({ length: Math.max(0, dim.anchors.length - 1) }).map((_, i) => {
                const f =
                  dim.type === 'ordinal'
                    ? (i + 0.5) / (dim.anchors.length - 1)
                    : (i + 1) / dim.anchors.length;
                return (
                  <span
                    key={i}
                    className="pointer-events-none absolute inset-x-1 h-[1px] border-t border-dashed border-rule-strong/75"
                    style={{ top: `calc(10px + ${f} * (100% - 20px))` }}
                  />
                );
              })
            )}

            {visibleParadigms.map((p, idx) => {
              const v = displayValueFor(p.id, dim.id);
              if (!hasValue(v)) return null;
              const total = visibleParadigms.length;
              const leftPct = total === 1 ? 50 : 22 + (idx / Math.max(1, total - 1)) * 56;
              const isDraggingThis = drag && drag.paradigmId === p.id && drag.dim.id === dim.id;
              const isLocked = lockedIds.has(p.id);
              const posY = (valNum: number) =>
                `calc(10px + ${frac(dim, valNum)} * (100% - 20px))`;

              if (dim.type === 'continuum' && isRange(v)) {
                const r = normRange(v);
                const fMin = frac(dim, r.min);
                const fMax = frac(dim, r.max);
                return (
                  <div
                    key={p.id}
                    className="absolute -translate-x-1/2"
                    style={{
                      left: `${leftPct}%`,
                      top: `calc(10px + ${fMin} * (100% - 20px))`,
                      height: `calc(${fMax - fMin} * (100% - 20px))`,
                      width: '12px',
                      zIndex: isDraggingThis ? 20 : 10,
                    }}
                  >
                    <div
                      className="h-full w-full rounded-full"
                      style={{ backgroundColor: p.color, opacity: isDraggingThis ? 0.35 : 0.2 }}
                    />
                    <div
                      className={`absolute inset-y-0 left-1/2 w-[2.5px] -translate-x-1/2 rounded-full ${
                        isLocked
                          ? 'cursor-default'
                          : placementMode === 'remove'
                            ? 'cursor-crosshair'
                            : 'cursor-grab active:cursor-grabbing'
                      }`}
                      style={{ backgroundColor: p.color }}
                      title={`${p.name}${isLocked ? ' (locked reference)' : ''}: ${valueText(dim, r)}`}
                      onPointerDown={(e) => {
                        const track = e.currentTarget.parentElement?.parentElement;
                        if (track) beginDrag(e, track, dim, p.id, 'y', 'move', false);
                      }}
                    />
                    <button
                      type="button"
                      aria-label={`${p.name}${isLocked ? ' (locked)' : ''} minimum ${r.min}`}
                      className={`absolute left-1/2 top-0 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm ${
                        isLocked
                          ? 'cursor-default ring-1 ring-ink/35'
                          : placementMode === 'remove'
                            ? 'cursor-crosshair'
                            : 'cursor-ns-resize'
                      }`}
                      style={{ backgroundColor: p.color }}
                      onPointerDown={(e) => {
                        const track = e.currentTarget.parentElement?.parentElement;
                        if (track) beginDrag(e, track, dim, p.id, 'y', 'min', false);
                      }}
                    />
                    <button
                      type="button"
                      aria-label={`${p.name}${isLocked ? ' (locked)' : ''} maximum ${r.max}`}
                      className={`absolute bottom-0 left-1/2 h-3 w-3 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-white shadow-sm ${
                        isLocked
                          ? 'cursor-default ring-1 ring-ink/35'
                          : placementMode === 'remove'
                            ? 'cursor-crosshair'
                            : 'cursor-ns-resize'
                      }`}
                      style={{ backgroundColor: p.color }}
                      onPointerDown={(e) => {
                        const track = e.currentTarget.parentElement?.parentElement;
                        if (track) beginDrag(e, track, dim, p.id, 'y', 'max', false);
                      }}
                    />
                  </div>
                );
              }

              if (dim.type === 'multi') {
                return categorySet(v).map((cat) => (
                  <button
                    key={`${p.id}-${cat}`}
                    type="button"
                    title={`${p.name}${isLocked ? ' (locked reference)' : ''}: ${dim.anchors[cat] ?? ''}`}
                    aria-label={`${p.name}${isLocked ? ' (locked)' : ''}: ${dim.anchors[cat] ?? ''}`}
                    className={`absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm ${
                      isLocked
                        ? 'cursor-default ring-1 ring-ink/35'
                        : `transition-transform hover:scale-125 ${
                            placementMode === 'remove'
                              ? 'cursor-crosshair'
                              : 'cursor-grab active:cursor-grabbing'
                          }`
                    }`}
                    style={{
                      left: `${leftPct}%`,
                      top: posY(cat),
                      backgroundColor: p.color,
                      zIndex: isDraggingThis ? 20 : 10,
                    }}
                    onPointerDown={(e) => {
                      const track = e.currentTarget.parentElement;
                      if (track) beginDrag(e, track, dim, p.id, 'y', 'multi', false, cat);
                    }}
                  />
                ));
              }

              if (typeof v === 'number') {
                return (
                  <button
                    key={p.id}
                    type="button"
                    title={`${p.name}${isLocked ? ' (locked reference)' : ''}: ${valueText(dim, v)}`}
                    aria-label={`${p.name}${isLocked ? ' (locked)' : ''}: ${valueText(dim, v)}`}
                    className={`absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm ${
                      isLocked
                        ? 'cursor-default ring-1 ring-ink/35'
                        : `transition-transform hover:scale-125 ${
                            placementMode === 'remove'
                              ? 'cursor-crosshair'
                              : 'cursor-grab active:cursor-grabbing'
                          }`
                    }`}
                    style={{
                      left: `${leftPct}%`,
                      top: posY(v),
                      backgroundColor: p.color,
                      zIndex: isDraggingThis ? 20 : 10,
                    }}
                    onPointerDown={(e) => {
                      const track = e.currentTarget.parentElement;
                      if (track) beginDrag(e, track, dim, p.id, 'y', 'point', false);
                    }}
                  />
                );
              }
              return null;
            })}
          </div>
        </div>
      </div>
    );
  };

  const purposeGroup = state.groups.find((g) => g.section === 'purpose');
  const purposeDims = purposeGroup
    ? state.dimensions.filter((d) => d.groupId === purposeGroup.id && d.type !== 'evidence')
    : [];
  const coreGroups = state.groups.filter(
    (g) =>
      g.section === 'core' &&
      state.dimensions.some((d) => d.groupId === g.id && d.type !== 'evidence'),
  );

  return (
    <div className="space-y-5">
      {/* Comparison Studio Toolbar — stays pinned below header while scrolling */}
      <div className="no-print atlas-plate sticky top-[72px] z-20 flex flex-col gap-3 bg-surface/95 px-5 py-3.5 shadow-[0_6px_18px_-8px_rgba(15,23,42,0.12)] backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Layout segmented switch */}
          <div className="inline-flex rounded-lg bg-band p-1" role="group" aria-label="Comparison layout">
            <button
              type="button"
              onClick={() => onLayoutChange('framework')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                layout === 'framework'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Atlas grid
            </button>
            <button
              type="button"
              onClick={() => onLayoutChange('detailed')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                layout === 'detailed'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Dot strips
            </button>
          </div>

          {/* Tool segmented switch */}
          <div className="inline-flex rounded-lg bg-band p-1" role="group" aria-label="Chart tool">
            {(
              [
                ['dot', 'Place / Move'],
                ['range', 'Draw range'],
                ['remove', 'Remove'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => onPlacementModeChange(mode)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all ${
                  placementMode === mode
                    ? mode === 'remove'
                      ? 'bg-danger-soft text-danger shadow-sm'
                      : 'bg-surface text-accent shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Paradigm Series Bar */}
        <div className="flex flex-wrap items-center gap-2 border-t border-rule pt-3">
          <span className="mr-1 text-[11px] font-semibold text-muted">Active series:</span>
          {state.paradigms.map((p) => {
            const isActive = activeP?.id === p.id && !lockedIds.has(p.id);
            const isHidden = hiddenIds.has(p.id);
            const isLocked = lockedIds.has(p.id);
            return (
              <div
                key={p.id}
                className={`inline-flex items-center rounded-md border transition-all ${
                  isLocked
                    ? 'border-ink/20 bg-band/80'
                    : isActive
                      ? 'border-ink/25 bg-band-accent/70'
                      : 'border-rule bg-surface hover:border-rule-strong'
                } ${isHidden ? 'opacity-45' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (isHidden) toggleHidden(p.id);
                    if (isLocked) {
                      onStatus(`${p.name} is locked as a reference. Unlock it to edit.`);
                      return;
                    }
                    onActiveParadigmChange(p.id);
                  }}
                  title={isLocked ? `${p.name} (locked reference)` : `Edit ${p.name}`}
                  className="inline-flex items-center gap-2 px-2.5 py-1 text-xs font-semibold text-ink whitespace-nowrap"
                >
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${isLocked ? 'ring-1 ring-ink/35' : ''}`}
                    style={{ backgroundColor: p.color }}
                    aria-hidden="true"
                  />
                  <span>{p.name}</span>
                  {isLocked && (
                    <span className="text-[10px] font-medium text-muted">Ref</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleLock(p.id)}
                  aria-label={isLocked ? `Unlock ${p.name}` : `Lock ${p.name} as reference`}
                  title={isLocked ? `Unlock ${p.name}` : `Lock ${p.name} as reference`}
                  className={`border-l border-rule px-1.5 py-1 transition-colors ${
                    isLocked ? 'text-ink hover:text-accent' : 'text-muted hover:text-ink'
                  }`}
                >
                  {isLocked ? (
                    <Lock className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Unlock className="h-3 w-3" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => toggleHidden(p.id)}
                  aria-label={isHidden ? `Show ${p.name}` : `Hide ${p.name}`}
                  className="border-l border-rule px-1.5 py-1 text-muted hover:text-ink"
                >
                  {isHidden ? (
                    <EyeOff className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Eye className="h-3 w-3" aria-hidden="true" />
                  )}
                </button>
              </div>
            );
          })}
          <button
            type="button"
            onClick={onCreateParadigm}
            className="inline-flex items-center gap-1 rounded-md border border-dashed border-rule-strong bg-paper px-2.5 py-1 text-xs font-semibold text-accent whitespace-nowrap transition-colors hover:border-accent hover:bg-band-accent/60"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New paradigm
          </button>

          {drag ? (
            <span className="ml-auto font-mono text-xs font-semibold tabular-nums text-accent">
              {drag.mode === 'multi'
                ? drag.dim.anchors[Number(drag.currentVal)] ?? ''
                : valueText(drag.dim, drag.currentVal)}
            </span>
          ) : activeIsLocked ? (
            <span className="ml-auto text-[11px] text-muted">
              All visible paradigms locked — unlock one or click New paradigm
            </span>
          ) : null}
        </div>
      </div>

      {/* Clear 1-line active editing banner when locked references are present */}
      {activeP && !activeIsLocked && lockedIds.size > 0 && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/20 bg-band-accent/55 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-ink">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: activeP.color }}
              aria-hidden="true"
            />
            <span>
              Editing <strong>{activeP.name}</strong>
            </span>
            <span aria-hidden="true" className="text-muted">·</span>
            <span className="text-muted">
              Click any track to place markers. Locked references can&apos;t be changed.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onViewProfile(activeP.id)}
            className="inline-flex shrink-0 items-center gap-1 font-semibold text-accent whitespace-nowrap hover:underline"
          >
            View profile
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Main Comparison Plate */}
      <div className="atlas-plate overflow-hidden">
        <div className="border-b border-rule px-7 py-6 sm:px-9">
          <h2 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">
            {state.comparisonTitle}
          </h2>
          {state.subtitle && (
            <p className="mt-1.5 max-w-[74ch] text-sm text-muted">{state.subtitle}</p>
          )}
          {state.note && (
            <p className="mt-1 max-w-[74ch] text-xs text-muted">{state.note}</p>
          )}
        </div>

        {/* Continuous Purpose Spotlight */}
        {purposeDims.length > 0 && (
          <div className="border-b border-rule bg-band-accent/40 px-7 py-6 sm:px-9">
            {purposeDims.map((d) => (
              <div key={d.id}>
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectDim(d.id)}
                    className="flex items-baseline gap-2 text-left hover:text-accent"
                  >
                    <span className="font-serif text-lg font-semibold text-ink">{d.label}</span>
                    <span className="text-xs text-muted">· {TYPE_NAMES[d.type]}</span>
                  </button>
                  <span className="text-[11px] text-muted">
                    {placementMode === 'range'
                      ? 'Drag to draw a range'
                      : 'Click track or drag endpoints to adjust'}
                  </span>
                </div>
                <div className="rounded-xl border border-rule bg-surface px-5 py-4">
                  {renderHorizontalTrack(d)}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Core Dimensions Comparison */}
        {layout === 'framework' ? (
          <div className="divide-y divide-rule px-7 sm:px-9">
            {coreGroups.map((g, gIdx) => {
              const dims = state.dimensions.filter(
                (d) => d.groupId === g.id && d.type !== 'evidence',
              );
              return (
                <section key={g.id} className="py-7">
                  <div className="mb-4 flex items-baseline gap-2.5">
                    <span className="font-mono text-xs font-medium tabular-nums text-accent">
                      0{gIdx + 1}
                    </span>
                    <h3 className="font-serif text-lg font-semibold tracking-tight text-ink">
                      {g.name}
                    </h3>
                  </div>

                  <div
                    className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${
                      dims.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2 2xl:grid-cols-4'
                    }`}
                  >
                    {dims.map((d) => renderVerticalCard(d))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="divide-y divide-rule">
            {coreGroups.map((g, gIdx) => {
              const dims = state.dimensions.filter(
                (d) => d.groupId === g.id && d.type !== 'evidence',
              );
              return (
                <section key={g.id}>
                  <div className="flex items-baseline gap-2.5 border-b border-rule bg-band/70 px-7 py-3 sm:px-9">
                    <span className="font-mono text-xs font-medium tabular-nums text-accent">
                      0{gIdx + 1}
                    </span>
                    <h3 className="text-xs font-semibold text-ink">{g.name}</h3>
                  </div>
                  <div className="divide-y divide-rule/80">
                    {dims.map((d) => {
                      const isSelected = selectedDim === d.id;
                      const activeVal = activeP ? displayValueFor(activeP.id, d.id) : undefined;
                      return (
                        <div
                          key={d.id}
                          className={`flex flex-col gap-4 px-7 py-5 transition-colors sm:px-9 lg:flex-row lg:items-center lg:gap-8 ${
                            isSelected ? 'bg-band-accent/40' : 'hover:bg-paper/70'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectDim(d.id)}
                            className="w-full shrink-0 text-left lg:w-[220px]"
                          >
                            <div className="text-[13.5px] font-semibold text-ink hover:text-accent">
                              {d.label}
                            </div>
                            <div className="mt-0.5 text-[11px] text-muted">
                              {TYPE_NAMES[d.type]}
                            </div>
                          </button>

                          {renderHorizontalTrack(d, true)}

                          <div className="hidden w-[115px] shrink-0 text-right font-mono text-[11px] tabular-nums text-muted xl:block">
                            {activeP && hasValue(activeVal) ? (
                              <span className="font-medium text-ink">
                                {valueText(d, activeVal)}
                              </span>
                            ) : (
                              '—'
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
