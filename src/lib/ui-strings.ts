/**
 * ui-strings.ts — the interface's text, one catalog per language.
 *
 * English is the default and the fallback (`DEFAULT_UI_LANGUAGE`): an unknown or
 * unsupported browser language gets English rather than a blank page, and every
 * key must exist in `UI_STRINGS_EN` — that catalog is the canonical key set.
 * Chinese is provided as a second complete catalog.
 *
 * Which catalog a request gets is decided by `resolveUiLanguage()` below, from
 * the same `Accept-Language` header the content negotiation reads. The two
 * decisions are independent on purpose (see README): a French reader gets the
 * English interface and, unless the article carries a `content_en` body, the
 * Chinese article.
 *
 * `_config.yml` can still override any key under `strings:`; an override applies
 * to every language, because it is a site-specific wording decision rather than
 * a translation.
 *
 * Placeholders (`{n}`, `{q}`) are substituted client-side by js/comments.js and
 * js/search.js, so they must survive translation unchanged.
 */
import { parseAcceptLanguage, type ContentLanguage } from './locale.ts';

/** A language the interface can be rendered in. */
export type UiLanguage = ContentLanguage;

/** The language used when the browser asks for something we do not have. */
export const DEFAULT_UI_LANGUAGE: UiLanguage = 'en';

/** Every UI language that ships a catalog, in the order `Accept-Language` is weighed against. */
export const UI_LANGUAGES: readonly UiLanguage[] = ['en', 'zh'];

/** `_config.yml` / `<html lang>` tag for a UI language. */
export const UI_LANGUAGE_TAGS: Record<UiLanguage, string> = { en: 'en', zh: 'zh-CN' };

