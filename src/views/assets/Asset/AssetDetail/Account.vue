<template>
  <div>
    <TwoCol>
      <AccountListTable
        v-bind="$attrs"
        ref="ListTable"
        :asset="object"
        :columns-default="columnsDefault"
        :has-clone="false"
        :has-import="false"
        :has-left-actions="true"
        :header-extra-actions="headerExtraActions"
        :url="iUrl"
      />
      <AssetLoginInspection
        v-if="inspectionVisible"
        :asset="object"
        @close="inspectionVisible = false"
      />
      <AccountTemplateDialog
        v-if="templateDialogVisible"
        v-model:visible="templateDialogVisible"
        :asset="object"
        :show-create="false"
        @on-confirm="onConfirm"
      />
    </TwoCol>
  </div>
</template>

<script>
import { AccountListTable } from '@/components'
import AccountTemplateDialog from '@/views/assets/Asset/AssetCreateUpdate/components/AccountTemplateDialog'
import { openTaskPage } from '@/utils/jms/index'
import TwoCol from '@/layout/components/Page/TwoColPage.vue'
import AssetLoginInspection from '../AssetLoginInspection.vue'
import { canInspectLogins } from '../loginInspection'

export default {
  name: 'Detail',
  components: {
    TwoCol,
    AssetLoginInspection,
    AccountListTable,
    AccountTemplateDialog
  },
  props: {
    object: {
      type: Object,
      default: () => {}
    },
    url: {
      type: String,
      default: ''
    },
    extraQuickActions: {
      type: Array,
      default: () => {
        return []
      }
    }
  },
  data() {
    return {
      title: this.$t('Test'),
      templateDialogVisible: false,
      inspectionVisible: false,
      columnsDefault: ['name', 'username', 'connect'],
      headerExtraActions: [
        {
          name: 'LoginInspection',
          title: this.$t('LoginInspection'),
          has: () => canInspectLogins(this, this.object),
          callback: () => {
            this.inspectionVisible = true
          }
        },
        {
          name: this.$t('AccountTemplate'),
          title: this.$t('AccountTemplate'),
          has: this.$hasLicense() || this.$route.name !== 'Applets',
          can: () =>
            this.$hasPerm('accounts.view_accounttemplate') && !this.$store.getters.currentOrgIsRoot,
          callback: () => {
            this.templateDialogVisible = true
          }
        }
      ],
      quickActions: [
        {
          title: this.$t('BatchTest'),
          attrs: {
            type: 'primary',
            label: this.$tc('Test'),
            disabled:
              ['clickhouse', 'redis', 'website', 'chatgpt'].indexOf(this.object.type.value) !==
                -1 || this.$store.getters.currentOrgIsRoot
          },
          callbacks: Object.freeze({
            click: () => {
              this.$axios
                .post(`/api/v1/accounts/accounts/tasks/`, {
                  action: 'verify',
                  assets: [this.object.id]
                })
                .then((res) => {
                  openTaskPage(res['task'])
                })
            }
          })
        },
        ...this.extraQuickActions
      ]
    }
  },
  computed: {
    iUrl() {
      return this.url || `/api/v1/accounts/accounts/?asset=${this.object.id}`
    }
  },
  methods: {
    onConfirm(data) {
      data = data?.map((i) => {
        i.asset = this.object.id
        return i
      })
      this.$axios.post(`/api/v1/accounts/accounts/`, data).then(() => {
        this.templateDialogVisible = false
        this.$refs.ListTable.addAccountSuccess()
        this.$message.success(this.$tc('AddSuccessMsg'))
      })
    }
  }
}
</script>
