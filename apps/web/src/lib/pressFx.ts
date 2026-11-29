/**
 * Global tap feedback.
 * - iOS Safari only applies `:active` when the page has a touch listener; this adds one.
 * - Buttons marked `fx-ripple` get a ripple growing from the touch point.
 */
export function installPressFx(): void {
  if (typeof document === 'undefined') return;
  document.addEventListener('touchstart', () => {}, { passive: true });

  document.addEventListener(
    'pointerdown',
    (e) => {
      const target = (e.target as Element | null)?.closest?.('.fx-ripple');
      if (!(target instanceof HTMLElement)) return;
      if (target instanceof HTMLButtonElement && target.disabled) return;
      const rect = target.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      // Big enough to reach the farthest corner
      const r = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y));
      const dot = document.createElement('span');
      dot.className = 'fx-ripple-dot';
      dot.style.width = dot.style.height = `${r * 2}px`;
      dot.style.left = `${x - r}px`;
      dot.style.top = `${y - r}px`;
      target.appendChild(dot);
      dot.addEventListener('animationend', () => dot.remove(), { once: true });
      // Safety net if the animation never runs (reduced motion, hidden tab)
      window.setTimeout(() => dot.remove(), 1000);
    },
    { passive: true },
  );
}
