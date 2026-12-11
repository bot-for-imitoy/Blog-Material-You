/**
 * site-config.ts — the single site configuration file.
 *
 * Like Hexo's `_config.yml`, everything a site owner is expected to change lives
 * in **one tracked YAML file at the repository root**: `_config.yml`.
 * Site identity, appearance, the navigation menu, feature toggles, list
 * lengths and any UI-string overrides all come from there. The TypeScript in
 * this module only supplies the *defaults* used when a key is absent, so a
 * partial (or even missing) config file still boots.
 *
 * What deliberately does NOT live here:
 *   - secrets and deployment specifics (port, bind address, session secret,
 *     admin bootstrap, S3 credentials). Those stay environment variables
 *     (`.env` / `BMY_*`), because they differ per deployment and must never be
 *     committed. See `.env.example`.
 *
 * The file is read with an mtime cache, so editing `_config.yml` takes effect
 * on the next request without restarting the server.
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { buildColorScheme, type ColorScheme } from './lib/color-scheme.ts';
import {
  DEFAULT_UI_LANGUAGE,
  UI_LANGUAGES,
  UI_STRINGS,
  UI_STRINGS_EN,
  uiCatalog,
  resolveUiLanguage,
  type UiLanguage,
} from './lib/ui-strings.ts';
import type { ContentLanguage } from './lib/locale.ts';
import { CONFIG_MASTER_FILE, ROOT, SITE_URL } from './paths.ts';

/** One sidebar / navigation entry. */
export interface MenuItem {
  /**
   * The label. Three forms are accepted in `_config.yml`:
   *   text: nav_home                       → a catalog key, translated per language
   *   text: 首页                            → a literal, identical in every language
   *   text: { en: Home, zh: 首页 }          → one literal per language
   * `templateGlobals(language)` resolves it, so templates keep reading `text`.
   */
  text: string;
  /** Literal label per language, when the config gave an object. */
  textByLang?: Partial<Record<UiLanguage, string>>;
  icon: string;
  route: string;
  /** Optional UI-string KEY used as the page title for this route. */
  pageTitle?: string;
  /** Optional UI-string KEY used as the page description for this route. */
  pageDesc?: string;
}

export interface SiteFeatures {
  /** Show the comment form and load the comment client on post pages. */
  comments: boolean;
  /** Expose the permission-gated visitor calendar on the status page. */
  calendar: boolean;
  /** Show the app-bar search button and serve `/search/`. */
  search: boolean;
  /** Enable the 2048 easter egg on the about page. */
  easterEgg: boolean;
  /** Serve `/rss.xml`. */
  rss: boolean;
  /** Serve `/sitemap.xml`. */
  sitemap: boolean;
}

/** One entry inside an expanded profile panel. */
export interface ProfileSubItem {
  text: string;
  href: string;
}

/**
 * A bar in the profile card's right-hand column.
 * `action: 'link'` shows a right chevron and navigates; `action: 'expand'`
 * shows a down chevron and opens a panel (extra links, or the music player).
 */
export interface ProfileButton {
  text: string;
  /** Icon key understood by the template: github | blog | more | music | link | mail | rss. */
  icon: string;
  href: string;
  action: 'link' | 'expand';
  items: ProfileSubItem[];
  /** True for the single panel that hosts the music player. */
  music: boolean;
}

export interface ProfileMusic {
  title: string;
  artist: string;
  cover: string;
  /** Direct audio URL, played by a native <audio> element. */
  audio: string;
  /** Embed URL (e.g. NetEase's outchain player); rendered in an <iframe>. */
  embed: string;
}

export interface ProfileSettings {
  enabled: boolean;
  /**
   * Accent colour for the card. Empty string follows the site `theme.color`, so
   * changing the theme colour also re-themes this page.
   */
  accent: string;
  avatar: string;
  greeting: string;
  name: string;
  tagline: string;
  /** Optional background photo. Blurred by CSS; empty uses the built-in night scene. */
  background: string;
  /** Rows of pill badges. */
  tags: string[][];
  buttons: ProfileButton[];
  music: ProfileMusic;
}

