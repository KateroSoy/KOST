import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from '@phosphor-icons/react';
import { BrandLogo } from './BrandLogo';

export interface TourStep {
  id: string;
  title: string;
  body: string;
  /** data-tour ids to highlight, in priority order; the first visible one wins. None → centered card. */
  targets?: string[];
}

interface OnboardingTourProps {
  steps: TourStep[];
  /** Called once when the tour ends; `finished` is false when the user skipped. */
  onClose: (finished: boolean) => void;
  finishLabel?: string;
}

type Rect = { top: number; left: number; width: number; height: number };

const PAD = 6;          // spotlight padding around the target
const GAP = 14;         // distance between spotlight and card
const MARGIN = 12;      // min distance from viewport edge
const CARD_W = 344;

const findTarget = (ids?: string[]): HTMLElement | null => {
  for (const id of ids || []) {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(`[data-tour~="${id}"]`))) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') return el;
    }
  }
  return null;
};

export function OnboardingTour({ steps, onClose, finishLabel = 'Selesai' }: OnboardingTourProps) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [viewport, setViewport] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [cardH, setCardH] = useState(220);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const closedRef = useRef(false);

  const step = steps[index];
  const isLast = index === steps.length - 1;

  const close = useCallback((finished: boolean) => {
    if (closedRef.current) return;
    closedRef.current = true;
    onClose(finished);
  }, [onClose]);

  const measure = useCallback(() => {
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    const el = findTarget(step?.targets);
    if (!el) { setRect(null); return; }
    const r = el.getBoundingClientRect();
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [step]);

  // On each step: bring the target into view (sidebar lists scroll), then measure.
  useLayoutEffect(() => {
    const el = findTarget(step?.targets);
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    measure();
    const t = window.setTimeout(measure, 320); // after smooth scrolling / layout settles
    nextRef.current?.focus({ preventScroll: true });
    return () => window.clearTimeout(t);
  }, [index, step, measure]);

  useEffect(() => {
    let frame = 0;
    const onChange = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    window.addEventListener('resize', onChange);
    window.addEventListener('scroll', onChange, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onChange);
      window.removeEventListener('scroll', onChange, true);
    };
  }, [measure]);

  useLayoutEffect(() => {
    if (cardRef.current) setCardH(cardRef.current.offsetHeight);
  }, [index, rect, viewport.w]);

  const next = useCallback(() => (isLast ? close(true) : setIndex(i => i + 1)), [isLast, close]);
  const back = useCallback(() => setIndex(i => Math.max(0, i - 1)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close(false); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, back, close]);

  if (!step) return null;

  // ─── Card placement ────────────────────────────────────────────────────
  const isPhone = viewport.w < 640;
  const cardW = Math.min(CARD_W, viewport.w - MARGIN * 2);
  let cardStyle: React.CSSProperties;

  if (!rect) {
    cardStyle = { left: (viewport.w - cardW) / 2, top: Math.max(MARGIN, (viewport.h - cardH) / 2), width: cardW };
  } else if (isPhone) {
    // Dock opposite the highlighted element so it stays visible.
    const targetInLowerHalf = rect.top + rect.height / 2 > viewport.h / 2;
    cardStyle = targetInLowerHalf
      ? { left: MARGIN, right: MARGIN, top: Math.max(MARGIN, rect.top - PAD - GAP - cardH) }
      : { left: MARGIN, right: MARGIN, top: Math.min(viewport.h - cardH - MARGIN, rect.top + rect.height + PAD + GAP) };
  } else {
    const s = { top: rect.top - PAD, left: rect.left - PAD, right: rect.left + rect.width + PAD, bottom: rect.top + rect.height + PAD };
    const clampTop = (t: number) => Math.min(Math.max(MARGIN, t), viewport.h - cardH - MARGIN);
    const clampLeft = (l: number) => Math.min(Math.max(MARGIN, l), viewport.w - cardW - MARGIN);
    if (s.right + GAP + cardW <= viewport.w - MARGIN && rect.left < viewport.w / 2) {
      cardStyle = { left: s.right + GAP, top: clampTop(s.top + rect.height / 2 - cardH / 2 + PAD), width: cardW };
    } else if (s.bottom + GAP + cardH <= viewport.h - MARGIN) {
      cardStyle = { left: clampLeft(rect.left + rect.width / 2 - cardW / 2), top: s.bottom + GAP, width: cardW };
    } else if (s.top - GAP - cardH >= MARGIN) {
      cardStyle = { left: clampLeft(rect.left + rect.width / 2 - cardW / 2), top: s.top - GAP - cardH, width: cardW };
    } else {
      cardStyle = { left: clampLeft(s.left - GAP - cardW), top: clampTop(s.top), width: cardW };
    }
  }

  const spotlight = rect
    ? { top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 }
    : null;

  return (
    <div className="fixed inset-0 z-[200]" aria-live="polite">
      {/* Click shield: the tour is modal, the page underneath stays put. */}
      <div className="absolute inset-0" onClick={(e) => e.stopPropagation()} />

      {spotlight ? (
        <>
          {/* Four dim panels around the cut-out (a giant box-shadow isn't painted reliably). */}
          {[
            { top: 0, left: 0, width: '100%', height: Math.max(0, spotlight.top) },
            { top: spotlight.top + spotlight.height, left: 0, width: '100%', bottom: 0 },
            { top: spotlight.top, left: 0, width: Math.max(0, spotlight.left), height: spotlight.height },
            { top: spotlight.top, left: spotlight.left + spotlight.width, right: 0, height: spotlight.height },
          ].map((panel, i) => (
            <div key={i} className="absolute bg-[rgba(10,26,21,0.62)] pointer-events-none transition-all duration-300 ease-out" style={panel} />
          ))}
          <div
            className="absolute rounded-2xl pointer-events-none transition-all duration-300 ease-out outline outline-2 outline-offset-0 outline-[#F5F1E8] shadow-[0_0_0_6px_rgba(245,241,232,0.25)]"
            style={spotlight}
          />
        </>
      ) : (
        <div className="absolute inset-0 bg-[rgba(10,26,21,0.62)] transition-opacity duration-300" />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        className="absolute bg-[#FBF9F5] text-[#171A18] rounded-3xl shadow-2xl border border-[rgba(23,59,48,0.12)] p-5 transition-[top,left] duration-300 ease-out animate-in fade-in zoom-in-95"
        style={cardStyle}
      >
        <div className="flex items-start justify-between gap-3">
          {!rect && index === 0 ? (
            <BrandLogo className="h-10" />
          ) : (
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#A8B7A1] pt-1">
              Langkah {index + 1} dari {steps.length}
            </span>
          )}
          <button
            type="button"
            onClick={() => close(false)}
            aria-label="Tutup tur"
            className="h-7 w-7 -mr-1 -mt-1 rounded-full flex items-center justify-center text-[#6E746F] hover:bg-[#F5F1E8] hover:text-[#171A18] shrink-0 cursor-pointer"
          >
            <X weight="bold" className="h-3.5 w-3.5" />
          </button>
        </div>

        <h2 id="tour-title" className="mt-2 text-lg font-bold font-editorial leading-snug">{step.title}</h2>
        <p id="tour-body" className="mt-1.5 text-xs text-[#6E746F] leading-relaxed">{step.body}</p>

        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1" aria-hidden="true">
            {steps.map((s, i) => (
              <span key={s.id} className={`h-1.5 rounded-full transition-all ${i === index ? 'w-4 bg-[#173B30]' : 'w-1.5 bg-[#173B30]/20'}`} />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {index === 0 ? (
              <button type="button" onClick={() => close(false)} className="px-3 py-2 rounded-xl text-xs font-bold text-[#6E746F] hover:text-[#171A18] cursor-pointer">
                Lewati
              </button>
            ) : (
              <button type="button" onClick={back} aria-label="Sebelumnya" className="h-9 w-9 rounded-xl border border-[rgba(23,59,48,0.2)] text-[#173B30] flex items-center justify-center hover:bg-white cursor-pointer">
                <ArrowLeft weight="bold" className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              ref={nextRef}
              type="button"
              onClick={next}
              className="px-4 py-2.5 rounded-xl bg-[#173B30] text-[#F5F1E8] text-xs font-bold whitespace-nowrap hover:bg-[#0f2720] flex items-center gap-1.5 shadow-md cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173B30] focus-visible:ring-offset-2"
            >
              {isLast ? finishLabel : index === 0 ? 'Mulai Tur' : 'Lanjut'}
              {!isLast && <ArrowRight weight="bold" className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
