import { createFocusTrap } from './focus-trap';
import { t } from './i18n';

interface PasswordDialog {
  backdrop: HTMLElement;
  input: HTMLInputElement;
  error: HTMLElement;
  fileName: HTMLElement;
  trap: { activate: () => void; deactivate: () => void };
  resolve: ((value: string | null) => void) | null;
  close: (value: string | null) => void;
}

let dialog: PasswordDialog | null = null;

function ensureDialog(): PasswordDialog {
  if (dialog) return dialog;

  const backdrop = document.createElement('div');
  backdrop.className = 'shortcut-backdrop hidden';
  backdrop.innerHTML = `
    <div class="shortcut-dialog password-dialog" role="dialog" aria-modal="true" aria-labelledby="password-title">
      <div class="shortcut-head">
        <h2 id="password-title"></h2>
      </div>
      <p class="password-file"></p>
      <p class="password-hint"></p>
      <form>
        <input class="tool-input password-input" type="password" autocomplete="off" />
        <p class="error hidden" role="alert"></p>
        <div class="password-actions">
          <button class="btn ghost" type="button" data-action="cancel"></button>
          <button class="btn primary" type="submit"></button>
        </div>
      </form>
    </div>`;
  document.body.append(backdrop);

  const input = backdrop.querySelector<HTMLInputElement>('.password-input')!;
  const error = backdrop.querySelector<HTMLElement>('.error')!;
  const fileName = backdrop.querySelector<HTMLElement>('.password-file')!;
  const form = backdrop.querySelector('form')!;
  const cancel = backdrop.querySelector<HTMLButtonElement>('[data-action="cancel"]')!;

  backdrop.querySelector('#password-title')!.textContent = t('password.title');
  backdrop.querySelector('.password-hint')!.textContent = t('password.message');
  input.setAttribute('aria-label', t('password.input'));
  cancel.textContent = t('password.cancel');
  form.querySelector<HTMLButtonElement>('button[type="submit"]')!.textContent = t('password.unlock');

  const trap = createFocusTrap(backdrop);
  const close = (value: string | null) => {
    backdrop.classList.add('hidden');
    document.body.classList.remove('has-dialog');
    trap.deactivate();
    const resolve = dialog?.resolve;
    if (dialog) dialog.resolve = null;
    resolve?.(value);
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!input.value) {
      input.focus();
      return;
    }
    close(input.value);
  });
  cancel.addEventListener('click', () => close(null));
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) close(null);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !backdrop.classList.contains('hidden')) {
      event.preventDefault();
      event.stopPropagation();
      close(null);
    }
  });

  dialog = { backdrop, input, error, fileName, trap, resolve: null, close };
  return dialog;
}

export function isPasswordDialogOpen(): boolean {
  return dialog !== null && !dialog.backdrop.classList.contains('hidden');
}

/**
 * Shows a password prompt and resolves with the entered password, or null when
 * the user cancels. Pass `wrong` to show the incorrect-password message.
 */
export function askPassword(fileName: string, wrong = false): Promise<string | null> {
  const current = ensureDialog();
  current.fileName.textContent = fileName;
  current.error.textContent = wrong ? t('password.wrong') : '';
  current.error.classList.toggle('hidden', !wrong);
  current.input.value = '';
  current.backdrop.classList.remove('hidden');
  document.body.classList.add('has-dialog');
  current.trap.activate();
  current.input.focus();
  return new Promise((resolve) => {
    current.resolve = resolve;
  });
}

export function isPasswordError(error: unknown): boolean {
  return (error as { name?: string })?.name === 'PasswordException';
}

export function isIncorrectPassword(error: unknown): boolean {
  return isPasswordError(error) && (error as { code?: number })?.code === 2;
}
