<template>
  <BaseExecutionList
    :automation-route="automationRoute"
    :resource-label="resourceLabel"
    :custom-actions="customActions"
    :detail-drawer="detailDrawer"
    :detail-route="detailRoute"
    :resource="resource"
    :url="url"
  />
</template>

<script>
import { h } from 'vue'
import { openTaskPage } from '@/utils/jms/index'
import BaseExecutionList from '@/views/accounts/Automation/BaseExecutionList.vue'

export default {
  name: 'AccountPushExecutionList',
  components: {
    BaseExecutionList
  },
  data() {
    return {
      url: '/api/v1/accounts/push-account-executions/',
      automationRoute: 'AccountPushDetail',
      detailRoute: 'AccountPushExecutionDetail',
      resource: 'pushaccountexecution',
      resourceLabel: this.$t('AccountPushExecution'),
      detailDrawer: () => import('@/views/accounts/AccountPush/ExecutionDetail/index.vue'),
      retrying: new Set(),
      customActions: [
        {
          name: 'retry',
          keepInline: true,
          type: 'warning',
          title: this.$t('Retry'),
          tip: this.$t('RetryFailedPushes'),
          has: ({ row }) =>
            ['failed', 'error'].includes(row.status?.value) &&
            !!row.date_finished &&
            !this.$store.getters.currentOrgIsRoot &&
            this.$hasPerm('accounts.view_pushaccountexecution') &&
            this.$hasPerm('accounts.view_pushsecretrecord') &&
            this.$hasPerm('accounts.push_account'),
          can: ({ row }) => !this.retrying.has(row.id),
          callback: ({ row, reload }) => this.retryPush(row, reload)
        },
        {
          name: 'record',
          title: this.$t('Record'),
          can: this.$hasPerm('accounts.view_pushsecretrecord'),
          callback: ({ row }) =>
            this.$router.push({
              name: 'AccountPush',
              query: {
                tab: 'AccountPushRecord',
                execution_id: row.id
              }
            })
        }
      ]
    }
  },
  methods: {
    async retryPush(row, reload) {
      if (this.retrying.has(row.id)) return
      this.retrying.add(row.id)
      const url = `${this.url}${row.id}/retry/`
      try {
        const { count, targets, account_ids: accountIds } = await this.$axios.get(url)
        if (!count) return this.$message.info(this.$t('NoFailedPushesToRetry'))

        const preview = count > targets.length ? [...targets, '…'] : targets
        const message = h('div', [
          h('p', this.$t('RetryPushConfirm', { count })),
          h(
            'ul',
            { style: { paddingLeft: '18px', margin: '8px 0 0' } },
            preview.map((target) => h('li', target))
          )
        ])
        await this.$confirm(message, this.$t('RetryFailedPushes'), {
          type: 'warning',
          confirmButtonText: this.$t('Retry')
        })
        const result = await this.$axios.post(url, { account_ids: accountIds })
        if (result.busy) return this.$message.info(this.$t('ProcessingMessage'))
        if (!result.count) return this.$message.info(this.$t('NoFailedPushesToRetry'))
        this.$message.success(this.$t('RetryPushSubmitted', { count: result.count }))
        openTaskPage(result.task)
        reload()
      } catch (error) {
        // The request interceptor displays HTTP errors.
        if (error !== 'cancel' && error !== 'close' && !error?.response) {
          this.$message.error(this.$t('ServerBusyRetry'))
        }
      } finally {
        this.retrying.delete(row.id)
      }
    }
  }
}
</script>
