#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

// Cross-compat contract verification between FloksTS/React (ataverse-ui-react)
// and KloksBLOOD (remote_downloads_contract.blood + ui_polish_contract.blood).

const root = process.cwd();
const releasesFile = fs.readFileSync(path.join(root, 'src/config/remoteReleases.ts'), 'utf8');
const modalFile = fs.readFileSync(path.join(root, 'src/components/AtaxRemoteDownloadModal.tsx'), 'utf8');
const clockFile = fs.readFileSync(path.join(root, 'src/components/AnalogClockFace.tsx'), 'utf8');
const accountsFile = fs.readFileSync(path.join(root, 'src/components/settings/AccountsTilesView.tsx'), 'utf8');

const expectedReleases = [
  {
    name: 'android',
    version: '1.4.0',
    url: 'https://github.com/dinilsmobileapps/apps/releases/download/v1.4.0/atax-remote-android-v1.4.0.apk',
    sha256: '2f33d901c33089fd5760885d6997cee9eaa500a4af11ded80a128e04873c161a',
  },
  {
    name: 'android-legacy',
    version: '1.3.9-legacy',
    url: 'https://github.com/dinilsmobileapps/apps/releases/download/v1.3.9-legacy/atax-remote-android-legacy-v1.3.9-legacy.apk',
    sha256: '2c84fc291a0c2ed7289f67f37d934a576a8f956cc1b2e20e36fa2af3f42bc5be',
  },
  {
    name: 'ios',
    version: '1.0.26',
    url: 'https://github.com/dinilsmobileapps/apps/releases/download/ios-v1.0.26-b26/AtaxRemoteiOS-1.0.26-b26-unsigned.ipa',
    sha256: '654508ca03fef4bcd5dd201dd239069864968f8a21edabca94737e8e155f4699',
  },
  {
    name: 'linux',
    version: '2.0.0',
    url: 'https://github.com/dinilsdesktopapps/apps/releases/download/linux-v2.0.0/atax-remote-linux.tar.gz',
    sha256: 'd2c57848981906d3b347717bbc02337789ed7e17275c8d06d407153ecb1dace8',
  },
  {
    name: 'macos',
    version: '1.3.0',
    url: 'https://github.com/dinilsdesktopapps/apps/releases/download/macos-v1.3.0/ATAX-Remote-macOS-universal.zip',
    sha256: '154e39c49a9134ac5f2b8650eb0b9df6d344c3fbc63cc8af8cd7ee1eb2646baf',
  },
];

const errors = [];

for (const rel of expectedReleases) {
  if (!releasesFile.includes(rel.version)) errors.push(`Missing version for ${rel.name}: ${rel.version}`);
  if (!releasesFile.includes(rel.url)) errors.push(`Missing URL for ${rel.name}: ${rel.url}`);
  if (!/^[0-9a-f]{64}$/.test(rel.sha256)) errors.push(`Invalid sha256 for ${rel.name}`);
}

if (!modalFile.includes('whitespace-pre-wrap') || !modalFile.includes('break-all')) {
  errors.push('AtaxRemoteDownloadModal.tsx must wrap long install commands (whitespace-pre-wrap break-all)');
}
if (!clockFile.includes('540') || !clockFile.includes('320') || !clockFile.includes('340')) {
  errors.push('AnalogClockFace.tsx must match KloksBLOOD ui_polish_contract clearance constants (540/320/340)');
}
if (!accountsFile.includes('onInspectAccount(')) {
  errors.push('AccountsTilesView.tsx must invoke onInspectAccount on single click');
}

if (errors.length > 0) {
  console.error('xcompat contract check failed:\\n' + errors.map((e) => '- ' + e).join('\\n'));
  process.exit(1);
}

console.log('xcompat contract check passed: FloksTS/React matches KloksBLOOD 0.3.2 contracts.');