/** English catalog — the canonical key set, and the fallback for every key. */
export const UI_STRINGS_EN: Record<string, string> = {
  title: 'Blog Material You',
  desc: 'No description yet',
  avatar: '/img/avatar.svg',
  copyright: '© 2025 Blog Material You',

  loading: 'Loading…',
  load_failed: 'Failed to load',
  network_error: 'Network error — check your connection',
  back: 'Back',
  submit: 'Submit',
  reply: 'Reply',
  save: 'Save',
  cancel: 'Cancel',
  delete: 'Delete',
  edit: 'Edit',

  nav_home: 'Home',
  nav_posts: 'Posts',
  nav_tags: 'Tags',
  nav_categories: 'Categories',
  nav_moments: 'Moments',
  nav_about: 'About',
  nav_archives: 'Archives',
  nav_friends: 'Friends',

  page_posts: 'Posts',
  page_posts_desc: 'Every post on the blog',
  page_tags: 'Tags',
  page_tags_desc: 'Every tag on the blog',
  page_categories: 'Categories',
  page_categories_desc: 'Every category on the blog',
  page_moments: 'Moments',
  page_moments_desc: 'Latest moments',
  page_archives: 'Archives',
  page_archives_desc: 'All archived posts',
  page_friends: 'Friends',
  page_friends_desc: 'My friends',
  page_status: 'Status',
  page_status_desc: 'Service status',
  page_auth: 'Verification',
  authDesc: 'Verify your email address to unlock more features.',

  no_posts: 'No posts yet',
  no_comments: 'No comments yet',
  no_talks: 'No moments yet',
  no_friends: 'No friends yet',
  forward: 'Read more',
  postsYear: '',
  write_comment: 'Write a comment',
  commentTitle: 'Comments',
  // `{n}` is substituted by js/comments.js.
  comment_count: '{n} comments',

  nickName: 'Name',
  email: 'Email',
  website: 'Website (optional)',
  commentContent: 'Comment',
  commentSuccess: 'Comment posted',
  commentFail: 'Could not post the comment',
  commentRequired: 'Name, email and comment are all required',
  commentBadEmail: 'That email address is not valid',
  commentBadLink: 'That website is not valid — a bare domain such as example.com works',
  // `{n}` is the Retry-After the server sends with a 429.
  commentRateLimited: 'Too many comments — try again in {n} seconds',
  networkError: 'Network error — check your connection',
  commentPrivacyToggle: "Don't show my details",
  commentPrivacyNotice:
    'When you post, the name, email address and website you entered are stored together with browsing details such as your browser identifier. They are used only to display the comments and for statistics, never for anything else. We respect your privacy: with the switch above turned on, browsing details are no longer collected.',

  status: 'Status',
  statusDesc: 'Service status',
  cpr: '© 2025 Blog Material You',
  server_online: 'Online',
  server_offline: 'Offline',

  tag_posts_desc: 'Posts tagged',
  cat_posts_desc: 'Posts in category',

  page_404_title: '404 — Page not found',
  page_404_desc: 'The page you requested does not exist.',

  // Search
  search_title: 'Search',
  search_desc: 'Search every post',
  search_placeholder: 'Type a keyword…',
  search_button: 'Search',
  search_hint: 'Matches titles, tags, categories and bodies; separate several keywords with spaces.',
  search_empty: 'Type a keyword to start searching.',
  search_no_results: 'No matching posts.',
  search_results_for: '{n} posts matching “{q}”',
  search_archived: 'Archived',
  search_clear: 'Clear',

  admin_title: 'Admin',
  admin_login_title: 'Sign in to the admin console',
  admin_login_btn: 'Sign in',
  admin_login_error: 'Wrong username or password',
  admin_logout: 'Sign out',
  admin_dashboard: 'Dashboard',
  admin_posts: 'Posts',
  admin_comments: 'Comments',
  admin_talks: 'Moments',
  admin_friends: 'Friends',
  admin_pages: 'Pages',
  admin_security: 'Security',
  admin_imghost: 'Image host',
  admin_backup: 'Backup',
  admin_visitors: 'Visitors',
  admin_settings: 'Site settings',
  admin_brand: '📝 Admin',
  admin_nav_label: 'Admin navigation',
  admin_open_nav: 'Open navigation',
  admin_view_site: 'View site ↗',
  admin_confirm_title: 'Confirm',
  admin_confirm_text: 'Do you want to proceed?',
  admin_confirm_btn: 'Confirm',
  admin_new_post: 'New post',
  admin_new_talk: 'New moment',
  admin_new_friend: 'New friend',
  admin_new_page: 'New page',
  admin_edit_post: 'Edit post',
  admin_edit_page: 'Edit page',
  admin_edit_of: 'Edit',
  admin_save: 'Save',
  admin_delete: 'Delete',
  admin_archive: 'Archive',
  admin_unarchive: 'Unarchive',
  admin_archived: 'Archived',
  admin_recent_posts: 'Recent posts',
  admin_no_posts: 'No posts yet — start with “New post”',
  admin_no_comments: 'No comments yet',
  admin_no_talks: 'No moments yet',
  admin_no_friends: 'No friends yet',
  admin_no_pages: 'No pages yet',
  admin_comment_title_placeholder: 'Comments on “”',
  admin_page_editor_title: 'Edit page',
  admin_friend_editor_title: 'Edit friend',
  admin_setup_title: 'First-run setup',
  admin_setup_desc: 'Create the administrator account',
  admin_setup_btn: 'Create administrator',
  admin_totp_enabled: 'Enabled',
  admin_totp_disabled: 'Disabled',
  admin_totp_enable: 'Enable two-factor authentication',
  admin_totp_disable: 'Disable two-factor authentication',
  admin_totp_verify: 'Verify and enable',
  admin_totp_regenerate: 'Regenerate',
  admin_totp_cancel: 'Cancel',
  admin_totp_secret_label: 'Secret',
  admin_totp_code_label: 'Code',
  admin_totp_code_placeholder: 'Enter the 6-digit code',
  admin_totp_status: 'Status',
  admin_totp_save_warning: 'Save the secret before disabling — otherwise you will be locked out!',
  admin_totp_verify_help:
    'Scan the QR code with Google Authenticator, Authy, 1Password or a similar app, then enter the 6-digit code.',
  admin_totp_disabled_help:
    'Once enabled, signing in requires the password plus the 6-digit code from your authenticator app.',
  admin_change_password: 'Change password',
  admin_current_password: 'Current password',
  admin_new_username: 'New username (optional)',
  admin_new_password: 'New password',
  admin_confirm_password: 'Confirm password',
  admin_save_changes: 'Save changes',
  admin_post_count: 'Posts',
  admin_comment_count: 'Comments',
  admin_tag_count: 'Tags',

  editor_slug: 'Slug',
  editor_title: 'Title',
  editor_date: 'Date',
  editor_cover: 'Cover URL',
  editor_tags: 'Tags (comma separated)',
  editor_cats: 'Categories (comma separated)',
  editor_content: 'Content',
  editor_english: 'English',

  friend_name: 'Name',
  friend_url: 'Link',
  friend_descr: 'Description',
  friend_avatar: 'Avatar',
  friend_sort: 'Order',

  totp_title: 'Two-factor authentication',
  totp_manual_secret: 'Enter the secret manually',
  totp_copy_secret: 'Copy',
  totp_copied: 'Copied',

  game_score: 'Score',
  game_best: 'Best',
  game_new_game: 'New game',

  admin_permissions: 'Permissions:',
  admin_permissions_none: 'none',

  status_uptime: 'Uptime',
  status_memory: 'Memory usage',
  status_node: 'Node.js version',
  status_posts: 'Posts',
  status_comments: 'Comments',
  status_talks: 'Moments',
  status_friends: 'Friends',
  status_registered: 'Registered visitors',
  status_disk: 'Content directory',
  status_visits: 'Visits',
  game_close: 'Close',
  // Standalone personal card (/profile/).
  profile_visits: '{n} visits so far',
  profile_nav: 'Navigation',
  profile_untitled: 'Untitled',
  profile_music_empty:
    'No music configured yet. Fill in `profile.music.audio` (a direct audio link) or `profile.music.embed` (a player embed such as NetEase) in `_config.yml`.',

  auth_check: 'Verify',
  auth_email_label: 'Email address',
  auth_email_placeholder: 'you@example.com',
  auth_registered: 'Verified',
  auth_not_registered:
    'That email is not registered yet — you can apply and wait for the administrator to review it',
  auth_register_submitted: 'Request submitted — wait for the administrator to review it',
  auth_logout: 'Stop verifying',
  auth_invalid_email: 'That email address is not valid',
  auth_required: 'Verify your email address first',
  auth_no_permission: 'You do not have permission to view this',
  auth_permissions: 'Current permissions',

};

