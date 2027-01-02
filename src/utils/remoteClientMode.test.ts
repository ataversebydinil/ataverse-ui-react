import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildRemoteAgoraScope,
  parseAppDeepLink,
  REMOTE_FORBIDDEN_INTERNAL_TERMS,
} from './remoteClientMode';

test('parseAppDeepLink preserves pathname deep links and Remote Cloud-parity startup', () => {
  const remoteDefault = parseAppDeepLink('?mode=remote&workerId=mac-mini-1&platform=macos', '/');
  assert.equal(remoteDefault.isRemote, true);
  assert.equal(remoteDefault.tab, 'master');
  assert.equal(remoteDefault.remoteWorkerId, 'mac-mini-1');

  const pathTab = parseAppDeepLink('', '/terra');
  assert.equal(pathTab.isRemote, false);
  assert.equal(pathTab.tab, 'terra');

  const remoteLocalTab = parseAppDeepLink('?mode=remote&workerId=mac-mini-1&tab=local', '/');
  assert.equal(remoteLocalTab.tab, 'local');

  const cloudLocalBlocked = parseAppDeepLink('?tab=local', '/');
  assert.equal(cloudLocalBlocked.tab, 'master');
});

test('buildRemoteAgoraScope isolates Remote to direct Cloud channel and participant groups only', () => {
  const groups = [
    { groupId: 'grp_1', name: 'Ops', memberWorkerIds: ['mac-mini-1', 'linux-1'] },
    { groupId: 'grp_2', name: 'Other', memberWorkerIds: ['linux-1'] },
  ];
  const scope = buildRemoteAgoraScope({
    isRemote: true,
    remoteWorkerId: 'mac-mini-1',
    groups,
  });
  assert.equal(scope.shouldFetchFleetWorkers, false);
  assert.equal(scope.canManageGroups, false);
  assert.equal(scope.cloudChannelId, 'mac-mini-1');
  assert.deepEqual(scope.visibleGroups.map((g) => g.groupId), ['grp_1']);
});

test('Remote UI contains no global overlay mount or internal backend/ledger terms', () => {
  const root = process.cwd();
  const mainSrc = fs.readFileSync(path.join(root, 'src/main.tsx'), 'utf8');
  assert.equal(mainSrc.includes('AtaverseRemoteModeDock'), false);

  const deviceViewSrc = fs.readFileSync(path.join(root, 'src/components/RemoteWorkerDeviceView.tsx'), 'utf8').toLowerCase();
  for (const term of REMOTE_FORBIDDEN_INTERNAL_TERMS) {
    assert.equal(deviceViewSrc.includes(term), false, `Forbidden internal term found: ${term}`);
  }
});
