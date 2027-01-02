import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_CONTRACT_VERSION,
  evaluateAppPolicy,
  resolvePreferredSurfaceMode,
  type Application,
  type AppPolicy,
} from './appService.ts';

test('appService.ts mirrors app.v1 policy evaluation rules', () => {
  assert.equal(APP_CONTRACT_VERSION, 'app.v1');

  const policy: AppPolicy = {
    trustedMachine: true,
    allowNativeApps: true,
    allowAnyInstalled: false,
    allowlist: ['com.apple.calculator'],
    hardDeniedApps: ['com.blocked.tool'],
  };

  assert.equal(evaluateAppPolicy(policy, 'com.apple.calculator'), 'allowed');
  assert.equal(evaluateAppPolicy(policy, 'com.other.app'), 'denied_by_allowlist');
  assert.equal(evaluateAppPolicy(policy, 'com.blocked.tool'), 'hard_denied');
  assert.equal(
    evaluateAppPolicy({ ...policy, trustedMachine: false }, 'com.apple.calculator'),
    'trusted_machine_required',
  );
});

test('resolvePreferredSurfaceMode picks highest-fidelity supported surface mode', () => {
  const baseApp: Application = {
    appId: 'com.apple.calculator',
    name: 'Calculator',
    displayName: 'Calculator',
    platform: 'macos',
    kind: 'native',
    executable: '/System/Applications/Calculator.app',
    installed: true,
    surfaceModes: ['external', 'snapshot', 'stream'],
    capabilities: {
      launchable: true,
      terminatable: true,
      windowManageable: true,
      accessibilityInspectable: true,
      capturable: true,
      inputInjectable: true,
    },
  };

  assert.equal(resolvePreferredSurfaceMode(baseApp), 'stream');
  assert.equal(resolvePreferredSurfaceMode({ ...baseApp, surfaceModes: [] }), 'opaque');
});
