import './styles.css';
import { LANGUAGES, getLang, initI18n, onLanguageChange, setLang, t } from './i18n';
import type { LangCode } from './i18n';

function isDark(): boolean {
  return document.documentElement.dataset.theme === 'dark';
}

function updateThemeLabel(): void {
  const toggle = document.getElementById('theme-toggle');
  if (!toggle) return;
  toggle.setAttribute('aria-label', isDark() ? t('theme.toLight') : t('theme.toDark'));
  toggle.setAttribute('aria-pressed', String(isDark()));
}

function updateThemeColor(): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = isDark() ? '#0a0a0a' : '#fafafa';
}

function setupTheme(): void {
  const toggle = document.getElementById('theme-toggle');
  updateThemeLabel();
  updateThemeColor();
  toggle?.addEventListener('click', () => {
    const next = isDark() ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('pdffit-theme', next);
    } catch {
      // Storage can be unavailable (for example in strict private modes).
    }
    updateThemeLabel();
    updateThemeColor();
  });
}

function setupLanguage(): void {
  const select = document.getElementById('lang-select') as HTMLSelectElement | null;
  if (!select) return;
  for (const language of LANGUAGES) {
    const option = document.createElement('option');
    option.value = language.code;
    option.textContent = language.label;
    select.append(option);
  }
  select.value = getLang();
  select.addEventListener('change', () => setLang(select.value as LangCode));
  onLanguageChange(() => {
    select.value = getLang();
    updateThemeLabel();
  });
}

function setupDropdowns(): void {
  const dropdowns = Array.from(document.querySelectorAll<HTMLElement>('.nav-dropdown'));
  if (!dropdowns.length) return;

  const closeAll = (except?: HTMLElement) => {
    for (const dropdown of dropdowns) {
      if (dropdown === except) continue;
      dropdown.querySelector('.nav-dropdown-menu')?.classList.remove('show');
      dropdown.querySelector('.nav-dropdown-trigger')?.setAttribute('aria-expanded', 'false');
    }
  };

  for (const dropdown of dropdowns) {
    const trigger = dropdown.querySelector<HTMLElement>('.nav-dropdown-trigger');
    const menu = dropdown.querySelector<HTMLElement>('.nav-dropdown-menu');
    if (!trigger || !menu) continue;

    const hoverQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    let closeTimer: number | undefined;
    let openedByHover = false;

    trigger.addEventListener('click', (event) => {
      event.stopPropagation();
      // A mouse click right after hover-opening should keep the menu open.
      if (openedByHover && menu.classList.contains('show')) {
        openedByHover = false;
        return;
      }
      const willOpen = !menu.classList.contains('show');
      closeAll(dropdown);
      menu.classList.toggle('show', willOpen);
      trigger.setAttribute('aria-expanded', String(willOpen));
    });

    menu.addEventListener('click', (event) => {
      if ((event.target as HTMLElement).closest('.nav-dropdown-item')) {
        closeAll();
      }
    });

    // Open on hover for mouse users so the menu is discoverable without a click.
    dropdown.addEventListener('mouseenter', () => {
      if (!hoverQuery.matches) return;
      if (closeTimer !== undefined) {
        window.clearTimeout(closeTimer);
        closeTimer = undefined;
      }
      closeAll(dropdown);
      menu.classList.add('show');
      trigger.setAttribute('aria-expanded', 'true');
      openedByHover = true;
    });

    dropdown.addEventListener('mouseleave', () => {
      if (!hoverQuery.matches) return;
      openedByHover = false;
      closeTimer = window.setTimeout(() => {
        menu.classList.remove('show');
        trigger.setAttribute('aria-expanded', 'false');
        closeTimer = undefined;
      }, 120);
    });
  }

  document.addEventListener('click', (event) => {
    const target = event.target as Node;
    if (!dropdowns.some((dropdown) => dropdown.contains(target))) {
      closeAll();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeAll();
  });
}

function updateTitle(): void {
  const page = document.body.dataset.page ?? 'home';
  document.title = t(`meta.${page}.title`);
}

function registerServiceWorker(): void {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register('./sw.js').catch(() => {
        // Registration can fail in restricted contexts; ignore silently.
      });
    });
  }
}

initI18n();
updateTitle();
setupTheme();
setupLanguage();
setupDropdowns();
registerServiceWorker();
onLanguageChange(updateTitle);
