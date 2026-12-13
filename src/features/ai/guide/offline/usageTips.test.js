import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { canFlipTips, parseUsageTips, usageTipAt } from './usageTips.js';

const pages = parseUsageTips('# Text\n- ignored\n### Everywhere [global]\n- A || English\n- B\n### Movie [movie]\n- first\n- one\n- two\n- three\n## End\n- ignored');
function sequence(library, count) {
  return Array.from({ length: count }, (_, index) => usageTipAt(library, 'movie', index)?.en);
}
test('welcome once, then independent ordered cycles of local and global tips', () => {
  assert.deepEqual(sequence(pages, 12), ['first', 'one', 'two', 'three', 'English', 'one', 'two', 'B', 'three', 'one', 'English', 'two']);
});
test('editable and empty libraries', () => {
  const lib = new Map(pages);
  lib.set('movie', pages.get('movie').slice(0, 2));
  assert.deepEqual(sequence(lib, 5), ['first', 'one', 'English', 'one', 'B']);
  lib.set('movie', lib.get('movie').slice(0, 1));
  assert.deepEqual(sequence(lib, 4), ['first', 'English', 'B', 'English']);
  lib.set('movie', []);
  assert.deepEqual(sequence(lib, 3), ['English', 'B', 'English']);
  lib.delete('global');
  assert.deepEqual(sequence(lib, 1), [undefined]);
  lib.set('movie', pages.get('movie'));
  assert.deepEqual(sequence(lib, 5), ['first', 'one', 'two', 'three', 'one']);
  assert.equal(usageTipAt(lib, 'unlisted', 0), null);
});
test('page bullets can be moved, translated or written in Chinese only', () => {
  const catalog = parseUsageTips('### 测试 [test]\r\n- 修改后 || changed\r\n- 第二条');
  assert.deepEqual(catalog.get('test'), [
    { 'zh-CN': '修改后', en: 'changed' },
    { 'zh-CN': '第二条', en: '第二条' }
  ]);
});

test('first six are local, then finish the page before repeating from tip four', () => {
  const lib = new Map(pages);
  lib.set('movie', Array.from('123456789', en => ({ en })));
  assert.deepEqual(sequence(lib, 15), [...'123456', 'English', '7', '8', 'B', '9', '4', 'English', '5', '6']);
  lib.delete('global');
  assert.deepEqual(sequence(lib, 12), [...'123456789456']);
});

test('scoped global tips never leak into other pages or the next button', () => {
  const lib = parseUsageTips('### All [global]\n- [reading library] 书 || Book\n### Film [movie]\n- A\n### Text [reading]\n- B');
  assert.equal(canFlipTips(lib, 'movie'), false);
  assert.deepEqual(sequence(lib, 3), ['A', 'A', 'A']);
  assert.equal(canFlipTips(lib, 'reading'), true);
  assert.equal(usageTipAt(lib, 'reading', 1)['zh-CN'], '书');
  lib.set('movie', []);
  assert.equal(usageTipAt(lib, 'movie', 0), null);
});

test('each shipped page reaches every bilingual tip in order, including its eligible global tips', () => {
  const doc = parseUsageTips(readFileSync(new URL('./使用建议.md', import.meta.url), 'utf8'));
  const shared = doc.get('global');
  for (const tip of shared) {
    for (const page of tip.pages ?? []) assert.ok(doc.has(page), page);
  }
  for (const [page, tips] of doc) {
    for (const tip of tips) assert.ok(tip.en && tip.en !== tip['zh-CN'], tip.en);
    if (page === 'global') continue;
    const eligible = shared.filter(tip => !tip.pages || tip.pages.includes(page));
    const seen = Array.from({length: tips.length + 3 * eligible.length}, (_, i) => usageTipAt(doc, page, i));
    assert.deepEqual(seen.slice(0, Math.min(6, tips.length)), tips.slice(0, 6), page);
    assert.deepEqual([...new Set(seen.filter(t => !shared.includes(t)))], tips, page);
    assert.deepEqual([...new Set(seen.filter(t => shared.includes(t)))], eligible, page);
  }
});
