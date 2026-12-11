/**
 * public-pages.ts — Server-rendered pages for the public site.
 *
 * Every route returns a complete HTML document. This replaces the original
 * SPA + `/api/ssr/*` fragment design, where each URL served the same empty
 * shell and the content only appeared after a client-side fetch (invisible to
 * crawlers and to anyone without JavaScript).
 */
import express, { type Router } from 'express';
import {
  activePosts,
  archivedPosts,
  buildCategoryIndex,
  buildTagIndex,
  getPost,
  groupByYear,
  listPosts,
  postsByCategory,
  postsByTag,
  toSummary,
} from '../content/posts.ts';
import { getPage, listPages } from '../content/pages.ts';
import { listTalks } from '../content/talks.ts';
import { listFriends } from '../content/friends.ts';
import { getSiteSettings, requestLanguage } from '../site-config.ts';
import { renderMarkdown } from '../lib/markdown.ts';
import { englishVariant, preferredContentLanguage } from '../lib/locale.ts';
import type { UiLanguage } from '../lib/ui-strings.ts';
import { searchPosts } from '../lib/search.ts';
import { renderPage, type PageSeo } from '../render/engine.ts';
import { seoForNotFound, seoForRoute } from '../render/seo.ts';
import { getVisitorEmail, clearVisitorCookie } from '../auth/visitor.ts';
import { getVisitor } from '../store/visitors.ts';
import { recordVisit } from '../store/visits.ts';

/** Stylesheet bundles reused by several views. */
const MARKDOWN_STYLES = [
  '/css/post-content.css',
  '/css/code.css',
  '/vendor/katex/katex.min.css',
  // Syntax highlighting follows the OS colour scheme, matching mdui's
  // `mdui-theme-auto` behaviour on <html>.
  { href: '/vendor/highlight/github.min.css', media: '(prefers-color-scheme: light)' },
  { href: '/vendor/highlight/github-dark.min.css', media: '(prefers-color-scheme: dark)' },
];

const VIEW_STYLES: Record<string, Array<string | { href: string; media?: string }>> = {
  'pages/home': ['/css/index.css', '/css/post-card.css'],
  'pages/post': MARKDOWN_STYLES,
  'pages/talks': [...MARKDOWN_STYLES, '/css/about.css'],
  'pages/page': [...MARKDOWN_STYLES, '/css/about.css'],
  'pages/search': ['/css/search.css'],
  'game/2048': ['/css/game-2048.css'],
};

const VIEW_SCRIPTS: Record<string, string[]> = {
  'pages/post': ['/js/comments.js'],
  'pages/status': ['/js/status.js'],
  'pages/auth': ['/js/auth.js'],
  'pages/search': ['/js/search.js'],
  'game/2048': ['/js/game-2048.js'],
};

/**
 * Whether the reader should be shown English versions where they exist.
 *
 * Interface language and content preference are resolved separately: an English
 * interface is the default for everyone, but a Chinese-reading visitor must keep
 * Chinese articles.
 */
function prefersEnglish(req: express.Request): boolean {
  return (
    preferredContentLanguage(
      req.headers['accept-language'],
      getSiteSettings().languages.content,
    ) === 'en'
  );
}

/** The interface language this request should be rendered in. */
function uiLanguageOf(req: express.Request): UiLanguage {
  return requestLanguage(req.headers['accept-language']);
}

/** Render a view with the shared SEO/currentPath/styles prelude. */
async function page(
  req: express.Request,
  res: express.Response,
  view: string,
  data: Record<string, unknown>,
  seo: PageSeo,
  currentPath: string,
  layout = 'layouts/public',
): Promise<void> {
  // Every rendered HTML page is one visit; static assets, feeds and 404s are
  // not counted. A counter failure must never take the page down with it.
  try {
    recordVisit('blog');
  } catch (err) {
    console.warn('[visits] could not record the blog visit:', (err as Error).message);
  }
  // Interface language and content language are two separate decisions on
  // purpose: a French reader gets the English UI and, unless the document has a
  // `content_en` body, the Chinese article. See README ("How the site picks a
  // language").
  const language = uiLanguageOf(req);
  const html = await renderPage(
    view,
    {
      ...data,
      language,
      seo,
      currentPath,
      styles: VIEW_STYLES[view] ?? [],
      pageScripts: VIEW_SCRIPTS[view] ?? [],
    },
    layout,
  );
  // The same URL now returns a different body per `Accept-Language`, so any
  // shared cache (CDN, reverse proxy) must key on it. Without this a proxy can
  // hand an English reader the cached Chinese copy — or the reverse — and the
  // page looks like the negotiation silently failed.
  res.vary('Accept-Language');
  res.type('html').send(html);
}

