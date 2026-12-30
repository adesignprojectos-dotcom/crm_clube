import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const CACHE_TTL_MS = 2000;
let cachedVersion: string | null = null;
let cachedAt = 0;

function collectFiles(root: string, out: string[] = []): string[] {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      collectFiles(full, out);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function fingerprintRoots(): string[] {
  const cwd = process.cwd();
  if (process.env['NODE_ENV'] === 'production') {
    return [path.join(cwd, 'dist')];
  }
  return [
    path.join(cwd, 'src'),
    path.join(cwd, 'server.ts'),
    path.join(cwd, 'vite.config.ts'),
    path.join(cwd, 'package.json'),
  ];
}

export function getAppVersion(): string {
  const now = Date.now();
  if (cachedVersion && now - cachedAt < CACHE_TTL_MS) {
    return cachedVersion;
  }

  const hash = crypto.createHash('sha1');
  hash.update(process.env['NODE_ENV'] === 'production' ? 'prod' : 'dev');
  hash.update(process.env['npm_package_version'] || '0.0.0');

  for (const root of fingerprintRoots()) {
    const files = fs.existsSync(root) && fs.statSync(root).isDirectory()
      ? collectFiles(root)
      : [root];
    for (const file of files.sort()) {
      try {
        const stat = fs.statSync(file);
        hash.update(path.relative(process.cwd(), file));
        hash.update(String(stat.mtimeMs));
        hash.update(String(stat.size));
      } catch {
        // Ficheiro pode desaparecer entre a listagem e o stat; ignorar.
      }
    }
  }

  cachedVersion = hash.digest('hex').slice(0, 16);
  cachedAt = now;
  return cachedVersion;
}
