import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(projectRoot, 'dist');

// Сайт уже состоит из готовых HTML/CSS/JS. Сборка только собирает каталог публикации.
export async function copySite(destination) {
  await mkdir(destination, { recursive: true });
  for (const entry of ['index.html', 'optima', 'mochi-tetris', 'gdd']) {
    await cp(resolve(projectRoot, entry), resolve(destination, entry), { recursive: true });
  }
  await cp(resolve(projectRoot, 'public'), destination, { recursive: true });
  await writeFile(resolve(destination, '.nojekyll'), '');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await rm(output, { recursive: true, force: true });
  await copySite(output);
  console.log(`Статический сайт собран: ${output}`);
}
