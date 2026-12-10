import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { JSDOM } from 'jsdom';
import { copySite } from '../scripts/build.js';

const source = new URL('../', import.meta.url);

test('Сборка содержит связанные страницы, стили, ES-модули и исходный тетрис', async (t) => {
  const output = await mkdtemp(join(tmpdir(), 'optima-build-'));
  t.after(() => rm(output, { recursive: true, force: true }));
  await copySite(output);
  await stat(join(output, '.nojekyll'));
  await stat(join(output, 'assets/aistudio/image_ba770930.png'));
  for (const html of ['index.html', 'optima/index.html', 'mochi-tetris/index.html']) {
    const path = join(output, html);
    const dom = new JSDOM(await readFile(path, 'utf8'));
    for (const element of dom.window.document.querySelectorAll('[href], [src]')) {
      const target = element.getAttribute('href') ?? element.getAttribute('src');
      if (/^(https?:|data:|#)/.test(target)) continue;
      await assert.doesNotReject(stat(resolve(dirname(path), target)), `${html} → ${target}`);
    }
    dom.window.close();
  }
  for (const file of await readdir(join(output, 'optima'))) {
    if (!file.endsWith('.js')) continue;
    const js = await readFile(join(output, 'optima', file), 'utf8');
    for (const [, target] of js.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
      await assert.doesNotReject(stat(resolve(output, 'optima', target)), `${file} → ${target}`);
    }
  }
  assert.deepEqual(
    await readFile(join(output, 'mochi-tetris/index.html')),
    await readFile(new URL('mochi-tetris/index.html', source)),
  );
});