export interface SiteSettings {
  // ===== Identity =====
  title: string;
  /** Short tagline shown under the site name in the sidebar. */
  subtitle: string;
  /** Longer description used for the meta description / Open Graph. */
  description: string;
  keywords: string[];
  author: string;
  /**
   * BCP-47 tag of the *content* language: the Markdown bodies are written in it,
   * and it is what a document without `content_en` is assumed to be. Kept as a
   * plain string so an existing `_config.yml` keeps working; `languages` below is
   * the structured form (see `normaliseLanguage`).
   */
  language: string;
  /**
   * Interface and content language settings.
   *
   * `ui` is the fallback the interface uses when the browser offers nothing we
   * ship — English unless the config says otherwise. `available` limits which
   * catalogs the Accept-Language negotiation may pick, so a deployment can pin
   * the interface to one language by narrowing this list. `content` is the
   * default language of article bodies; the English variant is still opt-in per
   * document via `content_en`.
   */
  languages: LanguageSettings;
  /** Canonical base URL (used by canonical tags, sitemap and RSS). */
  url: string;

  // ===== Appearance =====
  avatar: string;
  copyright: string;
  github: string;
  /** Seed colour for mdui's dynamic Material You colour scheme. */
  themeColor: string;

  // ===== Content =====
  menu: MenuItem[];
  features: SiteFeatures;
  excerpt: { length: number; lengthWithCover: number };
  /** Number of posts in the RSS feed. */
  rssLimit: number;

  // ===== Standalone personal card (/profile/) =====
  profile: ProfileSettings;

  // ===== UI strings =====
  /** Overrides merged over the built-in catalogs in `lib/ui-strings.ts`. */
  strings: StringOverrides;
}

/** Interface / content language settings (see `SiteSettings.languages`). */
export interface LanguageSettings {
  /** Fallback interface language when the browser's choice is not available. */
  ui: UiLanguage;
  /** Catalogs the negotiation may choose from. Empty means "everything shipped". */
  available: UiLanguage[];
  /**
   * The language to show when the browser expresses no preference we can serve
   * (French, or no `Accept-Language` at all). English by default. An item only
   * renders in this language when it actually has that version — otherwise the
   * original is used.
   */
  content: ContentLanguage;
  /**
   * The language the Markdown bodies are written in, as a BCP-47 tag. Used for
   * the `lang` attribute of untranslated documents and as the last fallback, so
   * a Chinese original is never mislabelled `lang="en"` just because English is
   * the preferred default.
   */
  original: string;
}

/** UI string overrides from `_config.yml`, applied on top of every catalog. */
export type StringOverrides = Record<string, string>;


/** Default sidebar / navigation menu, mirroring the original site. */
export const DEFAULT_MENU: MenuItem[] = [
  { text: 'nav_home', icon: '/icon/home.svg', route: '/' },
  { text: 'nav_posts', pageTitle: 'page_posts', pageDesc: 'page_posts_desc', icon: '/icon/article.svg', route: '/posts/' },
  { text: 'nav_tags', pageTitle: 'page_tags', pageDesc: 'page_tags_desc', icon: '/icon/tag.svg', route: '/tags/' },
  { text: 'nav_categories', pageTitle: 'page_categories', pageDesc: 'page_categories_desc', icon: '/icon/category.svg', route: '/categories/' },
  { text: 'nav_moments', pageTitle: 'page_moments', pageDesc: 'page_moments_desc', icon: '/icon/chat.svg', route: '/talks/' },
  { text: '关于', icon: '/icon/person.svg', route: '/about/' },
  { text: 'nav_archives', pageTitle: 'page_archives', pageDesc: 'page_archives_desc', icon: '/icon/archive.svg', route: '/archives/' },
  { text: 'nav_friends', pageTitle: 'page_friends', pageDesc: 'page_friends_desc', icon: '/icon/friends.svg', route: '/friends/' },
];

/** The one configuration file. Overridable with BMY_CONFIG_FILE. */
export const CONFIG_FILE = process.env.BMY_CONFIG_FILE
  ? path.resolve(process.env.BMY_CONFIG_FILE)
  : path.join(ROOT, '_config.yml');

/**
 * Default content for the standalone personal card at `/profile/`.
 * These mirror exactly what the site owner asked for, so the page looks right
 * with an empty `_config.yml` and is then editable key by key.
 */