async function notFound(req: express.Request, res: express.Response, path: string): Promise<void> {
  const html = await renderPage('pages/404', {
    language: uiLanguageOf(req),
    seo: seoForNotFound(path, uiLanguageOf(req)),
    currentPath: path,
  });
  res.status(404).type('html').send(html);
}

export function createPublicPagesRouter(): Router {
  const router = express.Router();

  // ===================== Home =====================

  router.get('/', async (req, res, next) => {
    try {
      await page(
        req,
        res,
        'pages/home',
        { posts: activePosts().map((post) => toSummary(post, prefersEnglish(req))) },
        seoForRoute('/', uiLanguageOf(req)),
        '/',
      );
    } catch (err) {
      next(err);
    }
  });

  // ===================== Posts =====================

  router.get('/posts', async (req, res, next) => {
    try {
      const years = groupByYear(activePosts()).map((group) => ({
        year: group.year,
        posts: group.posts.map((post) => toSummary(post, prefersEnglish(req))),
      }));
      await page(req, res, 'pages/posts', { years }, seoForRoute('/posts/', uiLanguageOf(req)), '/posts/');
    } catch (err) {
      next(err);
    }
  });

  router.get('/post/:slug', async (req, res, next) => {
    try {
      const slug = String(req.params.slug);
      const post = getPost(slug);
      if (!post) {
        await notFound(req, res, `/post/${slug}`);
        return;
      }
      // `Accept-Language` picks the language of the *body*; the stored Chinese
      // Markdown stays the default. A reader whose system language is English
      // and whose article has a `content_en` body gets that body, otherwise the
      // Chinese one — see src/lib/locale.ts for the rule and why there is no
      // cookie or /en/ prefix.
      const translated = englishVariant(post);
      const english = prefersEnglish(req) ? translated : null;
      const body = renderMarkdown(english ? english.content : post.content, true);
      // SEO follows the language actually rendered, so the tab matches the body.
      const seo = seoForRoute(`/post/${encodeURIComponent(slug)}`, english ? 'en' : 'zh');
      await page(
        req,
        res,
        'pages/post',
        {
          post,
          postTitle: english ? english.title : post.title,
          contentHtml: body.html,
          toc: body.toc,
          cats: post.categories,
          tags: post.tags,
          contentLang: english ? 'en' : getSiteSettings().languages.original,
          commentsEnabled: getSiteSettings().features.comments,
        },
        seo,
        '/posts/',
      );
    } catch (err) {
      next(err);
    }
  });

  // ===================== Tags =====================

  router.get('/tags', async (req, res, next) => {
    try {
      await page(req, res, 'pages/tags', { tags: buildTagIndex(activePosts()) }, seoForRoute('/tags/', uiLanguageOf(req)), '/tags/');
    } catch (err) {
      next(err);
    }
  });

  router.get('/tags/:name', async (req, res, next) => {
    try {
      const name = String(req.params.name);
      const items = postsByTag(name, listPosts()).map((post) => toSummary(post, prefersEnglish(req)));
      const seo = seoForRoute(`/tags/${encodeURIComponent(name)}`, uiLanguageOf(req));
      await page(req, res, 'pages/list', { title: name, description: seo.desc, items }, seo, '/tags/');
    } catch (err) {
      next(err);
    }
  });

  // ===================== Categories =====================

  router.get('/categories', async (req, res, next) => {
    try {
      await page(
        req,
        res,
        'pages/categories',
        { cats: buildCategoryIndex(activePosts()) },
        seoForRoute('/categories/', uiLanguageOf(req)),
        '/categories/',
      );
    } catch (err) {
      next(err);
    }
  });

  router.get('/categories/:name', async (req, res, next) => {
    try {
      const name = String(req.params.name);
      const items = postsByCategory(name, listPosts()).map((post) => toSummary(post, prefersEnglish(req)));
      const seo = seoForRoute(`/categories/${encodeURIComponent(name)}`, uiLanguageOf(req));
      await page(req, res, 'pages/list', { title: name, description: seo.desc, items }, seo, '/categories/');
    } catch (err) {
      next(err);
    }
  });

  // ===================== Archives =====================

  router.get('/archives', async (req, res, next) => {
    try {
      const years = groupByYear(archivedPosts()).map((group) => ({
        year: group.year,
        posts: group.posts.map((post) => toSummary(post, prefersEnglish(req))),
      }));
      await page(req, res, 'pages/archives', { years }, seoForRoute('/archives/', uiLanguageOf(req)), '/archives/');
    } catch (err) {
      next(err);
    }
  });

  // ===================== Talks / friends =====================

  router.get('/talks', async (req, res, next) => {
    try {
      const talks = listTalks().map((talk) => ({
        ...talk,
        html: renderMarkdown(talk.content, true).html,
      }));
      await page(req, res, 'pages/talks', { talks }, seoForRoute('/talks/', uiLanguageOf(req)), '/talks/');
    } catch (err) {
      next(err);
    }
  });

  router.get('/friends', async (req, res, next) => {
    try {
      // Friend cards carry optional English text; resolve it here so the list
      // follows the same rule as everything else (and a Chinese reader no longer
      // gets an English-only friend entry, which the old template did).
      const english = prefersEnglish(req);
      const list = listFriends().map((friend) =>
        english
          ? {
              ...friend,
              title: friend.titleEn.trim() !== '' ? friend.titleEn : friend.title,
              descr: friend.descrEn.trim() !== '' ? friend.descrEn : friend.descr,
            }
          : friend,
      );
      await page(req, res, 'pages/friends', { list }, seoForRoute('/friends/', uiLanguageOf(req)), '/friends/');
    } catch (err) {
      next(err);
    }
  });

  // ===================== Status / auth / game =====================

  router.get('/status', async (req, res, next) => {
    try {
      await page(req, res, 'pages/status', {}, seoForRoute('/status/', uiLanguageOf(req)), '/status/');
    } catch (err) {
      next(err);
    }
  });

  router.get('/auth', async (req, res, next) => {
    try {
      const email = getVisitorEmail(req);
      const visitor = email ? getVisitor(email) : null;
      await page(
        req,
        res,
        'pages/auth',
        {
          authed: visitor !== null,
          authEmail: visitor?.email ?? '',
          authUser: visitor?.name ?? '',
          authPerms: visitor?.permissions ?? [],
        },
        seoForRoute('/auth/', uiLanguageOf(req)),
        '/auth/',
      );
    } catch (err) {
      next(err);
    }
  });

  /**
   * HTML logout for the visitor session. The auth page uses a plain form post
   * so the action works without JavaScript; the JSON equivalent lives at
   * `POST /api/auth/logout`.
   */
  router.post('/auth/logout', (req, res) => {
    clearVisitorCookie(res);
    res.redirect(303, '/auth/');
  });

  router.get('/2048', async (req, res, next) => {
    try {
      await page(req, res, 'game/2048', {}, seoForRoute('/2048/', uiLanguageOf(req)), '/2048/');
    } catch (err) {
      next(err);
    }
  });

  // ===================== Search =====================

  /**
   * Search results page. Rendered on the server so a query is a shareable,
   * bookmarkable URL and the form works without JavaScript; `search.js`
   * upgrades it to live, as-you-type results.
   */
  router.get('/search', async (req, res, next) => {
    try {
      // Gated at request time (not mount time) so toggling `features.search` in
      // _config.yml takes effect without a restart.
      if (!getSiteSettings().features.search) {
        await notFound(req, res, '/search/');
        return;
      }
      const outcome = searchPosts(req.query.q, { preferEnglish: prefersEnglish(req) });
      await page(
        req,
        res,
        'pages/search',
        {
          query: outcome.query,
          tokens: outcome.tokens,
          total: outcome.total,
          results: outcome.hits,
          hasQuery: outcome.tokens.length > 0,
          // Search result pages are thin, per-query duplicates: keep them out of
          // the index but let crawlers follow the links to the posts themselves.
          headExtra: '<meta name="robots" content="noindex, follow">',
        },
        seoForRoute('/search/', uiLanguageOf(req)),
        '/search/',
      );
    } catch (err) {
      next(err);
    }
  });

  // ===================== Pages =====================

  /** `/about/` and any other page slug rendered at `/pages/<slug>/`. */
  async function renderSinglePage(
    req: express.Request,
    res: express.Response,
    slug: string,
    path: string,
    next: express.NextFunction,
  ) {
    try {
      const found = getPage(slug);
      if (!found) {
        await notFound(req, res, path);
        return;
      }
      // Same rule as posts: English only when the reader prefers it *and* the
      // page actually carries a `content_en` body (frontmatter or the legacy
      // `<slug>.en.json` sidecar, both folded into `contentEn` by pages.ts).
      const translated = englishVariant(found);
      const english = prefersEnglish(req) ? translated : null;
      const body = renderMarkdown(english ? english.content : found.content, true);
      await page(
        req,
        res,
        'pages/page',
        {
          page: found,
          pageTitle: english ? english.title : found.title,
          pageHtml: body.html,
          toc: body.toc,
          contentLang: english ? 'en' : getSiteSettings().languages.original,
        },
        seoForRoute(path, english ? 'en' : 'zh'),
        path,
      );
    } catch (err) {
      next(err);
    }
  }

  router.get('/about', async (req, res, next) => {
    await renderSinglePage(req, res, 'about', '/about/', next);
  });

  router.get('/pages/:slug', async (req, res, next) => {
    const slug = String(req.params.slug);
    await renderSinglePage(req, res, slug, `/pages/${slug}/`, next);
  });

  // ===================== Feeds =====================

  router.get('/sitemap.xml', (_req, res, next) => {
    if (!getSiteSettings().features.sitemap) {
      next();
      return;
    }
    const site = getSiteSettings();
    const base = site.url.replace(/\/+$/, '');
    const urls: Array<{ loc: string; lastmod?: string }> = [
      { loc: '/' },
      { loc: '/posts/' },
      { loc: '/tags/' },
      { loc: '/categories/' },
      { loc: '/archives/' },
      { loc: '/talks/' },
      { loc: '/friends/' },
      { loc: '/about/' },
    ];
    for (const post of activePosts()) urls.push({ loc: `/post/${encodeURIComponent(post.slug)}`, lastmod: post.date });
    for (const tag of buildTagIndex(activePosts())) urls.push({ loc: `/tags/${encodeURIComponent(tag.name)}` });
    for (const cat of buildCategoryIndex(activePosts())) urls.push({ loc: `/categories/${encodeURIComponent(cat.name)}` });
    for (const p of listPages()) urls.push({ loc: `/pages/${encodeURIComponent(p.slug)}` });

    const body =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      urls
        .map((u) => `  <url><loc>${base}${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`)
        .join('\n') +
      `\n</urlset>\n`;
    res.type('application/xml').send(body);
  });

  router.get('/rss.xml', (_req, res, next) => {
    const settings = getSiteSettings();
    if (!settings.features.rss) {
      next();
      return;
    }
    const site = settings;
    const base = site.url.replace(/\/+$/, '');
    const posts = activePosts().slice(0, settings.rssLimit);
    const escape = (value: string) =>
      value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const body =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<rss version="2.0"><channel>\n` +
      `  <title>${escape(site.title)}</title>\n` +
      `  <link>${base}/</link>\n` +
      `  <description>${escape(site.description)}</description>\n` +
      posts
        .map(
          (post) =>
            `  <item>\n` +
            `    <title>${escape(post.title)}</title>\n` +
            `    <link>${base}/post/${encodeURIComponent(post.slug)}</link>\n` +
            `    <guid>${base}/post/${encodeURIComponent(post.slug)}</guid>\n` +
            `    <pubDate>${new Date(`${post.date}T00:00:00Z`).toUTCString()}</pubDate>\n` +
            `    <description>${escape(renderMarkdown(post.content, true).html)}</description>\n` +
            `  </item>`,
        )
        .join('\n') +
      `\n</channel></rss>\n`;
    res.type('application/rss+xml').send(body);
  });

  return router;
}