/** Chinese catalog. Same keys as `UI_STRINGS_EN`; `locale.test.ts` enforces that. */
export const UI_STRINGS_ZH: Record<string, string> = {
  title: 'Blog Material You',
  desc: '暂无简介',
  avatar: '/img/avatar.svg',
  copyright: '© 2025 Blog Material You',

  loading: '加载中...',
  load_failed: '加载失败',
  network_error: '网络错误，请检查网络连接',
  back: '返回',
  submit: '提交',
  reply: '回复',
  save: '保存',
  cancel: '取消',
  delete: '删除',
  edit: '编辑',

  nav_home: '首页',
  nav_posts: '文章',
  nav_tags: '标签',
  nav_categories: '分类',
  nav_moments: '动态',
  nav_about: '关于',
  nav_archives: '归档',
  nav_friends: '友链',

  page_posts: '文章',
  page_posts_desc: '博客全部文章',
  page_tags: '标签',
  page_tags_desc: '博客全部标签',
  page_categories: '分类',
  page_categories_desc: '博客全部分类',
  page_moments: '动态',
  page_moments_desc: '最新动态',
  page_archives: '归档',
  page_archives_desc: '全部归档文章',
  page_friends: '友链',
  page_friends_desc: '我的朋友们',
  page_status: '状态',
  page_status_desc: '服务状态',
  page_auth: '身份验证',
  authDesc: '使用邮箱验证身份，解锁更多功能。',

  no_posts: '暂无文章',
  no_comments: '暂无评论',
  no_talks: '暂无动态',
  no_friends: '暂无友链',
  forward: '阅读全文',
  postsYear: '',
  write_comment: '写评论',
  commentTitle: '评论',
  // Heading of the comment section once the browser has counted the thread.
  // `{n}` is substituted by js/comments.js, the same way `search_results_for`
  // is by js/search.js — the count cannot be rendered on the server because the
  // list is fetched after the page has loaded.
  comment_count: '{n} 条评论',

  nickName: '昵称',
  email: '邮箱',
  website: '网站（可选）',
  commentContent: '评论内容',
  commentSuccess: '评论提交成功',
  // Fallback only: when the server explains itself ("邮箱格式不正确",
  // "昵称过长…") that wording is shown instead. A bare "提交失败" with no
  // reason was the whole problem — a visitor whose 网站 field read `example.com`
  // saw it and had nothing to act on.
  commentFail: '评论提交失败',
  // Checks js/comments.js runs before sending, so an obvious mistake costs no
  // round trip. Kept in sync with validateComment() in src/store/comments.ts.
  commentRequired: '请填写昵称、邮箱和评论内容',
  commentBadEmail: '邮箱格式不正确',
  commentBadLink: '网站格式不正确，可以只填 example.com',
  // `{n}` is the Retry-After the server sends with a 429.
  commentRateLimited: '评论太频繁了，请 {n} 秒后再试',
  networkError: '网络错误，请检查网络连接',

  // The comment form's privacy switch. `commentPrivacyNotice` has to stay
  // accurate about what is actually collected: see `submitComment()` in
  // js/comments.js (it drops the User-Agent) and README.md ("Comment privacy").
  commentPrivacyToggle: '不展示我的信息',
  commentPrivacyNotice:
    '提交时会根据你填写的信息记录昵称、邮箱、网址，以及浏览器标识等浏览信息，仅用于统计和展示评论，不会用于其它用途。我们尊重你的隐私：开启上方开关后，将不再收集浏览器标识等浏览信息。',

  status: '状态',
  statusDesc: '服务状态',
  cpr: '© 2025 Blog Material You',
  server_online: '在线',
  server_offline: '离线',

  tag_posts_desc: '标签为',
  cat_posts_desc: '分类为',

  page_404_title: '404 — 页面未找到',
  page_404_desc: '你访问的页面不存在。',

  // Search
  search_title: '搜索',
  search_desc: '在全部文章中查找',
  search_placeholder: '输入关键词…',
  search_button: '搜索',
  search_hint: '支持标题、标签、分类与正文；多个关键词用空格分隔。',
  search_empty: '请输入关键词开始搜索。',
  search_no_results: '没有找到匹配的文章。',
  search_results_for: '找到 {n} 篇与「{q}」相关的文章',
  search_archived: '已归档',
  search_clear: '清空',

  admin_title: '博客后台',
  admin_login_title: '博客后台登录',
  admin_login_btn: '登录',
  admin_login_error: '用户名或密码错误',
  admin_logout: '退出登录',
  admin_dashboard: '控制台',
  admin_posts: '文章',
  admin_comments: '评论',
  admin_talks: '动态',
  admin_friends: '友链',
  admin_pages: '页面',
  admin_security: '安全',
  admin_imghost: '图床',
  admin_backup: '数据备份',
  admin_visitors: '访客',
  admin_settings: '站点设置',
  admin_brand: '📝 博客管理',
  admin_nav_label: '后台导航',
  admin_open_nav: '打开导航',
  admin_view_site: '查看站点 ↗',
  admin_confirm_title: '确认操作',
  admin_confirm_text: '确定要执行此操作吗？',
  admin_confirm_btn: '确定',
  admin_new_post: '新建文章',
  admin_new_talk: '发布动态',
  admin_new_friend: '添加友链',
  admin_new_page: '新建页面',
  admin_edit_post: '编辑文章',
  admin_edit_page: '编辑页面',
  admin_edit_of: '编辑',
  admin_save: '保存',
  admin_delete: '删除',
  admin_archive: '归档',
  admin_unarchive: '取消归档',
  admin_archived: '已归档',
  admin_recent_posts: '最近文章',
  admin_no_posts: '暂无文章，点击“新建文章”开始吧',
  admin_no_comments: '暂无评论',
  admin_no_talks: '暂无动态',
  admin_no_friends: '暂无友链',
  admin_no_pages: '暂无页面',
  admin_comment_title_placeholder: '「」的评论',
  admin_page_editor_title: '编辑页面',
  admin_friend_editor_title: '编辑友链',
  admin_setup_title: '初始化设置',
  admin_setup_desc: '创建管理员账号',
  admin_setup_btn: '创建管理员',
  admin_totp_enabled: '已启用',
  admin_totp_disabled: '未启用',
  admin_totp_enable: '启用两步验证',
  admin_totp_disable: '关闭两步验证',
  admin_totp_verify: '验证并启用',
  admin_totp_regenerate: '重新生成',
  admin_totp_cancel: '取消',
  admin_totp_secret_label: '密钥',
  admin_totp_code_label: '验证码',
  admin_totp_code_placeholder: '输入 6 位验证码',
  admin_totp_status: '状态',
  admin_totp_save_warning: '关闭前请保存密钥，否则将无法登录！',
  admin_totp_verify_help: '使用 Google Authenticator、Authy、1Password 等应用扫描二维码，然后输入 6 位验证码。',
  admin_totp_disabled_help: '启用后，登录需要密码 + 验证器应用中的 6 位验证码。',
  admin_change_password: '修改密码',
  admin_current_password: '当前密码',
  admin_new_username: '新用户名（可选）',
  admin_new_password: '新密码',
  admin_confirm_password: '确认密码',
  admin_save_changes: '保存修改',
  admin_post_count: '文章',
  admin_comment_count: '评论',
  admin_tag_count: '标签',

  editor_slug: '标识（Slug）',
  editor_title: '标题',
  editor_date: '日期',
  editor_cover: '封面 URL',
  editor_tags: '标签（逗号分隔）',
  editor_cats: '分类（逗号分隔）',
  editor_content: '内容',
  editor_english: '英文',

  friend_name: '名称',
  friend_url: '链接',
  friend_descr: '描述',
  friend_avatar: '头像',
  friend_sort: '排序',

  totp_title: '两步验证',
  totp_manual_secret: '手动输入密钥',
  totp_copy_secret: '复制',
  totp_copied: '已复制',

  game_score: '得分',
  game_best: '最高分',
  game_new_game: '新游戏',

  admin_permissions: '权限：',
  admin_permissions_none: '无',

  status_uptime: '运行时长',
  status_memory: '内存占用',
  status_node: 'Node.js 版本',
  status_posts: '文章数',
  status_comments: '评论数',
  status_talks: '动态数',
  status_friends: '友链数',
  status_registered: '已注册用户',
  status_disk: '内容目录',
  status_visits: '访问次数',
  game_close: '关闭',
  // 独立个人名片页（/profile/）
  profile_visits: '累计访问 {n} 次',
  profile_nav: '导航',
  profile_untitled: '未命名',
  profile_music_empty:
    '还没有配置音乐。在 `_config.yml` 的 `profile.music.audio`（音频直链）或 `profile.music.embed`（网易云等外链播放器）里填上即可。',

  auth_check: '验证',
  auth_email_label: '邮箱地址',
  auth_email_placeholder: 'you@example.com',
  auth_registered: '已通过验证',
  auth_not_registered: '该邮箱尚未注册，可提交申请等待管理员审核',
  auth_register_submitted: '注册请求已提交，请等待管理员审核',
  auth_logout: '退出验证',
  auth_invalid_email: '邮箱格式不正确',
  auth_required: '请先完成邮箱验证',
  auth_no_permission: '无权限查看该内容',
  auth_permissions: '当前权限',
};

