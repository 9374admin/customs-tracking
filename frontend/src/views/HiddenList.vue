<template>
  <div>
    <div style="background: linear-gradient(135deg, #4a4a4a, #6b6b6b); padding: 16px 24px; border-radius: 8px 8px 0 0; display: flex; justify-content: space-between; align-items: center; margin-bottom: 0;">
      <div style="display: flex; align-items: center; gap: 16px;">
        <span style="font-size: 28px; font-weight: 900; color: #fff; letter-spacing: 3px; text-shadow: 2px 2px 4px rgba(0,0,0,0.3);">OCULTOS</span>
        <span style="font-size: 14px; color: #d0d0d0;">Processos Ocultados</span>
      </div>
      <div style="display: flex; gap: 8px;">
        <button :style="type === 'importa' ? 'background: #006400; color: #fff; border: 1px solid #006400; font-weight: 700;' : 'background: #fff; color: #606266; border: 1px solid #dcdfe6;'" style="padding: 6px 16px; border-radius: 4px; cursor: pointer; font-size: 14px;" @click="switchType('importa')">Importa</button>
        <button :style="type === 'exporta' ? 'background: #1a5276; color: #fff; border: 1px solid #1a5276; font-weight: 700;' : 'background: #fff; color: #606266; border: 1px solid #dcdfe6;'" style="padding: 6px 16px; border-radius: 4px; cursor: pointer; font-size: 14px;" @click="switchType('exporta')">Exporta</button>
      </div>
    </div>

    <el-card style="border-radius: 0 0 8px 8px; margin-top: 0;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
        <el-input v-model="search" placeholder="Buscar..." clearable style="width: 300px;" prefix-icon="Search" @input="debouncedSearch" />
        <span style="font-size: 14px; color: #909399;">{{ total }} processo(s) oculto(s)</span>
      </div>

      <el-table :data="data" stripe border v-loading="loading" max-height="calc(100vh - 260px)" empty-text="Nenhum processo oculto">
        <el-table-column prop="seq_no" label="Nº" width="60" sortable align="center" />
        <el-table-column :label="type === 'importa' ? 'Empresa' : 'Cliente'" width="120">
          <template #default="{ row }">{{ type === 'importa' ? row.empresa : row.cliente }}</template>
        </el-table-column>
        <el-table-column label="BL" width="140">
          <template #default="{ row }">{{ type === 'importa' ? row.bl_number : row.bl }}</template>
        </el-table-column>
        <el-table-column v-if="type === 'importa'" label="Contentor" width="120">
          <template #default="{ row }">{{ row.container_number }}</template>
        </el-table-column>
        <el-table-column v-if="type === 'importa'" label="Prevista" width="100">
          <template #default="{ row }">{{ formatDate(row.prevista_date) }}</template>
        </el-table-column>
        <el-table-column v-if="type === 'exporta'" label="Destino" width="100">
          <template #default="{ row }">{{ row.destino }}</template>
        </el-table-column>
        <el-table-column v-if="type === 'exporta'" label="Partida" width="100">
          <template #default="{ row }">{{ formatDate(row.partida_date) }}</template>
        </el-table-column>
        <el-table-column v-if="type === 'exporta'" label="Chegado" width="100">
          <template #default="{ row }">{{ formatDate(row.chegado_date) }}</template>
        </el-table-column>
        <el-table-column label="Oculto em" width="160">
          <template #default="{ row }">{{ formatDateTime(row.updated_at) }}</template>
        </el-table-column>
        <el-table-column label="Ações" width="160" align="center" fixed="right">
          <template #default="{ row }">
            <el-button size="small" type="primary" @click="restore(row)" v-if="auth.canEdit">Restaurar</el-button>
            <el-button size="small" type="danger" @click="remove(row)" v-if="auth.isAdmin">Eliminar</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div style="display: flex; justify-content: center; margin-top: 16px;">
        <el-pagination v-model:current-page="page" :page-size="limit" :total="total" layout="prev, pager, next, total" @current-change="loadData" />
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useAuthStore } from '../stores/auth'
import axios from 'axios'
import { ElMessage, ElMessageBox } from 'element-plus'
import { formatDateTime } from '../assets/constants'
import { feedback, successFeedback } from '../utils/feedback'

const auth = useAuthStore()
const type = ref('importa')
const data = ref([])
const total = ref(0)
const page = ref(1)
const limit = ref(50)
const search = ref('')
const loading = ref(false)

let debounceTimer = null
function debouncedSearch() {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => { page.value = 1; loadData() }, 300)
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  const parts = dateStr.split('-')
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`
  return dateStr
}

function switchType(t) {
  feedback()
  type.value = t
  page.value = 1
  loadData()
}

async function loadData() {
  loading.value = true
  try {
    const base = type.value === 'importa' ? '/api/processes' : '/api/exporta'
    const res = await axios.get(base, { params: { search: search.value, page: page.value, limit: limit.value, includeHidden: 'only' } })
    data.value = res.data.data
    total.value = res.data.total
  } catch (e) {
    ElMessage.error('Erro ao carregar dados')
  } finally {
    loading.value = false
  }
}

async function restore(row) {
  try {
    await ElMessageBox.confirm('Restaurar este processo para a lista principal?', 'Confirmação', { type: 'info', confirmButtonText: 'Sim', cancelButtonText: 'Não' })
    const base = type.value === 'importa' ? '/api/processes' : '/api/exporta'
    await axios.put(`${base}/${row.id}`, { category: '' })
    ElMessage.success('Processo restaurado')
    successFeedback()
    loadData()
  } catch (e) {}
}

async function remove(row) {
  try {
    await ElMessageBox.confirm(`Eliminar definitivamente o processo ${row.seq_no}?`, 'Atenção', { type: 'warning' })
    const base = type.value === 'importa' ? '/api/processes' : '/api/exporta'
    await axios.delete(`${base}/${row.id}`)
    ElMessage.success('Processo eliminado')
    feedback()
    loadData()
  } catch (e) {}
}

onMounted(() => {
  loadData()
})
</script>