import { animate, stagger, inView } from 'https://cdn.jsdelivr.net/npm/motion@11.11.17/+esm';

const prefersReduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let lastViewKey = null;
let lastOverlayKey = null;
let sidebarAnimated = false;
let interactionsBound = false;

const SPRING_SOFT = { type: 'spring', stiffness: 240, damping: 22, mass: 0.9 };
const SPRING_BOUNCE = { type: 'spring', stiffness: 320, damping: 18 };
const SPRING_SNAPPY = { type: 'spring', stiffness: 450, damping: 24 };

export function resetMotionOverlayKey() {
  lastOverlayKey = null;
}

export function animateViewTransition(viewKey) {
  if (prefersReduced) return;
  const isNewView = viewKey !== lastViewKey;
  lastViewKey = viewKey;
  if (!isNewView) return;

  try {
    if (!sidebarAnimated) {
      const sbItems = document.querySelectorAll('.apple-sidebar .sb-item');
      if (sbItems.length) {
        sidebarAnimated = true;
        animate(
          sbItems,
          { opacity: [0, 1], x: [-18, 0] },
          { ...SPRING_SOFT, delay: stagger(0.03) }
        );
      }
    }

    const wrap = document.querySelector('.page-wrap');
    if (wrap) {
      animate(
        wrap,
        { opacity: [0, 1], y: [24, 0] },
        SPRING_SOFT
      );
    }

    const cards = Array.from(document.querySelectorAll('.page-wrap .card')).slice(0, 18);
    if (cards.length) {
      animate(
        cards,
        { opacity: [0, 1], y: [26, 0], scale: [0.95, 1] },
        { ...SPRING_BOUNCE, delay: stagger(0.055) }
      );
    }

    const gridBtns = Array.from(
      document.querySelectorAll('.page-wrap button[data-action="pick-podcast"], .page-wrap button[data-action="pick-article"], .page-wrap button[data-action="open-course-video"], .page-wrap button[data-action="pick-listen"], .page-wrap button[data-action="pick-read"], .page-wrap button[data-action="go-view"]')
    ).slice(0, 40);
    if (gridBtns.length) {
      animate(
        gridBtns,
        { opacity: [0, 1], y: [18, 0], scale: [0.92, 1] },
        { ...SPRING_BOUNCE, delay: stagger(0.022) }
      );
    }

    inView('.page-wrap .card', ({ target }) => {
      animate(target, { opacity: [0.6, 1], y: [16, 0], scale: [0.97, 1] }, SPRING_SOFT);
    }, { amount: 0.1 });
  } catch {}
}

export function animateOverlayEnter(rootEl, overlayKey) {
  if (prefersReduced || !rootEl) return;
  if (overlayKey === lastOverlayKey) return;
  lastOverlayKey = overlayKey;
  try {
    const panel = rootEl.firstElementChild;
    if (panel) {
      animate(
        panel,
        { opacity: [0, 1], scale: [0.93, 1], y: [18, 0] },
        SPRING_BOUNCE
      );
    }
  } catch {}
}

export function animateToast(el) {
  if (prefersReduced || !el) return;
  try {
    animate(
      el,
      { opacity: [0, 1], y: [24, 0], scale: [0.88, 1] },
      SPRING_BOUNCE
    );
  } catch {}
}

export function initMotionInteractions() {
  if (prefersReduced || interactionsBound) return;
  interactionsBound = true;

  const hoverSelector = '.page-wrap .card, .page-wrap button[data-action="pick-podcast"], .page-wrap button[data-action="pick-article"], .page-wrap button[data-action="open-course-video"], .page-wrap button[data-action="pick-listen"], .page-wrap button[data-action="pick-read"]';
  const pressSelector = '.btn-lime, .btn-primary, .btn-ghost, .sb-item, button[data-action="pick-podcast"], button[data-action="pick-article"], button[data-action="open-course-video"], button[data-action="pick-listen"], button[data-action="pick-read"]';

  const canHover = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(hover: hover)').matches;
  if (canHover) {
    document.addEventListener('pointerover', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      const target = e.target.closest(hoverSelector);
      if (!target || (e.relatedTarget && target.contains(e.relatedTarget))) return;
      try {
        animate(target, { y: -4, scale: 1.015 }, SPRING_SNAPPY);
      } catch {}
    }, { passive: true });

    document.addEventListener('pointerout', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      const target = e.target.closest(hoverSelector);
      if (!target || (e.relatedTarget && target.contains(e.relatedTarget))) return;
      try {
        animate(target, { y: 0, scale: 1 }, SPRING_SOFT);
      } catch {}
    }, { passive: true });
  }

  document.addEventListener('pointerdown', (e) => {
    const target = e.target.closest(pressSelector);
    if (!target) return;
    try {
      animate(target, { scale: 0.94 }, { duration: 0.1 });
    } catch {}
  }, { passive: true });

  const release = (e) => {
    const target = e.target.closest(pressSelector);
    if (!target) return;
    try {
      animate(target, { scale: 1 }, SPRING_BOUNCE);
    } catch {}
  };

  document.addEventListener('pointerup', release, { passive: true });
  document.addEventListener('pointercancel', release, { passive: true });
}
