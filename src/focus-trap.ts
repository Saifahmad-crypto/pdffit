const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

let activeTraps = 0;
let site: HTMLElement | null = null;

function focusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => element.getClientRects().length > 0,
  );
}

export interface FocusTrap {
  activate: () => void;
  deactivate: () => void;
}

/**
 * Keeps Tab focus inside a modal dialog and makes the rest of the page inert
 * while it is open. Restores focus to the previously focused element on close.
 */
export function createFocusTrap(container: HTMLElement): FocusTrap {
  let active = false;
  let previous: HTMLElement | null = null;

  const onKeydown = (event: KeyboardEvent) => {
    if (!active || event.key !== 'Tab') return;
    const items = focusableElements(container);
    if (!items.length) {
      event.preventDefault();
      container.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const current = document.activeElement as HTMLElement | null;

    if (!current || !container.contains(current)) {
      event.preventDefault();
      first.focus();
      return;
    }
    if (event.shiftKey && current === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && current === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return {
    activate() {
      if (active) return;
      active = true;
      previous = document.activeElement as HTMLElement | null;
      document.addEventListener('keydown', onKeydown, true);

      if (activeTraps++ === 0) {
        site ??= document.querySelector<HTMLElement>('.site');
        site?.setAttribute('inert', '');
        site?.setAttribute('aria-hidden', 'true');
      }
    },
    deactivate() {
      if (!active) return;
      active = false;
      document.removeEventListener('keydown', onKeydown, true);

      if (--activeTraps === 0) {
        site?.removeAttribute('inert');
        site?.removeAttribute('aria-hidden');
      }

      if (previous && document.contains(previous)) previous.focus();
      previous = null;
    },
  };
}
