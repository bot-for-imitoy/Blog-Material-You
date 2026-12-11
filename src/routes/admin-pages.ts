/**
 * admin-pages.ts — Server-rendered HTML for the admin console (mounted at `/admin`).
 *
 * Every page is a complete document: `renderPage` renders the page view and
 * wraps it in `views/layouts/admin.ejs`. Nothing here is client-side rendered —
 * the browser (and curl) always sees real content, and `/js/admin.js` only adds
 * behaviour on top of the markup.
 *
 * `currentPath` is passed to each render so the sidebar can highlight the
 * active section; login/setup opt out of the shell via `adminShell: false`
 * because they must render outside the authenticated navigation.
 */
import express from 'express';
import type { Request, Router } from 'express';

import { buildSeo, renderPage, type PageSeo, type RenderData } from '../render/engine.ts';
import { requestLanguage, t } from '../site-config.ts';
import type { UiLanguage } from '../lib/ui-strings.ts';
import { requireAdminPage, resolveAdminUser } from '../middleware/admin-auth.ts';
import { getUser, isSetupDone } from '../store/credentials.ts';
import { getPendingSecret, isTotpEnabled } from '../store/totp-state.ts';
import { provisioningUri } from '../auth/totp.ts';
import { activePosts, archivedPosts, buildTagIndex, getPost, listPosts, type Post } from '../content/posts.ts';
import { getPage, listPages, type Page } from '../content/pages.ts';
import { listTalks, type Talk } from '../content/talks.ts';
import { getFriend, listFriends, type Friend } from '../content/friends.ts';
import { listAllComments } from '../store/comments.ts';
import { PERMISSIONS, listPending, listVisitors } from '../store/visitors.ts';
import { maskImghostConfig, readImghostConfig } from '../store/imghost-config.ts';

/** Build the SEO block for an admin page (titles end in "博客后台"). */
/** The interface language for an admin request (same negotiation as the site). */
function adminLanguage(req: Request): UiLanguage {
  return requestLanguage(req.headers['accept-language']);
}

/**
 * SEO block for an admin page.
 *
 * The tab title is `${page} - ${admin_title}` where both halves come from the UI
 * catalog, so an English console does not open Chinese browser tabs. Two forms
 * because some pages are named by a catalog key and some by their content
 * ("Edit <post title>").
 */
function adminSeoForKey(req: Request, key: string, canonical: string, desc = ''): PageSeo {
  const lang = adminLanguage(req);
  const title = t(key, lang);
  return buildSeo({ title: `${title} - ${t('admin_title', lang)}`, desc: desc || title, canonical });
}

function adminSeoRaw(req: Request, text: string, canonical: string, desc = ''): PageSeo {
  const lang = adminLanguage(req);
  return buildSeo({ title: `${text} - ${t('admin_title', lang)}`, desc: desc || text, canonical });
}

