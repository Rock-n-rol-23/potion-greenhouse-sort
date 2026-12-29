/** Builds each platform target and writes a zip with index.html at the root. */

import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';

const targets = [
  ['pages', 'dist', ''],
  ['poki', 'dist-poki', 'poki'],
  ['yandex', 'dist-yandex', 'yandex'],
  ['crazygames', 'dist-crazygames', 'crazygames'],
  ['gamedistribution', 'dist-gamedistribution', 'gamedistribution'],
  ['vk', 'dist-vk', 'vk'],
  ['ok', 'dist-ok', 'ok'],
];

mkdirSync('dist-zips', { recursive: true });

for (const [name, dir, mode] of targets) {
  const args = ['vite', 'build', '--outDir', dir];
  if (mode) args.push('--mode', mode);
  const build = spawnSync('npx', args, { stdio: 'inherit' });
  if (build.status !== 0) process.exit(build.status ?? 1);
  const zip = `dist-zips/moon-alembic-${name}.zip`;
  rmSync(zip, { force: true });
  const packed = spawnSync('python3', ['-c', `
import os, zipfile
root = ${JSON.stringify(dir)}
out = ${JSON.stringify(zip)}
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for folder, _, files in os.walk(root):
        for name in files:
            path = os.path.join(folder, name)
            z.write(path, os.path.relpath(path, root))
`], { stdio: 'inherit' });
  if (packed.status !== 0) process.exit(packed.status ?? 1);
  console.log('wrote', zip);
}

writeFileSync('dist-zips/README.txt', 'Each zip has index.html at the root. Upload the zip for that platform.\n');