export const DEFAULT_PROFILE: ProfileSettings = {
  enabled: true,
  accent: '',
  avatar: UI_STRINGS_EN.avatar!,
  greeting: 'Hi, I am',
  name: 'Your Name',
  tagline: '这里是我的名片与导航',
  background: '',
  tags: [
    ['摄影', '旅行', '美食'],
    ['编程', '游戏'],
  ],
  buttons: [
    { text: 'Github', icon: 'github', href: 'https://github.com/yourname', action: 'link', items: [], music: false },
    { text: 'Blog', icon: 'blog', href: '/posts/', action: 'link', items: [], music: false },
    {
      text: 'More',
      icon: 'more',
      href: '',
      action: 'expand',
      items: [
        { text: '归档', href: '/archives/' },
        { text: '标签', href: '/tags/' },
        { text: '友链', href: '/friends/' },
        { text: 'RSS', href: '/rss.xml' },
      ],
      music: false,
    },
    { text: 'Music (From NetEase)', icon: 'music', href: '', action: 'expand', items: [], music: true },
  ],
  music: { title: '', artist: '', cover: '', audio: '', embed: '' },
};

/**
 * The tag to report for the site's content language.
 *
 * A legacy `language: ja-JP` string is reported back verbatim (someone may have
 * set a tag we do not translate, and overwriting it would be rude); the
 * structured form reports its `content` language as a proper tag.
 */
function languageTagOf(raw: unknown, languages: LanguageSettings): string {
  // A bare string is the tag the site owner wrote, so it is reported back as-is
  // (it may be a language we do not translate). The structured form reports the
  // language the bodies are actually written in — *not* the display preference,
  // which is now English by default.
  if (typeof raw === 'string' && raw.trim() !== '') return raw.trim();
  return languages.original;
}

/** Coerce one value onto a UI language we ship, or `null` when it is not one. */
function asUiLanguage(value: unknown): UiLanguage | null {
  if (typeof value !== 'string') return null;
  const primary = value.trim().toLowerCase().split('-')[0];
  return (UI_LANGUAGES as readonly string[]).includes(primary) ? (primary as UiLanguage) : null;
}

/** Coerce one value onto a content language, keeping Chinese as the default. */
function asContentLanguage(value: unknown): ContentLanguage | null {
  if (typeof value !== 'string') return null;
  const primary = value.trim().toLowerCase().split('-')[0];
  return primary === 'en' || primary === 'zh' ? primary : null;
}

/**
 * Parse the `language:` key.
 *
 * Two shapes are accepted, because the old one is a plain BCP-47 string that
 * existing `_config.yml` files (and the admin console) already write:
 *
 *   language: zh-CN                       # legacy: content language only
 *   language:                             # structured
 *     ui: en                              # fallback interface language
 *     available: [en, zh]                 # catalogs the browser may choose from
 *     content: zh                         # default language of article bodies
 *
 * A bare string keeps its old meaning (the content language) and gets the
 * documented defaults for the rest, so nothing has to be migrated.
 */
export function parseLanguageConfig(raw: unknown, base: LanguageSettings): LanguageSettings {
  if (typeof raw === 'string') {
    // Legacy `language: zh-CN` described the *bodies*, so it fills `original`;
    // the preference keeps its (now English) default.
    return {
      ui: base.ui,
      available: base.available,
      content: base.content,
      original: raw.trim() !== '' ? raw.trim() : base.original,
    };
  }
  if (!raw || typeof raw !== 'object') return base;
  const node = raw as Record<string, unknown>;

  // An explicit `available` list is honoured, but filtered to languages that
  // actually ship a catalog — listing `fr` would otherwise leave the UI with no
  // text at all. An empty result falls back to everything shipped.
  const requested = Array.isArray(node.available)
    ? node.available.map(asUiLanguage).filter((value): value is UiLanguage => value !== null)
    : [];
  const available = requested.length > 0 ? [...new Set(requested)] : base.available;

  const ui = asUiLanguage(node.ui) ?? base.ui;
  return {
    // Keep the fallback inside `available`, or the negotiation could return a
    // language the config deliberately excluded.
    ui: available.includes(ui) ? ui : available[0]!,
    available,
    content: asContentLanguage(node.content) ?? asContentLanguage(node.default) ?? base.content,
    original:
      typeof node.original === 'string' && node.original.trim() !== ''
        ? node.original.trim()
        : base.original,
  };
}