/** Catalogs by language. */
export const UI_STRINGS: Record<UiLanguage, Record<string, string>> = {
  en: UI_STRINGS_EN,
  zh: UI_STRINGS_ZH,
};

/**
 * Resolve the interface language for a request.
 *
 * Walks the header in the reader's order of preference and takes the first
 * language that both *this site supports* (`available`) and we have a catalog
 * for. Falls back to `fallback`, which the config sets and which defaults to
 * English — a reader whose language we do not ship still gets a usable page.
 */
export function resolveUiLanguage(
  header: string | undefined | null,
  fallback: UiLanguage = DEFAULT_UI_LANGUAGE,
  available: readonly UiLanguage[] = UI_LANGUAGES,
): UiLanguage {
  for (const tag of parseAcceptLanguage(header)) {
    const primary = tag.split('-')[0];
    const match = available.find((language) => language === primary);
    if (match) return match;
  }
  return fallback;
}

/**
 * The catalog for a language, with `_config.yml` overrides applied last.
 *
 * Unknown keys fall through to English before the raw key is returned, so a key
 * that exists only in the English catalog still renders English text under a
 * Chinese UI instead of the literal key.
 */
export function uiCatalog(
  language: UiLanguage,
  overrides: Record<string, string> = {},
): Record<string, string> {
  return { ...UI_STRINGS_EN, ...UI_STRINGS[language], ...overrides };
}

/**
 * Look up one key.
 *
 * Order: config override → requested catalog → English catalog → the key itself
 * (so a typo is visible rather than blank).
 */
export function uiString(
  language: UiLanguage,
  key: string,
  overrides: Record<string, string> = {},
): string {
  return (
    overrides[key] ??
    UI_STRINGS[language]?.[key] ??
    UI_STRINGS_EN[key] ??
    key
  );
}
