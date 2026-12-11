/**
 * seo.ts — Per-route <title> / meta description / canonical path.
 *
 * Ported from the original `seo.lua`, with two fixes:
 *  - descriptions are truncated on code-point boundaries (the Lua version cut
 *    at 200 *bytes* and could split a CJK character in half);
 *  - the English variant is used for posts when present, and the description
 *    always comes from the matching language variant.
 */
import { getSiteSettings } from '../site-config.ts';
import { stripMarkdown } from '../lib/text.ts';
import { getPost } from '../content/posts.ts';
import { getPage } from '../content/pages.ts';
import type { PageSeo } from './engine.ts';
import type { ContentLanguage } from '../lib/locale.ts';
import { DEFAULT_UI_LANGUAGE, UI_STRINGS, type UiLanguage } from '../lib/ui-strings.ts';
import { buildSeo } from './engine.ts';

const DESC_LIMIT = 200;

/** Localised meta text for one route; `zh`/`en` pick the catalog entry. */
function ui(lang: ContentLanguage, key: string): string {
  return UI_STRINGS[lang]?.[key] ?? UI_STRINGS[DEFAULT_UI_LANGUAGE]?.[key] ?? key;
}

/** Pick a literal per language, for the few strings that are not catalog keys. */
function pick(lang: ContentLanguage, zh: string, en: string): string {
  return lang === 'en' ? en : zh;
}

function site(): { title: string; desc: string } {
  const settings = getSiteSettings();
  return {
    title: settings.title || 'Blog',
    // `description` is the meta-description field; fall back to the sidebar
    // subtitle so a site that only sets one of them still gets a sensible tag.
    desc: settings.description || settings.subtitle || '',
  };
}

/** SEO metadata for a public route path (canonical form, e.g. `/posts/`). */
/**
 * SEO metadata for a route path.
 *
 * `lang` follows the same negotiation as the rendered body (see
 * `lib/locale.ts`): an English reader gets the English title and description
 * for a bilingual document, a Chinese reader gets the Chinese ones. They used
 * to switch to English whenever `title_en` existed, which made `<title>` and the
 * body disagree for every Chinese visitor.
 */
export function seoForRoute(route: string, lang: ContentLanguage = 'zh'): PageSeo {
  const { title: siteTitle, desc: siteDesc } = site();
  const path = route || '/';

  // Single post: /post/<slug>
  const postMatch = path.match(/^\/post\/([^/]+)/);
  if (postMatch?.[1]) {
    const slug = decodeURIComponent(postMatch[1]);
    const post = getPost(slug);
    if (post) {
      const useEn = lang === 'en' && post.titleEn !== '';
      const title = useEn ? post.titleEn : post.title;
      const source = useEn && post.contentEn !== '' ? post.contentEn : post.content;
      return buildSeo({
        title: `${title} - ${siteTitle}`,
        desc: stripMarkdown(source, DESC_LIMIT),
        canonical: path,
      });
    }
    return buildSeo({ title: `404 - ${siteTitle}`, desc: ui(lang, 'page_404_desc'), canonical: path });
  }

  // Static pages
  const pages = getPage(path.replace(/^\/+|\/+$/g, ''));
  // Tab titles come from the UI catalog, so the browser tab matches the rest of
  // the interface rather than the content language.
  const label = (key: string) => `${ui(lang, key)} - ${siteTitle}`;
  const staticRoutes: Record<string, { title: string; desc: string }> = {
    '/posts/': { title: label('page_posts'), desc: ui(lang, 'page_posts_desc') },
    '/profile/': {
      title: label('nav_about'),
      desc: pick(lang, '个人名片与导航', 'Personal card and links'),
    },
    '/tags/': { title: label('page_tags'), desc: ui(lang, 'page_tags_desc') },
    '/categories/': { title: label('page_categories'), desc: ui(lang, 'page_categories_desc') },
    '/archives/': { title: label('page_archives'), desc: ui(lang, 'page_archives_desc') },
    '/friends/': { title: label('page_friends'), desc: ui(lang, 'page_friends_desc') },
    '/about/': { title: label('nav_about'), desc: siteDesc },
    '/talks/': { title: label('page_moments'), desc: ui(lang, 'page_moments_desc') },
    '/status/': { title: label('page_status'), desc: ui(lang, 'page_status_desc') },
    '/auth/': { title: label('page_auth'), desc: ui(lang, 'authDesc') },
    '/2048/': { title: label('game_new_game'), desc: pick(lang, '2048 小游戏', 'The 2048 game') },
    '/search/': { title: label('search_title'), desc: ui(lang, 'search_desc') },
    '/': { title: siteTitle, desc: siteDesc },
  };

  const normalised = path.endsWith('/') || path === '/' ? path : `${path}/`;
  const exact = staticRoutes[normalised] ?? staticRoutes[path];
  if (exact) return buildSeo({ ...exact, canonical: normalised === '/' ? '/' : normalised });

  // Tag / category listings
  const tagMatch = path.match(/^\/tags\/(.+?)\/?$/);
  if (tagMatch?.[1]) {
    const tag = decodeURIComponent(tagMatch[1]);
    return buildSeo({
      title: `${tag} - ${siteTitle}`,
      desc: pick(lang, `「${tag}」标签下的文章`, `Posts tagged “${tag}”`),
      canonical: `/tags/${encodeURIComponent(tag)}/`,
    });
  }
  const catMatch = path.match(/^\/categories\/(.+?)\/?$/);
  if (catMatch?.[1]) {
    const category = decodeURIComponent(catMatch[1]);
    return buildSeo({
      title: `${category} - ${siteTitle}`,
      desc: pick(lang, `「${category}」分类下的文章`, `Posts in “${category}”`),
      canonical: `/categories/${encodeURIComponent(category)}/`,
    });
  }

  // Arbitrary page: /pages/<slug>/ or a bare /<slug>/
  if (pages) {
    const useEn = lang === 'en' && pages.titleEn !== '' && pages.contentEn.trim() !== '';
    return buildSeo({
      title: `${useEn ? pages.titleEn : pages.title} - ${siteTitle}`,
      desc: stripMarkdown(useEn ? pages.contentEn : pages.content, DESC_LIMIT) || siteDesc,
      canonical: path,
    });
  }

  return buildSeo({ title: `404 - ${siteTitle}`, desc: '页面未找到', canonical: path });
}

/** SEO for the 404 view. */
export function seoForNotFound(route = '/', lang: ContentLanguage = 'zh'): PageSeo {
  const { title } = site();
  return buildSeo({ title: `404 - ${title}`, desc: ui(lang, 'page_404_desc'), canonical: route });
}
