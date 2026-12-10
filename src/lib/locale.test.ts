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
import { englishVariant, parseAcceptLanguage, resolveLanguage } from './locale.ts';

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

test('resolveLanguage picks English for English readers', () => {
  assert.equal(resolveLanguage('en-US,en;q=0.9'), 'en');
  assert.equal(resolveLanguage('en'), 'en');
  assert.equal(resolveLanguage('en-GB'), 'en');
});

test('resolveLanguage picks the highest-priority supported language', () => {
  // A Chinese-preferring reader who would accept English still gets Chinese.
  assert.equal(resolveLanguage('zh-CN,zh;q=0.9,en;q=0.8'), 'zh');
  // A reader whose first choice we cannot serve falls through to the next one.
  assert.equal(resolveLanguage('fr-FR,fr;q=0.9,en;q=0.8'), 'en');
});

test('resolveLanguage falls back to the site language', () => {
  assert.equal(resolveLanguage(undefined), 'zh');
  assert.equal(resolveLanguage(''), 'zh');
  assert.equal(resolveLanguage('*'), 'zh');
  assert.equal(resolveLanguage('fr-FR'), 'zh');
  assert.equal(resolveLanguage('fr-FR', 'en'), 'en');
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
