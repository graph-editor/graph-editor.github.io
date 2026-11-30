/**
 * Installs a progressive-enhancement roving tabindex + Arrow/Home/End navigation
 * handler on a `role="toolbar"` element ONLY when native `focusgroup` is unsupported.
 */
export function attachToolbarRovingFocusFallback(bar: HTMLElement | null): () => void {
  if (!bar) return () => {};
  if (typeof HTMLElement !== 'undefined' && 'focusGroup' in HTMLElement.prototype) {
    return () => {};
  }

  const getVisibleControls = () =>
    Array.from(bar.querySelectorAll<HTMLButtonElement>('button')).filter(
      el => el.offsetParent !== null && !el.disabled && el.getAttribute('aria-disabled') !== 'true'
    );

  const syncInitialTabStops = () => {
    const items = getVisibleControls();
    const hasZero = items.some((el, idx) => el.tabIndex === 0 && idx > 0);
    if (!hasZero && items.length > 0) {
      items.forEach((b, i) => {
        b.tabIndex = i === 0 ? 0 : -1;
      });
    }
  };
  syncInitialTabStops();

  const handleFocusIn = (e: FocusEvent) => {
    const target = e.target as HTMLElement;
    const items = getVisibleControls();
    if (target instanceof HTMLButtonElement && items.includes(target)) {
      items.forEach(b => {
        b.tabIndex = b === target ? 0 : -1;
      });
    }
  };

  const handleToolbarKeyDown = (e: KeyboardEvent) => {
    const vertical = bar.getAttribute('aria-orientation') === 'vertical';
    const handledKeys = vertical ? ['ArrowDown', 'ArrowUp', 'Home', 'End'] : ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!handledKeys.includes(e.key)) return;

    const items = getVisibleControls();
    if (items.length === 0) return;
    const currentIdx = items.indexOf(document.activeElement as HTMLButtonElement);
    if (currentIdx === -1) return;

    const rtl = !vertical && getComputedStyle(bar).direction === 'rtl';
    const step = rtl ? -1 : 1;
    let nextIdx = currentIdx;
    if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = items.length - 1;
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (currentIdx + step + items.length) % items.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (currentIdx - step + items.length) % items.length;

    e.preventDefault();
    items[nextIdx].focus();
  };

  bar.addEventListener('focusin', handleFocusIn);
  bar.addEventListener('keydown', handleToolbarKeyDown);
  return () => {
    bar.removeEventListener('focusin', handleFocusIn);
    bar.removeEventListener('keydown', handleToolbarKeyDown);
  };
}