function defaultSettings(): SiteSettings {
  return {
    title: UI_STRINGS_EN.title!,
    subtitle: UI_STRINGS_EN.desc!,
    description: '暂无简介',
    keywords: [],
    author: '',
    language: 'zh-CN',
    languages: {
      ui: DEFAULT_UI_LANGUAGE,
      available: [...UI_LANGUAGES],
      // English is the default preference: an item with an English version shows
      // it unless the reader explicitly prefers Chinese.
      content: 'en',
      original: 'zh-CN',
    },
    url: SITE_URL,
    avatar: UI_STRINGS_EN.avatar!,
    copyright: UI_STRINGS_EN.copyright!,
    github: 'https://github.com/yourname/blog',
    themeColor: '#ff006a',
    menu: DEFAULT_MENU,
    features: { comments: true, calendar: true, search: true, easterEgg: true, rss: true, sitemap: true },
    excerpt: { length: 200, lengthWithCover: 120 },
    rssLimit: 20,
    profile: DEFAULT_PROFILE,
    strings: {},
  };
}

// ===================== loading =====================

interface ConfigCache {
  mtimeMs: number;
  raw: Record<string, unknown>;
}

let cache: ConfigCache | null = null;

let configCopyDone = false;

/**
 * Copy the master config over the working copy when the master is newer.
 *
 * `config.yml` is the tracked, human-edited source of truth; `_config.yml` is
 * the runtime working copy that the admin console writes to. Before the first
 * read, a newer (or first-time) master is copied over the working copy — so
 * committing a new `config.yml` and restarting updates the site — while later
 * admin edits to `_config.yml` survive restarts (the working copy then has the
 * newer mtime). Set `BMY_CONFIG_MASTER` to relocate the master file, or delete
 * it to manage `_config.yml` directly as before.
 */
export function ensureConfigWorkingCopy(): void {
  if (configCopyDone) return;
  configCopyDone = true;
  try {
    if (!fs.existsSync(CONFIG_MASTER_FILE)) return;
    const masterMtime = fs.statSync(CONFIG_MASTER_FILE).mtimeMs;
    let workingMtime = -1;
    try {
      workingMtime = fs.statSync(CONFIG_FILE).mtimeMs;
    } catch {
      /* missing working copy — copy below */
    }
    if (workingMtime >= masterMtime) return;
    fs.copyFileSync(CONFIG_MASTER_FILE, CONFIG_FILE);
    console.log(`[config] ${path.basename(CONFIG_MASTER_FILE)} is newer — copied to ${path.basename(CONFIG_FILE)}`);
  } catch (err) {
    // A failed copy must never prevent boot: the existing working copy (or the
    // built-in defaults) still applies.
    console.warn('[config] could not sync the master config:', (err as Error).message);
  }
}

/**
 * Read `_config.yml`. A missing file is not an error — the built-in defaults
 * take over, which keeps `npm start` working on a bare checkout.
 */
function readConfigFile(): Record<string, unknown> {
  ensureConfigWorkingCopy();

  let stat: fs.Stats;
  try {
    stat = fs.statSync(CONFIG_FILE);
  } catch {
    cache = null;
    return {};
  }

  if (cache && cache.mtimeMs === stat.mtimeMs) return cache.raw;

  try {
    const parsed = yaml.load(fs.readFileSync(CONFIG_FILE, 'utf8'), { filename: CONFIG_FILE });
    const raw = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
    cache = { mtimeMs: stat.mtimeMs, raw };
    return raw;
  } catch (err) {
    // A broken config must be loud but must not take the site down: fall back
    // to defaults so the operator can still reach the admin and fix the file.
    // The failure is cached against the file's mtime so a broken file logs once
    // per edit instead of once per request.
    console.error(`[config] failed to parse ${CONFIG_FILE}: ${(err as Error).message}`);
    console.error('[config] falling back to built-in defaults until the file changes');
    cache = { mtimeMs: stat.mtimeMs, raw: {} };
    return {};
  }
}

/** Coerce a YAML scalar to a trimmed string. */
function text(value: unknown, fallback: string): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return fallback;
}