export function createAdminPagesRouter(): Router {
  const router = express.Router();

  /** Common render data: the sidebar needs currentPath + the signed-in user. */
  function baseData(req: Request, seo: PageSeo, extra: RenderData = {}): RenderData {
    return {
      seo,
      language: adminLanguage(req),
      currentPath: `${req.baseUrl}${req.path}`,
      adminUser: resolveAdminUser(req) ?? '',
      ...extra,
    };
  }

  // ===================== Entry points =====================

  router.get('/', (_req, res) => {
    res.redirect(302, '/admin/dashboard/');
  });

  /** Login: bounce already-authenticated visitors straight to the dashboard. */
  router.get('/login/', async (req, res) => {
    if (resolveAdminUser(req)) {
      res.redirect(302, '/admin/dashboard/');
      return;
    }
    res.type('html').send(
      await renderPage(
        'admin/login',
        baseData(req, adminSeoForKey(req, 'admin_login_btn', '/admin/login/'), { adminShell: false }),
        'layouts/admin',
      ),
    );
  });

  /** First-run wizard: only reachable while no admin account exists. */
  router.get('/setup/', async (req, res) => {
    if (isSetupDone()) {
      res.redirect(302, '/admin/login/');
      return;
    }
    res.type('html').send(
      await renderPage(
        'admin/setup',
        baseData(req, adminSeoForKey(req, 'admin_setup_title', '/admin/setup/'), { adminShell: false }),
        'layouts/admin',
      ),
    );
  });

  // ===================== Dashboard =====================

  router.get('/dashboard/', requireAdminPage, async (req, res) => {
    const all = listPosts();
    res.type('html').send(
      await renderPage(
        'admin/dashboard',
        baseData(req, adminSeoForKey(req, 'admin_dashboard', '/admin/dashboard/'), {
          stats: {
            posts: activePosts().length,
            archived: archivedPosts().length,
            comments: listAllComments().length,
            tags: buildTagIndex().length,
            talks: listTalks().length,
          },
          recentPosts: all.slice(0, 5),
          total: all.length,
        }),
        'layouts/admin',
      ),
    );
  });

  // ===================== Posts =====================

  router.get('/posts/', requireAdminPage, async (req, res) => {
    res.type('html').send(
      await renderPage(
        'admin/posts',
        baseData(req, adminSeoForKey(req, 'admin_posts', '/admin/posts/'), { posts: listPosts() }),
        'layouts/admin',
      ),
    );
  });

  router.get('/posts/new/', requireAdminPage, async (req, res) => {
    res.type('html').send(
      await renderPage(
        'admin/editor',
        baseData(req, adminSeoForKey(req, 'admin_new_post', '/admin/posts/new/'), { post: emptyPost(), isNew: true }),
        'layouts/admin',
      ),
    );
  });

  router.get('/posts/:slug/edit/', requireAdminPage, async (req, res) => {
    const slug = String(req.params.slug ?? '');
    const post = getPost(slug);
    res.type('html').send(
      await renderPage(
        'admin/editor',
        baseData(req, adminSeoRaw(req, post ? `${t('admin_edit_of', adminLanguage(req))} ${post.title || slug}` : t('admin_posts', adminLanguage(req)), `/admin/posts/${slug}/edit/`), {
          // A missing file still renders the editor (with a warning) instead of
          // a dead end, so the admin can recreate the post.
          post: post ?? { ...emptyPost(), slug },
          isNew: post === null,
          notFound: post === null ? slug : '',
        }),
        'layouts/admin',
      ),
    );
  });

  // ===================== Pages =====================

  router.get('/pages/', requireAdminPage, async (req, res) => {
    res.type('html').send(
      await renderPage(
        'admin/pages',
        baseData(req, adminSeoForKey(req, 'admin_pages', '/admin/pages/'), { pages: listPages() }),
        'layouts/admin',
      ),
    );
  });

  router.get('/pages/new/', requireAdminPage, async (req, res) => {
    res.type('html').send(
      await renderPage(
        'admin/page-editor',
        baseData(req, adminSeoForKey(req, 'admin_new_page', '/admin/pages/new/'), { page: emptyPage(), isNew: true }),
        'layouts/admin',
      ),
    );
  });

  router.get('/pages/:slug/edit/', requireAdminPage, async (req, res) => {
    const slug = String(req.params.slug ?? '');
    const page = getPage(slug);
    res.type('html').send(
      await renderPage(
        'admin/page-editor',
        baseData(req, adminSeoRaw(req, page ? `${t('admin_edit_of', adminLanguage(req))} ${page.title || slug}` : t('admin_pages', adminLanguage(req)), `/admin/pages/${slug}/edit/`), {
          page: page ?? { ...emptyPage(), slug },
          isNew: page === null,
          notFound: page === null ? slug : '',
        }),
        'layouts/admin',
      ),
    );
  });

  // ===================== Talks =====================

  router.get('/talks/', requireAdminPage, async (req, res) => {
    res.type('html').send(
      await renderPage(
        'admin/talks',
        baseData(req, adminSeoForKey(req, 'admin_talks', '/admin/talks/'), { talks: listTalks() }),
        'layouts/admin',
      ),
    );
  });

  router.get('/talks/new/', requireAdminPage, async (req, res) => {
    res.type('html').send(
      await renderPage(
        'admin/talk-editor',
        baseData(req, adminSeoForKey(req, 'admin_new_talk', '/admin/talks/new/'), { talk: null, isNew: true }),
        'layouts/admin',
      ),
    );
  });

  // ===================== Friends =====================

  router.get('/friends/', requireAdminPage, async (req, res) => {
    res.type('html').send(
      await renderPage(
        'admin/friends',
        baseData(req, adminSeoForKey(req, 'admin_friends', '/admin/friends/'), { friends: listFriends() }),
        'layouts/admin',
      ),
    );
  });

  router.get('/friends/new/', requireAdminPage, async (req, res) => {
    res.type('html').send(
      await renderPage(
        'admin/friend-editor',
        baseData(req, adminSeoForKey(req, 'admin_new_friend', '/admin/friends/new/'), { friend: emptyFriend(), isNew: true }),
        'layouts/admin',
      ),
    );
  });

  router.get('/friends/:id/edit/', requireAdminPage, async (req, res) => {
    const id = Number.parseInt(String(req.params.id ?? ''), 10);
    const friend = Number.isFinite(id) ? getFriend(id) : null;
    res.type('html').send(
      await renderPage(
        'admin/friend-editor',
        baseData(req, adminSeoRaw(req, friend ? `${t('admin_edit_of', adminLanguage(req))} ${friend.title}` : t('admin_friends', adminLanguage(req)), `/admin/friends/${id}/edit/`), {
          friend: friend ?? { ...emptyFriend(), id: Number.isFinite(id) ? id : 0 },
          isNew: friend === null,
          notFound: friend === null ? String(req.params.id ?? '') : '',
        }),
        'layouts/admin',
      ),
    );
  });

  // ===================== Comments / visitors =====================

  router.get('/comments/', requireAdminPage, async (req, res) => {
    res.type('html').send(
      await renderPage(
        'admin/comments',
        baseData(req, adminSeoForKey(req, 'admin_comments', '/admin/comments/'), { comments: listAllComments() }),
        'layouts/admin',
      ),
    );
  });

  router.get('/visitors/', requireAdminPage, async (req, res) => {
    res.type('html').send(
      await renderPage(
        'admin/visitors',
        baseData(req, adminSeoForKey(req, 'admin_visitors', '/admin/visitors/'), {
          visitors: listVisitors(),
          pending: listPending(),
          permissions: [...PERMISSIONS],
        }),
        'layouts/admin',
      ),
    );
  });

  // ===================== Site settings =====================

  /**
   * Site settings editor. The form values come from the `site` template global
   * (assembled by `templateGlobals()` out of `getSiteSettings()`), so this
   * route only supplies the SEO block — `currentPath` is added by `baseData`.
   */
  router.get('/settings/', requireAdminPage, async (req, res) => {
    res.type('html').send(
      await renderPage('admin/settings', baseData(req, adminSeoForKey(req, 'admin_settings', '/admin/settings/')), 'layouts/admin'),
    );
  });

  // ===================== Security =====================

  router.get('/security/', requireAdminPage, async (req, res) => {
    const user = getUser();
    const pending = getPendingSecret();
    res.type('html').send(
      await renderPage(
        'admin/security',
        baseData(req, adminSeoForKey(req, 'admin_security', '/admin/security/'), {
          user,
          totp: {
            enabled: isTotpEnabled(),
            hasPending: pending !== '',
            // Only a pending secret is ever sent to a template.
            secret: pending,
            provisioningUri: pending === '' ? '' : provisioningUri(pending, user),
          },
        }),
        'layouts/admin',
      ),
    );
  });

  // ===================== Image host / backup =====================

  router.get('/imghost/', requireAdminPage, async (req, res) => {
    res.type('html').send(
      await renderPage(
        'admin/imghost',
        baseData(req, adminSeoForKey(req, 'admin_imghost', '/admin/imghost/'), { config: maskImghostConfig(readImghostConfig()) }),
        'layouts/admin',
      ),
    );
  });

  router.get('/backup/', requireAdminPage, async (req, res) => {
    res.type('html').send(
      await renderPage('admin/backup', baseData(req, adminSeoForKey(req, 'admin_backup', '/admin/backup/')), 'layouts/admin'),
    );
  });

  return router;
}

// ===================== Draft factories =====================
// The editors always receive an object (never null), which keeps the EJS
// templates free of null checks.

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function emptyPost(): Post {
  return {
    slug: '',
    title: '',
    titleEn: '',
    content: '',
    contentEn: '',
    date: today(),
    dateFormatted: today(),
    tags: [],
    categories: [],
    cover: '',
    archived: false,
    year: null,
    month: null,
    day: null,
    mtimeMs: 0,
  };
}

function emptyPage(): Page {
  return { slug: '', title: '', titleEn: '', content: '', contentEn: '', mtimeMs: 0 };
}

function emptyFriend(): Friend {
  return { id: 0, title: '', descr: '', titleEn: '', descrEn: '', avatar: '', url: '', sortOrder: 0, file: '' };
}

/** Unused type re-exports kept for template-side documentation. */
export type { Friend, Page, Post, Talk };
