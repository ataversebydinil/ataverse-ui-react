import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const CONFIG_PATH = resolve(process.cwd(), 'src/config/remoteReleases.ts');
const source = readFileSync(CONFIG_PATH, 'utf8');

function extractConst(name) {
  const re = new RegExp(`export const ${name} = ['"\`]([^'"\`]+)['"\`]`);
  const match = source.match(re);
  if (!match) {
    throw new Error(`Missing constant ${name} in src/config/remoteReleases.ts`);
  }
  return match[1];
}

function interpolate(expr) {
  return expr.replace(/\$\{([A-Z0-9_]+)\}/g, (_, key) => interpolate(extractConst(key)));
}

const targets = [
  { id: 'macos', url: interpolate(extractConst('MACOS_DOWNLOAD_URL')) },
  { id: 'android', url: interpolate(extractConst('ANDROID_DOWNLOAD_URL')) },
  { id: 'android-legacy', url: interpolate(extractConst('ANDROID_LEGACY_DOWNLOAD_URL')) },
  { id: 'ios', url: interpolate(extractConst('IOS_DOWNLOAD_URL')) },
  { id: 'linux-script', url: interpolate(extractConst('LINUX_INSTALL_SCRIPT_URL')) },
  { id: 'linux-archive', url: interpolate(extractConst('LINUX_ARCHIVE_URL')) },
];

async function checkUrl(url) {
  const head = await fetch(url, { method: 'HEAD', redirect: 'follow' }).catch(() => null);
  if (head && head.ok) {
    return { status: head.status, finalUrl: head.url, ok: true };
  }
  const get = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    headers: { Range: 'bytes=0-0' },
  });
  return { status: get.status, finalUrl: get.url, ok: get.ok };
}

let failed = 0;
for (const target of targets) {
  try {
    const res = await checkUrl(target.url);
    const label = res.ok ? 'OK' : 'FAIL';
    console.log(`[${label}] ${target.id} -> HTTP ${res.status} (${target.url})`);
    if (!res.ok) failed += 1;
  } catch (err) {
    console.error(`[FAIL] ${target.id} -> ${err instanceof Error ? err.message : String(err)} (${target.url})`);
    failed += 1;
  }
}

if (failed > 0) {
  console.error(`\nDownload link check failed for ${failed}/${targets.length} asset(s).`);
  process.exit(1);
}

console.log(`\nAll ${targets.length} download links returned OK.`);