function bool(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lowered = value.toLowerCase();
    if (['true', 'yes', 'on', '1'].includes(lowered)) return true;
    if (['false', 'no', 'off', '0'].includes(lowered)) return false;
  }
  return fallback;
}

function wholeNumber(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(Math.trunc(parsed), min), max);
}

function stringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((v) => text(v, '')).filter((v) => v !== '');
  if (typeof value === 'string' && value.trim() !== '') {
    return value.split(',').map((v) => v.trim()).filter(Boolean);
  }
  return [];
}

/** Normalise one menu entry; invalid entries are dropped rather than throwing. */
function toMenuItem(raw: unknown): MenuItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const entry = raw as Record<string, unknown>;
  const route = text(entry.route, '');
  // `text` may be a catalog key, a literal, or `{ en, zh }`. Store whatever was
  // given; the language-specific resolution happens per render.
  const rawText = entry.text;
  const byLang: Partial<Record<UiLanguage, string>> = {};
  if (rawText && typeof rawText === 'object' && !Array.isArray(rawText)) {
    for (const language of UI_LANGUAGES) {
      const value = (rawText as Record<string, unknown>)[language];
      if (typeof value === 'string' && value !== '') byLang[language] = value;
    }
  }
  const label = typeof rawText === 'string' ? rawText.trim() : Object.values(byLang)[0] ?? '';
  if (route === '' || label === '') return null;
  const item: MenuItem = {
    text: label,
    icon: text(entry.icon, '/icon/article.svg'),
    route,
  };
  if (Object.keys(byLang).length > 0) item.textByLang = byLang;
  const pageTitle = text(entry.pageTitle ?? entry.page_title, '');
  if (pageTitle) item.pageTitle = pageTitle;
  const pageDesc = text(entry.pageDesc ?? entry.page_desc, '');
  if (pageDesc) item.pageDesc = pageDesc;
  return item;
}

function toMenu(value: unknown, fallback: MenuItem[]): MenuItem[] {
  if (!Array.isArray(value)) return fallback;
  const items = value.map(toMenuItem).filter((item): item is MenuItem => item !== null);
  return items.length > 0 ? items : fallback;
}

/** Normalise one profile bar; entries without a label are dropped. */
function toProfileButton(raw: unknown): ProfileButton | null {
  if (!raw || typeof raw !== 'object') return null;
  const entry = raw as Record<string, unknown>;
  const label = text(entry.text, '');
  if (label === '') return null;

  const action: 'link' | 'expand' =
    text(entry.action, 'link').toLowerCase() === 'expand' ? 'expand' : 'link';

  const items: ProfileSubItem[] = Array.isArray(entry.items)
    ? entry.items
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const sub = item as Record<string, unknown>;
          const subText = text(sub.text, '');
          const subHref = text(sub.href, '');
          return subText !== '' ? { text: subText, href: subHref } : null;
        })
        .filter((item): item is ProfileSubItem => item !== null)
    : [];

  return {
    text: label,
    icon: text(entry.icon, 'link').toLowerCase(),
    href: text(entry.href, ''),
    action,
    items,
    music: bool(entry.music, false),
  };
}

/** Rows of pill badges; a flat list is wrapped into a single row. */
function toTagRows(value: unknown, fallback: string[][]): string[][] {
  if (!Array.isArray(value)) return fallback;
  const rows: string[][] = [];
  for (const row of value) {
    if (Array.isArray(row)) {
      const items = row.map((item) => text(item, '')).filter((item) => item !== '');
      if (items.length > 0) rows.push(items);
    } else {
      // A flat `tags: [a, b]` list is treated as one row.
      const single = text(row, '');
      if (single !== '') rows.push([single]);
    }
  }
  return rows.length > 0 ? rows : fallback;
}

