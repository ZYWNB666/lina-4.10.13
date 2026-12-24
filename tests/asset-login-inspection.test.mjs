import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canInspectLogins, filterLogins } from '../src/views/assets/Asset/loginInspection.js'

const asset = {
  is_active: true,
  protocols: [{ name: 'ssh' }],
  auto_config: {
    ansible_enabled: true,
    verify_account_enabled: true,
    verify_account_method: 'verify_account_posix'
  }
}

test('both inspection entry points require all read and verification permissions in an organization', () => {
  const vm = { $store: { getters: { currentOrgIsRoot: false } }, $hasPerm: () => true }
  assert.equal(canInspectLogins(vm, asset), true)
  for (const denied of [
    'assets.view_asset',
    'perms.view_assetpermission',
    'accounts.view_account',
    'accounts.verify_account'
  ]) {
    assert.equal(canInspectLogins({ ...vm, $hasPerm: (perm) => perm !== denied }, asset), false)
  }
  vm.$store.getters.currentOrgIsRoot = true
  assert.equal(canInspectLogins(vm, asset), false)
})

test('hide inspection when the asset cannot verify POSIX logins over SSH', () => {
  const vm = { $store: { getters: { currentOrgIsRoot: false } }, $hasPerm: () => true }
  for (const unsupported of [
    undefined,
    { ...asset, is_active: false },
    { ...asset, protocols: [{ name: 'rdp' }] },
    { ...asset, auto_config: { ...asset.auto_config, verify_account_enabled: false } },
    { ...asset, auto_config: { ...asset.auto_config, verify_account_method: 'verify_account_win' } }
  ]) {
    assert.equal(canInspectLogins(vm, unsupported), false)
  }
})

test('a successful shared login does not hide another failed or unconfirmed login for that user', () => {
  const rows = [
    { user: '张三', username: 'shared', account: 'key', status: 'ok' },
    { user: '张三', username: 'zhangsan', account: 'primary', status: 'home' },
    { user: '李四', username: 'lisi', account: '', status: 'missing' },
    { user: '王五', username: 'wangwu', account: 'test', status: 'unknown' }
  ]
  assert.deepEqual(filterLogins(rows, ' 张三 ', true), [rows[1]])
  assert.deepEqual(filterLogins(rows, 'ZHANG', false), [rows[1]])
  assert.deepEqual(filterLogins(rows, 'Primary', false), [rows[1]])
  assert.deepEqual(filterLogins(rows, '', true), rows.slice(1))
  assert.deepEqual(filterLogins(rows, '', false), rows)
})
