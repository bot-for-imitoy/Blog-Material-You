/**
 * locale.test.ts — the language-negotiation rule, without Express or the DOM.
 *
 *   node --test src/lib/locale.test.ts     (npm test)
 *
 * These cases are the ones that decide what a reader sees, so they are worth
 * pinning: the header shapes are copied from real browsers and from `curl`
 * (which sends no header at all).
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  englishVariant,
  localizedText,
  parseAcceptLanguage,
  preferredContentLanguage,
} from './locale.ts';

test('parseAcceptLanguage orders by q-value', () => {
  assert.deepEqual(parseAcceptLanguage('en-US,en;q=0.9,zh-CN;q=0.8'), ['en-us', 'en', 'zh-cn']);
  assert.deepEqual(parseAcceptLanguage('zh-CN,zh;q=0.9,en;q=0.8'), ['zh-cn', 'zh', 'en']);
});

test('parseAcceptLanguage keeps header order for equal q-values', () => {
  assert.deepEqual(parseAcceptLanguage('fr,en,de'), ['fr', 'en', 'de']);
});

test('parseAcceptLanguage drops wildcards and q=0', () => {
  assert.deepEqual(parseAcceptLanguage('*'), []);
  assert.deepEqual(parseAcceptLanguage('en;q=0,zh;q=0.5'), ['zh']);
  assert.deepEqual(parseAcceptLanguage(''), []);
  assert.deepEqual(parseAcceptLanguage(undefined), []);
});

test('englishVariant needs a body, not just a title', () => {
  const chineseOnly = { title: '中文', titleEn: 'English', content: '正文', contentEn: '' };
  assert.equal(englishVariant(chineseOnly), null);

  const whitespaceOnly = { title: '中文', titleEn: 'English', content: '正文', contentEn: '   \n' };
  assert.equal(englishVariant(whitespaceOnly), null);
});

test('englishVariant reuses the Chinese title when only the body is translated', () => {
  const bodyOnly = { title: '中文标题', titleEn: '', content: '正文', contentEn: 'Body' };
  assert.deepEqual(englishVariant(bodyOnly), { title: '中文标题', content: 'Body' });
});

test('englishVariant trims the English title', () => {
  const both = { title: '中文标题', titleEn: '  English title  ', content: '正文', contentEn: 'Body' };
  assert.deepEqual(englishVariant(both), { title: 'English title', content: 'Body' });
});

// ===== content preference (what a reader is shown) =====

test('content: Chinese readers keep Chinese, everyone else gets the default', () => {
  assert.equal(preferredContentLanguage('zh-CN,zh;q=0.9'), 'zh');
  assert.equal(preferredContentLanguage('zh-TW'), 'zh');
  assert.equal(preferredContentLanguage('en-US,en;q=0.9'), 'en');
  // French has no version of anything we publish, so the default applies.
  assert.equal(preferredContentLanguage('fr-FR,fr;q=0.9'), 'en');
});

test('content: no Accept-Language falls back to English too', () => {
  // This is the flip the site asked for: a crawler or the static build now gets
  // English wherever an English version exists.
  assert.equal(preferredContentLanguage(undefined), 'en');
  assert.equal(preferredContentLanguage(''), 'en');
  assert.equal(preferredContentLanguage('*'), 'en');
});

test('content: the configured default is honoured', () => {
  assert.equal(preferredContentLanguage(undefined, 'zh'), 'zh');
  assert.equal(preferredContentLanguage('fr-FR', 'zh'), 'zh');
  // An explicit English preference still wins over a Chinese default.
  assert.equal(preferredContentLanguage('en-GB', 'zh'), 'en');
  // ...and an explicit Chinese preference wins over an English default.
  assert.equal(preferredContentLanguage('zh-CN', 'en'), 'zh');
});

test('localizedText falls back to whatever version exists', () => {
  assert.equal(localizedText('en', '原文', 'Translation'), 'Translation');
  // A Chinese-only item stays Chinese on an English-preferring request.
  assert.equal(localizedText('en', '原文', ''), '原文');
  assert.equal(localizedText('en', '原文', '   '), '原文');
  // A Chinese reader never gets the translation, even when one exists.
  assert.equal(localizedText('zh', '原文', 'Translation'), '原文');
});

// ===== the unified rule, as the site describes it =====

test('one preference drives interface, article and list alike', () => {
  // Same header, same answer, whichever surface asks: Chinese readers stay
  // Chinese, everyone else is on the English side of the graph.
  const cases: Array<[string | undefined, 'en' | 'zh']> = [
    ['en-US,en;q=0.9', 'en'],
    ['fr-FR,fr;q=0.9', 'en'],
    ['ja-JP', 'en'],
    [undefined, 'en'],
    ['zh-CN,zh;q=0.9', 'zh'],
  ];
  for (const [header, expected] of cases) {
    assert.equal(preferredContentLanguage(header), expected, `header: ${header}`);
  }
});

test('a list item without a translation keeps its original title', () => {
  // What toSummary(preferEnglish) does per item, expressed on the text helper so
  // the fallback rule is pinned independently of the content loader.
  assert.equal(localizedText('en', '只有中文的文章', ''), '只有中文的文章');
  assert.equal(localizedText('en', '你好，世界', 'Hello, World'), 'Hello, World');
});
