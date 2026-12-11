/**
 * locale.ts — Content language negotiation.
 *
 * The site stores two languages per document: the Markdown body is the default
 * language (`language:` in `_config.yml`, Chinese by default) and the optional
 * `content_en` / `title_en` frontmatter carries the English variant. Which one a
 * reader gets is decided here, from the `Accept-Language` header.
 *
 * Deliberately no cookie and no URL prefix:
 *   - a cookie would need a UI control to switch, and would then be wrong on a
 *     shared device;
 *   - a `/en/…` prefix doubles every route and every canonical URL.
 * The header is what "system language is English" actually means on the wire,
 * and its absence (curl, most crawlers) falls back to the site's own language so
 * indexing stays stable and canonical URLs never flip.
 *
 * Keep this module pure: it is the only place that decides a language, so the
 * routes stay declarative and the rule can be unit-tested without Express.
 */

/** A language this site can render a document body in. */
export type ContentLanguage = 'zh' | 'en';

/** Just enough of a document to decide whether an English variant exists. */
export interface Translatable {
  title: string;
  titleEn: string;
  content: string;
  contentEn: string;
}

/**
 * Parse an `Accept-Language` header into language tags, best first.
 *
 * Handles the shapes that actually show up in the wild:
 *   `en-US,en;q=0.9,zh-CN;q=0.8`  → ['en-us', 'en', 'zh-cn']
 *   `zh-CN,zh;q=0.9,en;q=0.8`     → ['zh-cn', 'zh', 'en']
 *   `*`                            → [] (no opinion)
 *   missing / empty                → []
 *
 * A tag with `q=0` means "explicitly not acceptable", so it is dropped rather
 * than treated as a low-priority preference.
 */
export function parseAcceptLanguage(header: string | undefined | null): string[] {
  if (!header) return [];
  const entries: Array<{ tag: string; q: number }> = [];
  for (const part of String(header).split(',')) {
    const [rawTag, ...params] = part.trim().split(';');
    const tag = (rawTag || '').trim().toLowerCase();
    if (!tag || tag === '*') continue;
    let q = 1;
    for (const param of params) {
      const match = param.trim().match(/^q=([0-9.]+)$/i);
      if (match?.[1]) {
        const parsed = Number.parseFloat(match[1]);
        if (Number.isFinite(parsed)) q = parsed;
      }
    }
    if (q <= 0) continue;
    entries.push({ tag, q });
  }
  // Stable sort keeps the header's own order for equal q-values, which is what
  // the spec means by "order of preference".
  entries.sort((a, b) => b.q - a.q);
  return entries.map((entry) => entry.tag);
}

/** Map a concrete tag (`en-US`, `zh-Hans-CN`) onto a language we can render. */
function supportedLanguage(tag: string): ContentLanguage | null {
  const primary = tag.split('-')[0];
  if (primary === 'en') return 'en';
  if (primary === 'zh') return 'zh';
  return null;
}

/**
 * Resolve the language a document body should be rendered in.
 *
 * `fallback` is the site's own `language:` setting, used when the header is
 * missing or expresses no preference among the languages we support. That is
 * what keeps `curl` and crawler requests on the canonical language.
 */
export function resolveLanguage(
  header: string | undefined | null,
  fallback: ContentLanguage = 'zh',
): ContentLanguage {
  for (const tag of parseAcceptLanguage(header)) {
    const language = supportedLanguage(tag);
    if (language) return language;
  }
  return fallback;
}

/**
 * The language a document body should be rendered in, given what the reader
 * prefers and whether an English translation exists.
 *
 * The rules, in order:
 *   1. the reader prefers Chinese (and we have it)      → Chinese, the original;
 *   2. the reader prefers English and a translation     → English;
 *   3. the reader prefers a language we do not publish  → the translation, if
 *      there is one, because a language they did not ask for but can probably
 *      read beats one they cannot;
 *   4. otherwise                                        → the fallback (Chinese),
 *      which is also what a request with no `Accept-Language` gets, so crawlers
 *      and the static build stay on the original.
 *
 * Rule 3 is the case worth spelling out: a French reader gets the English
 * article when one exists and the Chinese original when it does not — while the
 * *interface* is English in both cases.
 */
export function resolveContentLanguage(
  header: string | undefined | null,
  hasEnglish: boolean,
  fallback: ContentLanguage = 'zh',
): ContentLanguage {
  const tags = parseAcceptLanguage(header);
  for (const tag of tags) {
    const language = supportedLanguage(tag);
    if (language === 'zh') return 'zh';
    if (language === 'en') return hasEnglish ? 'en' : 'zh';
  }
  // No supported language in the header at all. An empty header means "no
  // opinion" (curl, crawlers) rather than "some other language", so those stay
  // on the fallback.
  if (tags.length > 0 && hasEnglish) return 'en';
  return fallback;
}

/**
 * The English variant of a document, or `null` when there is none.
 *
 * "Has an English version" means **the body exists**: `content_en` non-empty
 * after trimming. A title alone is not a version — rendering an English heading
 * above a Chinese article is worse for the reader than showing it all in
 * Chinese, and that is the fallback. When the body exists but `title_en` does
 * not, the Chinese title is reused, because the article is still readable.
 */
export function englishVariant(document: Translatable): { title: string; content: string } | null {
  const content = document.contentEn.trim();
  if (content === '') return null;
  return {
    title: document.titleEn.trim() || document.title,
    content: document.contentEn,
  };
}