function normaliseProfile(raw: Record<string, unknown>, base: ProfileSettings): ProfileSettings {
  const musicRaw = (raw.music && typeof raw.music === 'object' ? raw.music : {}) as Record<string, unknown>;
  const buttons = Array.isArray(raw.buttons)
    ? raw.buttons.map(toProfileButton).filter((button): button is ProfileButton => button !== null)
    : [];
  return {
    enabled: bool(raw.enabled, base.enabled),
    accent: text(raw.accent, base.accent),
    avatar: text(raw.avatar, base.avatar),
    greeting: text(raw.greeting, base.greeting),
    name: text(raw.name, base.name),
    tagline: text(raw.tagline, base.tagline),
    background: text(raw.background, base.background),
    tags: toTagRows(raw.tags, base.tags),
    buttons: buttons.length > 0 ? buttons : base.buttons,
    music: {
      title: text(musicRaw.title, base.music.title),
      artist: text(musicRaw.artist, base.music.artist),
      cover: text(musicRaw.cover, base.music.cover),
      audio: text(musicRaw.audio, base.music.audio),
      embed: text(musicRaw.embed, base.music.embed),
    },
  };
}

/** Merge the YAML file over the defaults. */
function normalise(raw: Record<string, unknown>): SiteSettings {
  const base = defaultSettings();

  const theme = (raw.theme && typeof raw.theme === 'object' ? raw.theme : {}) as Record<string, unknown>;
  const features = (raw.features && typeof raw.features === 'object' ? raw.features : {}) as Record<string, unknown>;
  const excerpt = (raw.excerpt && typeof raw.excerpt === 'object' ? raw.excerpt : {}) as Record<string, unknown>;
  const strings = (raw.strings && typeof raw.strings === 'object' ? raw.strings : {}) as Record<string, unknown>;
  const profile = (raw.profile && typeof raw.profile === 'object' ? raw.profile : {}) as Record<string, unknown>;

  const subtitle = text(raw.subtitle ?? raw.desc, base.subtitle);
  // `language:` accepts a legacy BCP-47 string or the structured form; both end
  // up here so `settings.language` stays a tag whatever the shape was.
  const language = parseLanguageConfig(raw.language, base.languages);
  return {
    title: text(raw.title, base.title),
    subtitle,
    // Fall back to the subtitle so a site that only sets one of them still gets
    // a sensible meta description.
    description: text(raw.description, subtitle),
    keywords: stringList(raw.keywords),
    author: text(raw.author, base.author),
    language: languageTagOf(raw.language, language),
    languages: language,
    // The canonical URL is the one setting that a deployment may need to
    // override without editing a tracked file (e.g. a container behind a
    // different hostname), so an explicitly set BMY_SITE_URL wins over the
    // YAML value. Everything else is file-first.
    url: SITE_URL !== '' ? SITE_URL : text(raw.url, base.url),
    avatar: text(raw.avatar, base.avatar),
    copyright: text(raw.copyright, base.copyright),
    github: text(raw.github, base.github),
    themeColor: text(theme.color ?? raw.themeColor, base.themeColor),
    menu: toMenu(raw.menu, base.menu),
    features: {
      comments: bool(features.comments, base.features.comments),
      calendar: bool(features.calendar, base.features.calendar),
      search: bool(features.search, base.features.search),
      easterEgg: bool(features.easterEgg ?? features.easter_egg, base.features.easterEgg),
      rss: bool(features.rss, base.features.rss),
      sitemap: bool(features.sitemap, base.features.sitemap),
    },
    excerpt: {
      length: wholeNumber(excerpt.length, base.excerpt.length, 1, 5000),
      lengthWithCover: wholeNumber(excerpt.lengthWithCover, base.excerpt.lengthWithCover, 1, 5000),
    },
    rssLimit: wholeNumber(raw.rssLimit, base.rssLimit, 1, 200),
    profile: normaliseProfile(profile, base.profile),
    // Only string values are accepted, so a stray nested object cannot leak into
    // a template as "[object Object]".
    strings: Object.fromEntries(
      Object.entries(strings)
        .filter(([, value]) => typeof value === 'string' || typeof value === 'number')
        .map(([key, value]) => [key, String(value)]),
    ),
  };
}

/**
 * The label a menu entry shows in a given language.
 *
 * Precedence: an explicit per-language literal from the config, then the entry's
 * `text` interpreted as a catalog key, then the literal as written. The catalog
 * step is what lets `text: nav_home` follow the interface language while a
 * hand-written `text: 关于我` stays exactly as the owner wrote it.
 */
