export function canInspectLogins(vm, asset) {
  const config = asset?.auto_config
  const permissions = [
    'assets.view_asset',
    'perms.view_assetpermission',
    'accounts.view_account',
    'accounts.verify_account'
  ]
  return Boolean(
    !vm.$store.getters.currentOrgIsRoot &&
    asset?.is_active &&
    config?.ansible_enabled &&
    config?.verify_account_enabled &&
    config?.verify_account_method === 'verify_account_posix' &&
    asset.protocols?.some((protocol) => protocol.name === 'ssh') &&
    permissions.every((perm) => vm.$hasPerm(perm))
  )
}

export function filterLogins(rows, search, onlyIssues) {
  const keyword = search.trim().toLowerCase()
  return rows.filter(
    (row) =>
      (!onlyIssues || row.status !== 'ok') &&
      [row.user, row.username, row.account].some((name) => name.toLowerCase().includes(keyword))
  )
}
