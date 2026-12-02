// npm run package:php -> deploy/CAPSULE-PHP.zip (contents ready to extract into the site root).
import { cp, mkdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'deploy', 'php-package');
const archive = path.join(root, 'deploy', 'CAPSULE-PHP.zip');
execFileSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' });
await rm(dir, { recursive: true, force: true });
await mkdir(path.join(dir, 'api'), { recursive: true });
await cp(path.join(root, 'dist'), dir, { recursive: true });
await cp(path.join(root, 'hosting', 'site', '.htaccess'), path.join(dir, '.htaccess'));
await cp(path.join(root, 'hosting', 'site', 'api', 'index.php'), path.join(dir, 'api', 'index.php'));
await rm(archive, { force: true });
execFileSync('zip', ['-q', '-r', archive, '.'], { cwd: dir, stdio: 'inherit' });
console.log(`PHP hosting package: ${archive}`);