export function menuLabel(item: MenuItem, language: UiLanguage): string {
  const explicit = item.textByLang?.[language];
  if (explicit !== undefined) return explicit;
  if (item.textByLang) {
    // Object form without this language: prefer the fallback language, else the
    // first one given, rather than showing nothing.
    return item.textByLang[DEFAULT_UI_LANGUAGE] ?? item.text;
  }
  const fromCatalog = UI_STRINGS[language]?.[item.text] ?? UI_STRINGS_EN[item.text];
  return fromCatalog ?? item.text;
}

/**
 * The interface language a request should be rendered in.
 *
 * One helper so the public site, the admin console and the profile card cannot
 * drift apart: they all read `languages.ui` / `languages.available` from the same
 * config and the same `Accept-Language` header.
 */
export function requestLanguage(header: string | undefined | null): UiLanguage {
  const { languages } = getSiteSettings();
  return resolveUiLanguage(header, languages.ui, languages.available);
}

/** Current site settings (cached per `_config.yml` mtime). */
export function getSiteSettings(): SiteSettings {
  return normalise(readConfigFile());
}

/** Drop the config cache (used after an external write, and by tests). */
export function invalidateConfig(): void {
  cache = null;
}

/**
 * Resolve a UI string key: `_config.yml` overrides win over the built-in
 * dictionary, and an unknown key returns itself so a typo is visible rather
 * than blank.
 */
export function t(key: string, language: UiLanguage = DEFAULT_UI_LANGUAGE): string {
  const settings = getSiteSettings();
  return (
    settings.strings[key] ??
    UI_STRINGS[language]?.[key] ??
    UI_STRINGS_EN[key] ??
    key
  );
}

/** Everything the templates need, assembled once per render. */
export interface TemplateGlobals {
  site: {
    title: string;
    subtitle: string;
    description: string;
    keywords: string[];
    author: string;
    language: string;
    url: string;
    avatar: string;
    copyright: string;
    github: string;
    themeColor: string;
  };
  menu: MenuItem[];
  features: SiteFeatures;
  /** Content for the standalone personal card at `/profile/`. */
  profile: ProfileSettings;
  /**
   * Material You palette generated from `theme.color`, plus the class that
   * applies it. Rendered server-side so pages are correctly themed on first
   * paint and without JavaScript.
   */
  colorScheme: ColorScheme;
  t: (key: string) => string;
  /** The catalog in play, already merged with `strings:` overrides. */
  strings: Record<string, string>;
  /** The interface language this render was assembled for. */
  language: UiLanguage;
}

export function templateGlobals(language: UiLanguage = DEFAULT_UI_LANGUAGE): TemplateGlobals {
  const settings = getSiteSettings();
  return {
    site: {
      title: settings.title,
      subtitle: settings.subtitle,
      description: settings.description,
      keywords: settings.keywords,
      author: settings.author,
      language: settings.language,
      url: settings.url,
      avatar: settings.avatar,
      copyright: settings.copyright,
      github: settings.github,
      themeColor: settings.themeColor,
    },
    menu: settings.menu.map((item) => ({
      ...item,
      text: menuLabel(item, language),
    })),
    features: settings.features,
    profile: settings.profile,
    colorScheme: buildColorScheme(settings.themeColor),
    // Bound to the negotiated language: templates call `t('key')` and never have
    // to know which catalog is in play.
    t: (key: string) => t(key, language),
    strings: uiCatalog(language, settings.strings),
    language,
  };
}

/**
 * Public representation for `/api/site`.
 * Deliberately contains no credential material (the original `/api/config`
 * leaked `session_secret`, `admin_user` and `admin_pass`).
 */
export function publicSiteConfig(): Record<string, unknown> {
  const settings = getSiteSettings();
  return {
    title: settings.title,
    subtitle: settings.subtitle,
    description: settings.description,
    keywords: settings.keywords,
    author: settings.author,
    language: settings.language,
    url: settings.url,
    avatar: settings.avatar,
    copyright: settings.copyright,
    github: settings.github,
    themeColor: settings.themeColor,
    menu: settings.menu,
    features: settings.features,
    excerpt: settings.excerpt,
    rssLimit: settings.rssLimit,
    profile: settings.profile,
    strings: uiCatalog(settings.languages.ui, settings.strings),
  };
}
