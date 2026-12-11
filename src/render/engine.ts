/**
 * engine.ts — EJS rendering for the server-rendered site.
 *
 * The original implementation shipped an empty SPA shell for every URL and
 * filled it with a client-side `fetch` of an HTML fragment, which meant
 * crawlers (and no-JS readers) saw nothing. Every route now returns a complete
 * document: a page view rendered into a layout.
 *
 * Templates receive a consistent set of globals and helpers so the views stay
 * declarative and no template has to re-implement escaping or date handling.
 */
import path from 'node:path';
import ejs from 'ejs';
import { VIEWS_DIR } from '../paths.ts';
import { escapeHtml, formatDate, formatDateTime, truncate } from '../lib/text.ts';
import { getSiteSettings, t as translate, templateGlobals } from '../site-config.ts';
import { DEFAULT_UI_LANGUAGE, UI_LANGUAGE_TAGS, type UiLanguage } from '../lib/ui-strings.ts';
import { renderMarkdown } from '../lib/markdown.ts';
import { VERSION } from '../version.ts';
import { type MediaOptions, mediaSrcset, mediaUrl } from '../media/resize.ts';

/** Helpers injected into every template. */
export interface TemplateHelpers {
  /** HTML-escape a value. */
  h: (value: unknown) => string;
  /** Normalise a date to YYYY-MM-DD. */
  formatDate: (value: unknown) => string;
  /** Format a unix timestamp as YYYY-MM-DD HH:mm. */
  formatDateTime: (value: number) => string;
  /** UTF-8-safe truncation. */
  truncate: (value: unknown, max: number) => string;
  /** Percent-encode a path segment. */
  urlEncode: (value: unknown) => string;
  /** Render Markdown to HTML (trusted, admin-authored content). */
  md: (source: unknown) => string;
  /** Resolve a UI string key. */
  t: (key: string) => string;
  /** Whether a menu route should be highlighted for the current path. */
  isActiveNav: (route: string, currentPath: string) => boolean;
  /**
   * Rewrite an image URL to a server-side resize of the requested size. Remote
   * URLs and `data:` URIs pass through untouched, so any image can be handed to
   * it without checking first.
   */
  mediaUrl: (src: unknown, options?: MediaOptions) => string;
  /** The `srcset` counterpart of `mediaUrl`; empty for non-local images. */
  mediaSrcset: (src: unknown, widths?: readonly number[], options?: MediaOptions) => string;
}

export interface PageSeo {
  title: string;
  desc: string;
  canonical: string;
  /** Absolute canonical URL when the site URL is configured. */
  canonicalUrl: string;
}

export interface RenderData {
  [key: string]: unknown;
  seo?: PageSeo;
  /** Interface language for this render; defaults to English. */
  language?: UiLanguage;
  currentPath?: string;
  /** Extra stylesheet hrefs for this page. An object form allows a `media` query. */
  styles?: Array<string | { href: string; media?: string }>;
  /** Extra page-level ES module hrefs for this page. */
  pageScripts?: string[];
  /** Extra <head> markup (e.g. RSS autodiscovery). */
  headExtra?: string;
  bodyClass?: string;
}

/**
 * Sidebar highlighting. A few menu entries own more than one URL prefix — for
 * example `/posts/` also covers individual `/post/<slug>` pages, and `/about/`
 * also covers `/pages/about/`.
 */
function isActiveNav(route: string, currentPath: string): boolean {
  const current = currentPath || '/';
  switch (route) {
    case '/':
      return current === '/' || current === '';
    case '/posts/':
      return current.startsWith('/posts') || current.startsWith('/post/');
    case '/tags/':
      return current.startsWith('/tags');
    case '/categories/':
      return current.startsWith('/categories');
    case '/archives/':
      return current.startsWith('/archives');
    case '/talks/':
      return current.startsWith('/talks');
    case '/friends/':
      return current.startsWith('/friends');
    case '/about/':
      return current.startsWith('/about') || current.startsWith('/pages/about');
    default:
      return current === route;
  }
}

/**
 * Helpers for one render.
 *
 * Built per render rather than once, because `t` has to be bound to the language
 * this page is served in — a module-level `t` would always use the default
 * catalog and every Chinese page would quietly render English.
 */
function helpersFor(language: UiLanguage): TemplateHelpers {
  return {
    h: escapeHtml,
    formatDate,
    formatDateTime,
    truncate,
    urlEncode: (value) => encodeURIComponent(String(value ?? '')),
    md: (source) => renderMarkdown(source, true).html,
    t: (key) => translate(key, language),
    isActiveNav,
    mediaUrl,
    mediaSrcset,
  };
}

/** Render data defaults shared by both entry points. */
function renderDefaults(language: UiLanguage): Record<string, unknown> {
  return {
    currentPath: '/',
    styles: [],
    pageScripts: [],
    // Cache-busting token for /css and /fonts links (see layouts/public.ejs).
    // Those are served `immutable` for 7–30 days, so a release has to change the
    // URL or returning visitors keep the old stylesheet forever.
    assetVersion: VERSION,
    // `<html lang>` describes the interface (which is what most of the document
    // is); the article body carries its own `lang` so it stays correct when the
    // two differ — an English interface can hold a Chinese article.
    htmlLang: UI_LANGUAGE_TAGS[language],
    contentLang: getSiteSettings().language,
    headExtra: '',
    bodyClass: '',
  };
}

let cachedOptions: ejs.Options | null = null;

function options(): ejs.Options {
  cachedOptions ??= {
    root: VIEWS_DIR,
    views: [VIEWS_DIR],
    cache: process.env.NODE_ENV === 'production',
  };
  return cachedOptions;
}

/** Render a single template file to a string. */
export async function renderView(view: string, data: RenderData = {}): Promise<string> {
  const file = path.join(VIEWS_DIR, `${view}.ejs`);
  const language = (data.language as UiLanguage | undefined) ?? DEFAULT_UI_LANGUAGE;
  return ejs.renderFile(
    file,
    {
      ...templateGlobals(language),
      ...helpersFor(language),
      ...renderDefaults(language),
      ...data,
    },
    options(),
  );
}

/**
 * Render a page view and wrap it in a layout.
 * The layout receives the rendered page as `body` (inserted unescaped).
 */
export async function renderPage(
  view: string,
  data: RenderData = {},
  layout = 'layouts/public',
): Promise<string> {
  const body = await renderView(view, data);
  const language = (data.language as UiLanguage | undefined) ?? DEFAULT_UI_LANGUAGE;
  return ejs.renderFile(
    path.join(VIEWS_DIR, `${layout}.ejs`),
    {
      ...templateGlobals(language),
      ...helpersFor(language),
      ...renderDefaults(language),
      ...data,
      body,
    },
    options(),
  );
}

/** Build the SEO block for a route, filling in the canonical URL. */
export function buildSeo(partial: Omit<PageSeo, 'canonicalUrl'>): PageSeo {
  const { site } = templateGlobals();
  const base = site.url.replace(/\/+$/, '');
  return {
    ...partial,
    canonicalUrl: base ? `${base}${partial.canonical}` : partial.canonical,
  };
}
