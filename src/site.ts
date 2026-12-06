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

function updateTitle(): void {
  const page = document.body.dataset.page ?? 'home';
  document.title = t(`meta.${page}.title`);
}

initI18n();
updateTitle();
setupTheme();
setupLanguage();
onLanguageChange(updateTitle);
