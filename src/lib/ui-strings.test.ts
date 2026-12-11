/**
 * ui-strings.test.ts — catalog integrity and interface-language selection.
 *
 *   node --test src/lib/ui-strings.test.ts     (npm test)
 *
 * Two kinds of check:
 *   - the catalogs must stay in lockstep, because a key that exists only in one
 *     language is exactly how a UI ends up half-translated;
 *   - the negotiation must never return a language without a catalog, and must
 *     fall back to English (the documented default) otherwise.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { parseLanguageConfig, type LanguageSettings } from '../site-config.ts';
import {
  DEFAULT_UI_LANGUAGE,
  UI_LANGUAGES,
  UI_LANGUAGE_TAGS,
  UI_STRINGS,
  UI_STRINGS_EN,
  UI_STRINGS_ZH,
  resolveUiLanguage,
  uiCatalog,
  uiString,
} from './ui-strings.ts';

test('English is the default and the fallback', () => {
  assert.equal(DEFAULT_UI_LANGUAGE, 'en');
  assert.equal(resolveUiLanguage(undefined), 'en');
  assert.equal(resolveUiLanguage(''), 'en');
  assert.equal(resolveUiLanguage('*'), 'en');
});

test('a supported browser language wins', () => {
  assert.equal(resolveUiLanguage('en-US,en;q=0.9'), 'en');
  assert.equal(resolveUiLanguage('zh-CN,zh;q=0.9'), 'zh');
  assert.equal(resolveUiLanguage('zh-TW'), 'zh');
  assert.equal(resolveUiLanguage('en-GB'), 'en');
});

test('an unsupported browser language falls back to the default', () => {
  // The case the site actually has to handle: a French reader gets the English
  // interface rather than a blank page or an untranslated key.
  assert.equal(resolveUiLanguage('fr-FR,fr;q=0.9'), 'en');
  assert.equal(resolveUiLanguage('ja-JP,ja;q=0.9,en;q=0.8'), 'en');
  assert.equal(resolveUiLanguage('de'), 'en');
});

test('ordering still decides between two languages we ship', () => {
  assert.equal(resolveUiLanguage('zh-CN,zh;q=0.9,en;q=0.8'), 'zh');
  assert.equal(resolveUiLanguage('ja-JP,ja;q=0.9,zh;q=0.8,en;q=0.7'), 'zh');
  assert.equal(resolveUiLanguage('en;q=0.8,zh;q=0.9'), 'zh');
});

test('a narrowed `available` list is respected', () => {
  // A deployment that pins the interface to Chinese must not answer an English
  // browser with an English catalog.
  assert.equal(resolveUiLanguage('en-US', 'zh', ['zh']), 'zh');
  assert.equal(resolveUiLanguage('fr-FR', 'zh', ['zh']), 'zh');
  assert.equal(resolveUiLanguage('zh-CN', 'en', ['en']), 'en');
});

test('both catalogs cover the same keys', () => {
  const en = Object.keys(UI_STRINGS_EN).sort();
  const zh = Object.keys(UI_STRINGS_ZH).sort();
  assert.deepEqual(zh, en, 'zh catalog must have exactly the English key set');
  for (const language of UI_LANGUAGES) {
    assert.deepEqual(Object.keys(UI_STRINGS[language]).sort(), en);
  }
});

test('every shipped language has a BCP-47 tag', () => {
  for (const language of UI_LANGUAGES) {
    assert.ok(UI_LANGUAGE_TAGS[language], `missing tag for ${language}`);
  }
});

test('no catalog entry is accidentally empty', () => {
  // `postsYear` is deliberately empty: it is a prefix, not a phrase.
  const allowedEmpty = new Set(['postsYear']);
  for (const language of UI_LANGUAGES) {
    for (const [key, value] of Object.entries(UI_STRINGS[language])) {
      if (allowedEmpty.has(key)) continue;
      assert.notEqual(value.trim(), '', `${language}.${key} is empty`);
    }
  }
});

test('placeholders survive translation', () => {
  for (const key of ['comment_count', 'commentRateLimited', 'search_results_for']) {
    assert.match(UI_STRINGS_EN[key]!, /\{\w+\}/, `${key} lost its placeholder in en`);
    assert.match(UI_STRINGS_ZH[key]!, /\{\w+\}/, `${key} lost its placeholder in zh`);
  }
});

test('uiString walks catalog, English fallback, then the key', () => {
  assert.equal(uiString('en', 'nav_home'), 'Home');
  assert.equal(uiString('zh', 'nav_home'), '首页');
  // A key only the English catalog defines still renders English under a Chinese
  // UI rather than the literal key.
  assert.equal(uiString('zh', 'a_key_that_only_en_defines'), 'a_key_that_only_en_defines');
  assert.equal(uiString('en', 'nope_not_a_key'), 'nope_not_a_key');
});

test('config overrides win over every catalog', () => {
  const overrides = { nav_home: 'Start' };
  assert.equal(uiString('zh', 'nav_home', overrides), 'Start');
  assert.equal(uiCatalog('zh', overrides).nav_home, 'Start');
  // ...without leaking the override into the untouched keys.
  assert.equal(uiCatalog('zh', overrides).nav_posts, '文章');
});

const BASE: LanguageSettings = {
  ui: 'en',
  available: ['en', 'zh'],
  content: 'en',
  original: 'zh-CN',
};

test('the legacy `language: zh-CN` string still works', () => {
  // A bare string described the Markdown bodies, so it fills `original`; the
  // preference default stays English.
  assert.deepEqual(parseLanguageConfig('zh-CN', BASE), { ...BASE, original: 'zh-CN' });
  assert.deepEqual(parseLanguageConfig('en-US', BASE), { ...BASE, original: 'en-US' });
  // An unknown legacy tag still describes the bodies, so it is kept verbatim as
  // `original` (a Japanese blog must not label its articles `lang="zh-CN"`); the
  // preference default is unaffected.
  assert.deepEqual(parseLanguageConfig('ja-JP', BASE), { ...BASE, original: 'ja-JP' });
});

test('the structured form is parsed, filtered and clamped', () => {
  assert.deepEqual(
    parseLanguageConfig({ ui: 'zh', available: ['zh'], content: 'zh-CN' }, BASE),
    { ...BASE, ui: 'zh', available: ['zh'], content: 'zh' },
  );
  // Languages without a catalog are dropped instead of leaving gaps in the UI,
  // and the fallback is clamped into what is left (an `en` fallback would sneak
  // past a Chinese-only deployment).
  assert.deepEqual(
    parseLanguageConfig({ available: ['fr', 'zh', 'de'] }, BASE),
    { ...BASE, ui: 'zh', available: ['zh'] },
  );
  // An empty/garbage `available` means "everything shipped".
  assert.deepEqual(parseLanguageConfig({ available: [] }, BASE), BASE);
  // A fallback outside `available` is clamped into it.
  assert.deepEqual(
    parseLanguageConfig({ ui: 'en', available: ['zh'] }, BASE),
    { ...BASE, ui: 'zh', available: ['zh'] },
  );
  // Missing / wrong-typed input keeps the previous settings.
  assert.deepEqual(parseLanguageConfig(undefined, BASE), BASE);
  assert.deepEqual(parseLanguageConfig({ ui: 42, content: {} }, BASE), BASE);
});
