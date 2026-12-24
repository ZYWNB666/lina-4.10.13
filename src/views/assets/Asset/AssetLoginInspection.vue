<template>
  <Dialog
    :visible="true"
    :title="`${$t('LoginInspection')} · ${asset.name}`"
    :close-on-click-modal="false"
    width="880px"
    top="8vh"
    @update:visible="$emit('close')"
  >
    <div class="inspection">
      <el-alert :title="$t('LoginInspectionHint')" :closable="false" type="info" show-icon />
      <div v-if="busy" role="status">
        <el-icon class="is-loading"><Loading /></el-icon>
        {{
          report.total
            ? $t('InspectionProgress', report)
            : $t(report.state === 'queued' ? 'Queued' : 'Loading')
        }}
        <el-progress
          v-if="report.total"
          :percentage="Math.floor((100 * report.checked) / report.total)"
        />
      </div>
      <el-alert
        v-else-if="report.state !== 'finished'"
        type="error"
        :closable="false"
        :title="$t('InspectionFailed')"
        show-icon
      />
      <template v-else-if="report.rows.length">
        <div class="summary" role="status">
          <strong>{{ $t('InspectionSummary', report) }}</strong>
          <span>{{ new Date(report.finished_at).toLocaleString() }}</span>
        </div>
        <div class="filters">
          <el-input v-model="search" :placeholder="$t('Search')" prefix-icon="Search" clearable />
          <el-checkbox v-model="onlyIssues"
            >{{ $t('InspectionOnlyIssues') }} ({{ issues }})</el-checkbox
          >
        </div>
        <el-table :data="pageRows" max-height="43vh" :empty-text="$t('NoData')">
          <el-table-column prop="user" :label="$t('User')" min-width="120" show-overflow-tooltip />
          <el-table-column
            prop="username"
            :label="$t('Username')"
            min-width="130"
            show-overflow-tooltip
          />
          <el-table-column
            prop="account"
            :label="$t('Account')"
            min-width="140"
            show-overflow-tooltip
          />
          <el-table-column :label="$t('Status')" min-width="200">
            <template #default="{ row }">
              <el-tag :type="status(row).type">{{ $t(status(row).label) }}</el-tag>
            </template>
          </el-table-column>
        </el-table>
        <el-pagination
          v-if="rows.length > pageSize"
          v-model:current-page="page"
          :page-size="pageSize"
          :total="rows.length"
          layout="total, prev, pager, next"
        />
      </template>
      <el-empty v-else :description="$t('InspectionEmpty')" :image-size="70" />
    </div>
    <template #footer>
      <el-button @click="$emit('close')">{{ $t('Close') }}</el-button>
      <el-button type="primary" :disabled="busy" @click="start">{{ $t('InspectAgain') }}</el-button>
    </template>
  </Dialog>
</template>

<script>
import Dialog from '@/components/Dialog/index.vue'
import { filterLogins } from './loginInspection'

const statuses = {
  ok: { label: 'InspectionOK', type: 'success' },
  home: { label: 'InspectionHome', type: 'danger' },
  rejected: { label: 'InspectionRejected', type: 'danger' },
  missing: { label: 'InspectionMissing', type: 'danger' },
  missing_secret: { label: 'InspectionNoSecret', type: 'warning' },
  unreachable: { label: 'InspectionUnreachable', type: 'warning' },
  manual: { label: 'InspectionManual', type: 'info' },
  unknown: { label: 'InspectionUnknown', type: 'warning' }
}

export default {
  name: 'AssetLoginInspection',
  components: { Dialog },
  props: {
    asset: { type: Object, required: true }
  },
  emits: ['close'],
  data() {
    return {
      onlyIssues: false,
      page: 1,
      pageSize: 50,
      search: '',
      report: { state: 'queued' },
      timer: null,
      disposed: false
    }
  },
  computed: {
    busy() {
      return ['queued', 'running'].includes(this.report.state)
    },
    rows() {
      return filterLogins(this.report.rows, this.search, this.onlyIssues)
    },
    pageRows() {
      return this.rows.slice((this.page - 1) * this.pageSize, this.page * this.pageSize)
    },
    issues() {
      return this.report.rows.filter((row) => row.status !== 'ok').length
    }
  },
  watch: {
    search() {
      this.page = 1
    },
    onlyIssues() {
      this.page = 1
    },
    '$store.getters.currentOrg.id'() {
      this.$emit('close')
    },
    'asset.id'() {
      this.$emit('close')
    }
  },
  mounted() {
    this.start()
  },
  beforeUnmount() {
    this.disposed = true
    clearTimeout(this.timer)
  },
  methods: {
    status(row) {
      return statuses[row.status] || statuses.unknown
    },
    async start() {
      const url = `/api/v1/accounts/assets/${this.asset.id}/login-inspection/`
      this.report = { state: 'queued' }
      this.page = 1
      this.search = ''
      this.onlyIssues = false
      try {
        const { task } = await this.$axios.post(url, {})
        if (!this.disposed) await this.poll(`${url}${task}/`)
      } catch {
        this.report = { state: 'failed' }
      }
    },
    async poll(url) {
      try {
        const report = await this.$axios.get(url)
        if (this.disposed) return
        this.report = report
        if (this.busy) this.timer = setTimeout(() => this.poll(url), 1800)
      } catch {
        this.report = { state: 'failed' }
      }
    }
  }
}
</script>

<style scoped lang="scss">
.inspection {
  display: flex;
  flex-direction: column;
  gap: 15px;

  .filters,
  .summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px;
  }

  .summary span {
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }

  .el-input {
    max-width: 270px;
  }

  .el-tag {
    white-space: normal;
    height: auto;
    min-height: 23px;
    line-height: 1.5;
  }
}
</style>
