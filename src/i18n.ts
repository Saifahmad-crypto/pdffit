import en from './i18n/en';
import type { Dict } from './i18n/types';

export type LangCode =
  | 'en'
  | 'hi'
  | 'es'
  | 'fr'
  | 'de'
  | 'pt'
  | 'ar'
  | 'zh'
  | 'ja'
  | 'ko'
  | 'id'
  | 'tr'
  | 'bn'
  | 'mr'
  | 'ta'
  | 'ur';

export interface LanguageMeta {
  code: LangCode;
  label: string;
  dir: 'ltr' | 'rtl';
}

export const LANGUAGES: LanguageMeta[] = [
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'hi', label: 'हिन्दी', dir: 'ltr' },
  { code: 'es', label: 'Español', dir: 'ltr' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
  { code: 'de', label: 'Deutsch', dir: 'ltr' },
  { code: 'pt', label: 'Português', dir: 'ltr' },
  { code: 'ar', label: 'العربية', dir: 'rtl' },
  { code: 'zh', label: '中文', dir: 'ltr' },
  { code: 'ja', label: '日本語', dir: 'ltr' },
  { code: 'ko', label: '한국어', dir: 'ltr' },
  { code: 'id', label: 'Bahasa Indonesia', dir: 'ltr' },
  { code: 'tr', label: 'Türkçe', dir: 'ltr' },
  { code: 'bn', label: 'বাংলা', dir: 'ltr' },
  { code: 'mr', label: 'मराठी', dir: 'ltr' },
  { code: 'ta', label: 'தமிழ்', dir: 'ltr' },
  { code: 'ur', label: 'اردو', dir: 'rtl' },
];

// English ships with the core chunk. Every other language is fetched only when
// it is actually selected, so the default page load stays small.
const DICT_LOADERS: Record<Exclude<LangCode, 'en'>, () => Promise<{ default: Dict }>> = {
  hi: () => import('./i18n/hi'),
  es: () => import('./i18n/es'),
  fr: () => import('./i18n/fr'),
  de: () => import('./i18n/de'),
  pt: () => import('./i18n/pt'),
  ar: () => import('./i18n/ar'),
  zh: () => import('./i18n/zh'),
  ja: () => import('./i18n/ja'),
  ko: () => import('./i18n/ko'),
  id: () => import('./i18n/id'),
  tr: () => import('./i18n/tr'),
  bn: () => import('./i18n/bn'),
  mr: () => import('./i18n/mr'),
  ta: () => import('./i18n/ta'),
  ur: () => import('./i18n/ur'),
};

const DICTIONARIES = new Map<LangCode, Dict>([['en', en]]);
const pending = new Map<LangCode, Promise<void>>();

const STORAGE_KEY = 'pdffit-lang';
const listeners = new Set<() => void>();

function isSupported(base: string): base is LangCode {
  return LANGUAGES.some((language) => language.code === base);
}

function detectLanguage(): LangCode {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && isSupported(stored)) return stored;
  } catch {
    // Storage may be unavailable; fall back to the browser language.
  }
  const candidates = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const base = candidate.toLowerCase().split('-')[0];
    if (isSupported(base)) return base;
  }
  return 'en';
}

let current: LangCode = detectLanguage();

export function getLang(): LangCode {
  return current;
}

export function getLanguageMeta(code: LangCode = current): LanguageMeta {
  return LANGUAGES.find((language) => language.code === code) ?? LANGUAGES[0];
}

export function t(key: string, vars?: Record<string, string | number>): string {
  const raw = DICTIONARIES.get(current)?.[key] ?? en[key] ?? key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

function applyAttributeTranslations(element: HTMLElement, spec: string): void {
  for (const part of spec.split(';')) {
    const [attribute, key] = part.split(':').map((value) => value.trim());
    if (attribute && key) element.setAttribute(attribute, t(key));
  }
}

export function applyTranslations(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((element) => {
    element.textContent = t(element.dataset.i18n ?? '');
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-html]').forEach((element) => {
    element.innerHTML = t(element.dataset.i18nHtml ?? '');
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-attr]').forEach((element) => {
    applyAttributeTranslations(element, element.dataset.i18nAttr ?? '');
  });
}

function applyDocumentLanguage(): void {
  const meta = getLanguageMeta();
  document.documentElement.lang = current;
  document.documentElement.dir = meta.dir;
}

function refresh(): void {
  applyDocumentLanguage();
  applyTranslations(document);
  listeners.forEach((listener) => listener());
}

function loadLanguage(code: LangCode): Promise<void> {
  if (code === 'en' || DICTIONARIES.has(code)) return Promise.resolve();

  const existing = pending.get(code);
  if (existing) return existing;

  const request = DICT_LOADERS[code]()
    .then((module) => {
      DICTIONARIES.set(code, module.default);
    })
    .finally(() => {
      pending.delete(code);
    });

  pending.set(code, request);
  return request;
}

export function setLang(code: LangCode, persist = true): void {
  if (!isSupported(code)) return;
  if (code === current && DICTIONARIES.has(code)) return;

  current = code;
  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // Persisting is best-effort; the choice still applies for this session.
    }
  }

  if (DICTIONARIES.has(code)) {
    refresh();
    return;
  }

  // Keep the UI usable with the English fallback while the language pack loads.
  applyDocumentLanguage();
  void loadLanguage(code).then(
    () => {
      if (current === code) refresh();
    },
    () => {
      // If the chunk fails to load, continue with the English fallback.
      if (current === code) applyDocumentLanguage();
    },
  );
}

export function onLanguageChange(listener: () => void): void {
  listeners.add(listener);
}

export function initI18n(): void {
  applyDocumentLanguage();
  applyTranslations(document);

  if (current !== 'en') {
    void loadLanguage(current).then(
      () => {
        if (current !== 'en') refresh();
      },
      () => {
        // Keep the English fallback when the pack cannot be fetched.
      },
    );
  }
}
