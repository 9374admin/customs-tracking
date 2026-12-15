<template>
  <div>
    <div style="background: linear-gradient(135deg, #006400, #228b22); padding: 16px 24px; border-radius: 8px 8px 0 0; display: flex; justify-content: space-between; align-items: center; margin-bottom: 0;">
      <div style="display: flex; align-items: center; gap: 16px;">
        <span style="font-size: 28px; font-weight: 900; color: #fff; letter-spacing: 3px; text-shadow: 2px 2px 4px rgba(0,0,0,0.3);">IMPORTA</span>
        <span style="font-size: 14px; color: #90ee90;">Processo de Importação</span>
      </div>
      <span style="font-size: 18px; color: #fff; font-weight: 700; font-variant-numeric: tabular-nums; padding: 6px 16px; background: rgba(255,255,255,0.15); border-radius: 8px; backdrop-filter: blur(4px);">
        {{ currentTime }}
      </span>
    </div>
    <el-card style="border-radius: 0 0 8px 8px; margin-top: 0;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <div style="display: flex; gap: 12px; align-items: center;">
          <el-input v-model="search" placeholder="Buscar por empresa, BL, contentor..." clearable style="width: 300px;" prefix-icon="Search" @input="debouncedSearch" />
          <el-select v-model="filterEmpresa" placeholder="Empresa" clearable filterable style="width: 200px;" @change="loadData">
            <el-option v-for="e in empresaGroups" :key="e" :label="e" :value="e" />
          </el-select>
        </div>
        <div style="display: flex; gap: 12px; align-items: center;">
          <span style="font-size: 15px; color: #409eff; font-weight: 700; font-variant-numeric: tabular-nums; padding: 4px 12px; background: #ecf5ff; border-radius: 6px;">
            {{ currentTime }}
          </span>
          <el-button @click="exportExcel" :loading="exporting"><el-icon><Download/></el-icon> Excel</el-button>
          <el-button @click="exportPDF" :loading="exporting"><el-icon><Download/></el-icon> PDF</el-button>
          <el-button type="primary" @click="showCreate = true" v-if="auth.canEdit"><el-icon><Plus/></el-icon> Novo Processo</el-button>
          <el-button type="danger" @click="batchDelete" v-if="auth.isAdmin" :disabled="selectedRows.length === 0"><el-icon><Delete/></el-icon> Eliminar ({{ selectedRows.length }})</el-button>
          <el-popover trigger="click" width="220" placement="bottom-end">
            <template #reference>
              <el-button><el-icon><View/></el-icon> Colunas ({{ ALL_COL_KEYS.length - hiddenCols.length }}/{{ ALL_COL_KEYS.length }})</el-button>
            </template>
            <div style="max-height: 400px; overflow-y: auto;">
              <div style="font-size: 12px; color: #909399; margin-bottom: 8px;">Clique para mostrar/ocultar:</div>
              <div v-for="key in ALL_COL_KEYS" :key="key" style="display: flex; justify-content: space-between; align-items: center; padding: 4px 0; border-bottom: 1px solid #f0f0f0;">
                <span style="font-size: 13px;">{{ getColLabel(key) }}</span>
                <el-button size="small" :type="isHidden(key) ? 'info' : 'success'" text @click="isHidden(key) ? showCol(key) : hideCol(key)">
                  {{ isHidden(key) ? 'Oculto' : 'Visível' }}
                </el-button>
              </div>
            </div>
          </el-popover>
        </div>
      </div>

      <div style="display: flex; gap: 6px; overflow-x: auto; padding: 6px 2px; margin-bottom: 10px; white-space: nowrap; border-bottom: 1px solid #ebeef5;">
        <button :style="filterEmpresa === '' ? 'background: #006400; color: #fff; border: 1px solid #006400; font-weight: 700;' : 'background: #fff; color: #606266; border: 1px solid #dcdfe6;'" style="padding: 5px 14px; border-radius: 4px; cursor: pointer; font-size: 13px; flex-shrink: 0;" @click="setCompanyTab('')">Todos</button>
        <button v-for="e in empresaGroups" :key="e" :style="filterEmpresa === e ? 'background: #006400; color: #fff; border: 1px solid #006400; font-weight: 700;' : 'background: #fff; color: #606266; border: 1px solid #dcdfe6;'" style="padding: 5px 14px; border-radius: 4px; cursor: pointer; font-size: 13px; flex-shrink: 0;" @click="setCompanyTab(e)">{{ e }}</button>
      </div>

      <div ref="topScrollbar" class="top-scrollbar" @scroll="onTopScroll">
        <div :style="{ width: tableContentWidth + 'px', height: '1px' }"></div>
      </div>

      <el-table ref="mainTable" :data="data" stripe border v-loading="loading"
        max-height="calc(100vh - 220px)"
        :row-class-name="rowClassName"
        :header-cell-class-name="headerCellClassName"
        @cell-dblclick="onCellDblClick"
        @selection-change="onSelectionChange">
        <el-table-column type="selection" width="40" v-if="auth.isAdmin" />
        <el-table-column prop="seq_no" label="Nº" width="50" sortable align="center" v-if="!isHidden('seq_no')">
          <template #default="{ row }">
            <div @dblclick="goToDetail(row)" style="cursor: pointer; font-weight: 700; font-size: 14px;">
              {{ row.seq_no }}
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="empresa" label="Empresa" width="90" :filters="empresaFilters" :filter-method="filterEmpresaMethod" filter-placement="bottom" v-if="!isHidden('empresa')">
          <template #default="{ row }">
            <el-input v-model="row.empresa" size="small" style="font-size: 13px;" @change="saveField(row, 'empresa')" v-if="auth.canEdit" />
            <span v-else>{{ row.empresa }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="bl_number" label="Nº BL" width="120" fixed="left" v-if="!isHidden('bl_number')">
          <template #default="{ row }">
            <div :style="isBlDuplicate(row) ? 'background: #0d3b66; padding: 2px 4px; border-radius: 3px; width: 100%;' : ''">
              <el-input v-model="row.bl_number" size="small" :style="isBlDuplicate(row) ? 'font-size: 16px; color: #fff; font-weight: 700; width: 100%; --el-fill-color-blank: transparent;' : 'font-size: 16px; width: 100%;'" @change="saveField(row, 'bl_number')" v-if="auth.canEdit" />
              <span v-else :style="isBlDuplicate(row) ? 'color: #fff; font-weight: 700; font-size: 16px;' : 'font-size: 16px;'">{{ row.bl_number }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="container_number" label="Nº Contentor" width="100" v-if="!isHidden('container_number')">
          <template #default="{ row }">
            <el-input v-model="row.container_number" size="small" style="font-size: 13px;" @change="saveField(row, 'container_number')" v-if="auth.canEdit" />
            <span v-else>{{ row.container_number }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="prevista_date" label="Prevista" width="100" sortable v-if="!isHidden('prevista_date')">
          <template #default="{ row }">
            <div :style="isPrevistaUrgent(row) ? 'background: #cc0000; color: #fff; font-weight: 700; padding: 2px 4px; border-radius: 3px; text-align: center;' : 'text-align: center;'">
              <el-date-picker v-model="row.prevista_date" type="date" value-format="YYYY-MM-DD" format="DD/MM/YYYY" size="small" style="width: 90px; font-size: 12px;" @change="saveField(row, 'prevista_date')" v-if="auth.canEdit" />
              <span v-else>{{ formatPrevista(row.prevista_date) }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="navio" label="NAVIO" width="90" v-if="!isHidden('navio')">
          <template #default="{ row }">
            <el-input v-model="row.navio" size="small" style="font-size: 12px;" @change="saveField(row, 'navio')" v-if="auth.canEdit" />
            <span v-else style="font-size: 12px;">{{ row.navio }}</span>
          </template>
        </el-table-column>
        <template v-for="step in STEP_NAMES" :key="step">
        <el-table-column :prop="step" :label="STEP_LABELS[step]" :width="step === 'du' ? 140 : 85" align="center" :class-name="getStepColClass(step)" v-if="!isHidden(step)">
          <template #header>
            <div style="display: flex; flex-direction: column; align-items: center; line-height: 1.2;">
              <span>{{ STEP_LABELS[step] }}</span>
              <span style="font-size: 10px; color: #006400; cursor: pointer; margin-top: 2px; font-weight: 700; max-width: 80px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" @click="editStepOwner(step)" :title="getStepOwner(step) || 'Definir responsável'">
                {{ getStepOwner(step) || 'Definir resp.' }}
              </span>
            </div>
          </template>
          <template #default="{ row }">
            <div :style="step === 'du' ? 'display: flex; flex-direction: row; align-items: center; gap: 4px; justify-content: flex-start;' : 'display: flex; flex-direction: column; align-items: center;'">
              <el-input v-if="step === 'du' && auth.canEdit" v-model="row.du_number" size="small" placeholder="R..." style="width: 90px; font-size: 12px; flex-shrink: 0;" @change="saveDuNumber(row)" />
              <span v-else-if="step === 'du' && row.du_number" style="font-size: 12px; color: #409eff; font-weight: 600;">{{ row.du_number }}</span>
              <el-dropdown trigger="click" @command="(cmd) => updateStepInList(row, step, cmd)" v-if="auth.canEdit && step !== 'du'">
                <el-tag :type="getStepTagType(row, step)" :style="getStepTagStyle(row, step)" style="cursor: pointer; min-width: 64px; text-align: center; display: inline-block; font-size: 12px; padding: 3px 6px;">
                  {{ getStepStatusShort(row, step) }}
                </el-tag>
                <template #dropdown>
                  <el-dropdown-menu>
                    <template v-if="step === 'inspecao'">
                      <el-dropdown-item command="selecionar">Por escolher</el-dropdown-item>
                      <el-dropdown-item command="inspection">Inspection</el-dropdown-item>
                      <el-dropdown-item command="liberado">Liberado</el-dropdown-item>
                    </template>
                    <template v-else-if="isCustomStep(step)">
                      <el-dropdown-item command="selecionar">Por escolher</el-dropdown-item>
                      <el-dropdown-item command="em_curso">Em candidatura</el-dropdown-item>
                      <el-dropdown-item command="fatura_emitida">Fatura emitida não paga</el-dropdown-item>
                      <el-dropdown-item command="pago">Pago</el-dropdown-item>
                    </template>
                    <template v-else>
                      <el-dropdown-item command="selecionar">Selecionar</el-dropdown-item>
                      <el-dropdown-item command="em_curso">Em curso</el-dropdown-item>
                      <el-dropdown-item command="concluido">Concluído</el-dropdown-item>
                    </template>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              <el-tag v-else-if="step !== 'du'" :type="getStepTagType(row, step)" :style="getStepTagStyle(row, step)" style="min-width: 64px; text-align: center; display: inline-block; font-size: 12px; padding: 3px 6px;">
                {{ getStepStatusShort(row, step) }}
              </el-tag>
              <div v-if="step !== 'du' && getStepOperatedCode(row, step)" style="font-size: 9px; margin-top: 2px; line-height: 1.2; white-space: nowrap;">
                <span style="color: #409eff; font-weight: 600;">{{ getStepOperatedCode(row, step) }}</span>
                <span style="color: #c0c4cc;"> {{ getStepOperatedTime(row, step) }}</span>
              </div>
              <div :style="step === 'du' ? 'display: flex; gap: 4px; align-items: center;' : 'margin-top: 2px; display: flex; gap: 4px; align-items: center;'">
                <el-icon :size="13" style="cursor: pointer; color: #409eff;" @click="openFileDialog(row.id, step)"><Paperclip /></el-icon>
                <span v-if="fileCount(row.id, step)" style="font-size: 10px; color: #006400; font-weight: 600; cursor: pointer;" @click="openFileDialog(row.id, step)">{{ fileCount(row.id, step) }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        </template>
        <el-table-column prop="entregue_date" label="Data Entrega" width="110" align="center" v-if="!isHidden('entregue_date')">
          <template #header>
            <div style="display: flex; flex-direction: column; align-items: center; line-height: 1.2;">
              <span>Data Entrega</span>
              <span style="font-size: 10px; color: #006400; cursor: pointer; margin-top: 2px; font-weight: 700; max-width: 100px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" @click="editStepOwner('entregue_date')" :title="getStepOwner('entregue_date') || 'Definir responsável'">
                {{ getStepOwner('entregue_date') || 'Definir resp.' }}
              </span>
            </div>
          </template>
          <template #default="{ row }">
            <div style="display: flex; flex-direction: column; align-items: center;">
              <el-date-picker v-model="row.entregue_date" type="date" value-format="YYYY-MM-DD" format="DD/MM/YYYY" size="small" style="width: 95px; font-size: 12px;" @change="saveEntregueDate(row)" v-if="auth.canEdit" />
              <span v-else style="font-size: 12px;">{{ formatPrevista(row.entregue_date) }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="entregue" label="Entregue" width="95" align="center" class-name="step-entregue-col" v-if="!isHidden('entregue')">
          <template #header>
            <div style="display: flex; flex-direction: column; align-items: center; line-height: 1.2;">
              <span>Entregue</span>
              <span style="font-size: 10px; color: #006400; cursor: pointer; margin-top: 2px; font-weight: 700; max-width: 90px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" @click="editStepOwner('entregue')" :title="getStepOwner('entregue') || 'Definir responsável'">
                {{ getStepOwner('entregue') || 'Definir resp.' }}
              </span>
            </div>
          </template>
          <template #default="{ row }">
            <div style="display: flex; flex-direction: column; align-items: center;">
              <el-dropdown trigger="click" @command="(cmd) => updateStepInList(row, 'entregue', cmd)" v-if="auth.canEdit">
                <el-tag :type="getEntregueTagType(row)" :style="getEntregueTagStyle(row)" style="cursor: pointer; min-width: 72px; text-align: center; display: inline-block; font-size: 12px; padding: 3px 6px;">
                  {{ getEntregueStatusShort(row) }}
                </el-tag>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="selecionar">Por escolher</el-dropdown-item>
                    <el-dropdown-item command="agendada">Entrega agendada</el-dropdown-item>
                    <el-dropdown-item command="concluida">Entrega concluída</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              <el-tag v-else :type="getEntregueTagType(row)" :style="getEntregueTagStyle(row)" style="min-width: 72px; text-align: center; display: inline-block; font-size: 12px; padding: 3px 6px;">
                {{ getEntregueStatusShort(row) }}
              </el-tag>
              <div v-if="getStepOperatedCode(row, 'entregue')" style="font-size: 9px; margin-top: 2px; line-height: 1.2; white-space: nowrap;">
                <span style="color: #409eff; font-weight: 600;">{{ getStepOperatedCode(row, 'entregue') }}</span>
                <span style="color: #c0c4cc;"> {{ getStepOperatedTime(row, 'entregue') }}</span>
              </div>
              <div style="margin-top: 2px; display: flex; gap: 4px; align-items: center;">
                <el-icon :size="13" style="cursor: pointer; color: #409eff;" @click="openFileDialog(row.id, 'entregue')"><Paperclip /></el-icon>
                <span v-if="fileCount(row.id, 'entregue')" style="font-size: 10px; color: #006400; font-weight: 600; cursor: pointer;" @click="openFileDialog(row.id, 'entregue')">{{ fileCount(row.id, 'entregue') }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="fecho" label="Fecho" width="120" align="center" v-if="!isHidden('fecho')">
          <template #default="{ row }">
            <div style="display: flex; flex-direction: column; gap: 2px; align-items: center;">
              <el-select v-model="row.fecho" size="small" style="width: 85px; font-size: 11px;" @change="saveField(row, 'fecho')" v-if="auth.canEdit">
                <el-option label="Aberto" value="" />
                <el-option label="Fechado" value="fechado" />
              </el-select>
              <el-tag v-else size="small" :type="row.fecho === 'fechado' ? 'success' : 'info'">
                {{ row.fecho === 'fechado' ? 'Fechado' : 'Aberto' }}
              </el-tag>
              <div style="margin-top: 2px; display: flex; gap: 4px; align-items: center;">
                <el-icon :size="13" style="cursor: pointer; color: #409eff;" @click="openFileDialog(row.id, 'fecho')"><Paperclip /></el-icon>
                <span v-if="fileCount(row.id, 'fecho')" style="font-size: 10px; color: #006400; font-weight: 600; cursor: pointer;" @click="openFileDialog(row.id, 'fecho')">{{ fileCount(row.id, 'fecho') }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="pagamento" label="Pagamento" width="120" align="center" v-if="!isHidden('pagamento')">
          <template #default="{ row }">
            <div style="display: flex; flex-direction: column; gap: 2px; align-items: center;">
              <el-input v-model="row.fee_amount" size="small" placeholder="0.00" style="width: 80px; font-size: 11px;" @change="saveFeeAmount(row)" v-if="auth.canEdit" />
              <span v-else style="font-size: 12px;">{{ row.fee_amount || '-' }}</span>
              <el-select v-model="row.fee_status" size="small" style="width: 85px; font-size: 11px;" @change="saveFeeStatus(row)" v-if="auth.canEdit">
                <el-option label="Por escolher" value="" />
                <el-option label="Em cobrança" value="em_cobranca" />
                <el-option label="Pago" value="pago" />
              </el-select>
              <el-tag v-else size="small" :type="row.fee_status === 'pago' ? 'success' : row.fee_status === 'em_cobranca' ? 'warning' : 'info'">
                {{ { pago: 'Pago', em_cobranca: 'Em cobrança' }[row.fee_status] || 'Por escolher' }}
              </el-tag>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="Categoria" width="110" align="center" fixed="right">
          <template #default="{ row }">
            <div style="display: flex; flex-direction: column; align-items: center;">
              <el-dropdown trigger="click" @command="(cmd) => updateCategory(row, cmd)" v-if="auth.canEdit">
                <el-tag :style="getCategoryStyle(row.category)" style="cursor: pointer; min-width: 80px; text-align: center; display: inline-block; font-size: 12px; padding: 3px 6px; font-weight: 700;">
                  {{ getCategoryLabel(row.category) }}
                </el-tag>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="">Por escolher</el-dropdown-item>
                    <el-dropdown-item command="favorito">Favorito</el-dropdown-item>
                    <el-dropdown-item command="concluido">Concluído</el-dropdown-item>
                    <el-dropdown-item command="oculto">Oculto</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              <el-tag v-else :style="getCategoryStyle(row.category)" style="min-width: 80px; text-align: center; display: inline-block; font-size: 12px; padding: 3px 6px; font-weight: 700;">
                {{ getCategoryLabel(row.category) }}
              </el-tag>
            </div>
          </template>
        </el-table-column>


      </el-table>

      <div style="display: flex; justify-content: center; margin-top: 16px;">
        <el-pagination v-model:current-page="page" :page-size="limit" :total="total" layout="prev, pager, next, total" @current-change="loadData" />
      </div>
    </el-card>

    <el-dialog v-model="showCreate" title="Novo Processo" width="500px">
      <el-form label-width="140px">
        <el-form-item label="Empresa"><el-input v-model="createForm.empresa" /></el-form-item>
        <el-form-item label="Nº BL"><el-input v-model="createForm.bl_number" /></el-form-item>
        <el-form-item label="Nº Contentor"><el-input v-model="createForm.container_number" /></el-form-item>
        <el-form-item label="Data Prevista"><el-date-picker v-model="createForm.prevista_date" type="date" value-format="YYYY-MM-DD" style="width: 100%;" /></el-form-item>
        <el-form-item label="Navio"><el-input v-model="createForm.navio" /></el-form-item>
        <el-form-item label="Nº DU (R...)"><el-input v-model="createForm.du_number" placeholder="R20260012345" /></el-form-item>
        <el-form-item label="Valor Pagamento"><el-input v-model="createForm.fee_amount" placeholder="0.00" /></el-form-item>
        <el-form-item label="Estado Pagamento">
          <el-select v-model="createForm.fee_status" style="width: 100%;">
            <el-option label="Por escolher" value="" />
            <el-option label="Em cobrança" value="em_cobranca" />
            <el-option label="Pago" value="pago" />
          </el-select>
        </el-form-item>
        <el-form-item label="Fecho">
          <el-select v-model="createForm.fecho" style="width: 100%;">
            <el-option label="Aberto" value="" />
            <el-option label="Fechado" value="fechado" />
          </el-select>
        </el-form-item>
        <el-form-item label="Observações"><el-input v-model="createForm.notes" type="textarea" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showCreate = false">Cancelar</el-button>
        <el-button type="primary" @click="createProcess" :loading="creating">Confirmar</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="showFileDialog" :title="`Anexos - ${fileDialogStep}`" width="600px">
      <div style="margin-bottom: 16px;">
        <el-upload
          :show-file-list="false"
          :before-upload="(file) => handleFileUpload(file)"
          :action="''"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.zip">
          <el-button type="primary" :icon="Upload">Enviar arquivo</el-button>
        </el-upload>
        <span style="margin-left: 12px; font-size: 12px; color: #909399;">Limite: 80MB</span>
      </div>
      <el-table :data="fileList" stripe border v-loading="fileLoading" empty-text="Nenhum arquivo">
        <el-table-column prop="file_name" label="Arquivo" />
        <el-table-column prop="file_size" label="Tamanho" width="100">
          <template #default="{ row }">{{ formatFileSize(row.file_size) }}</template>
        </el-table-column>
        <el-table-column prop="uploaded_at" label="Data" width="140">
          <template #default="{ row }">{{ formatDateTime(row.uploaded_at) }}</template>
        </el-table-column>
        <el-table-column label="Ações" width="120" align="center">
          <template #default="{ row }">
            <el-button size="small" :icon="Download" @click="downloadFile(row)" />
            <el-button size="small" type="danger" :icon="Delete" @click="deleteFile(row)" v-if="auth.canEdit" />
          </template>
        </el-table-column>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useSocketStore } from '../stores/socket'
import axios from 'axios'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Delete, Upload, Download, Paperclip, View } from '@element-plus/icons-vue'
import { STEP_NAMES, STEP_LABELS, STATUS_LABELS, formatDateTime } from '../assets/constants'
import { feedback, successFeedback } from '../utils/feedback'

const router = useRouter()
const auth = useAuthStore()
const socketStore = useSocketStore()
const data = ref([])
const total = ref(0)
const page = ref(1)
const limit = ref(50)
const search = ref('')
const filterEmpresa = ref('')
const empresas = ref([])
const empresaFilters = computed(() => empresas.value.map(e => ({ text: e, value: e })))
const empresaGroups = computed(() => {
  const groups = new Map()
  for (const e of empresas.value) {
    const key = (e || '').trim().split(/\s+/)[0]
    if (key && !groups.has(key)) groups.set(key, true)
  }
  return Array.from(groups.keys())
})
function filterEmpresaMethod(value, row) { return row.empresa === value }
const loading = ref(false)
const showCreate = ref(false)
const creating = ref(false)
const exporting = ref(false)
const currentTime = ref('')
const topScrollbar = ref(null)
const mainTable = ref(null)
const tableContentWidth = ref(3000)
let syncingScroll = false
let scrollListenerBound = false

function getScrollEl() {
  if (!mainTable.value) return null
  const el = mainTable.value.$el
  return el.querySelector('.el-table__body-wrapper .el-scrollbar__wrap') ||
         el.querySelector('.el-table__body-wrapper') || null
}

function onTopScroll() {
  if (syncingScroll || !topScrollbar.value) return
  const scrollEl = getScrollEl()
  if (!scrollEl) return
  syncingScroll = true
  scrollEl.scrollLeft = topScrollbar.value.scrollLeft
  syncingScroll = false
}

function onBodyScroll() {
  if (syncingScroll || !topScrollbar.value) return
  const scrollEl = getScrollEl()
  if (!scrollEl) return
  syncingScroll = true
  topScrollbar.value.scrollLeft = scrollEl.scrollLeft
  syncingScroll = false
}

function updateScrollbarWidth() {
  if (!mainTable.value || !topScrollbar.value) return
  const scrollEl = getScrollEl()
  if (!scrollEl) return
  if (!scrollListenerBound) {
    scrollEl.addEventListener('scroll', onBodyScroll)
    scrollListenerBound = true
  }
  const sw = scrollEl.scrollWidth
  if (sw > 0) {
    const adjusted = sw - scrollEl.clientWidth + topScrollbar.value.clientWidth
    tableContentWidth.value = Math.max(adjusted, sw)
  }
  topScrollbar.value.scrollLeft = scrollEl.scrollLeft
}
let clockTimer = null

const showFileDialog = ref(false)
const fileDialogProcessId = ref(null)
const fileDialogStep = ref('')
const fileList = ref([])
const fileLoading = ref(false)
const fileCounts = ref({})

const createForm = ref({ empresa: '', bl_number: '', container_number: '', prevista_date: '', navio: '', fee_status: '', fee_amount: '', du_number: '', fecho: '', notes: '' })

const HIDDEN_KEY = 'hiddenCols_importa'
const ALL_COL_KEYS = ['seq_no', 'empresa', 'bl_number', 'container_number', 'prevista_date', 'navio', ...STEP_NAMES, 'entregue_date', 'entregue', 'fecho', 'pagamento']
const COL_LABEL_MAP = {
  seq_no: 'Nº', empresa: 'Empresa', bl_number: 'Nº BL', container_number: 'Nº Contentor',
  prevista_date: 'Prevista', navio: 'NAVIO', entregue_date: 'Data Entrega', entregue: 'Entregue',
  fecho: 'Fecho', pagamento: 'Pagamento',
  ...Object.fromEntries(STEP_NAMES.map(s => [s, STEP_LABELS[s]]))
}
const hiddenCols = ref(JSON.parse(localStorage.getItem(HIDDEN_KEY) || '[]'))
function isHidden(key) { return hiddenCols.value.includes(key) }
function hideCol(key) {
  if (!hiddenCols.value.includes(key)) {
    hiddenCols.value.push(key)
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(hiddenCols.value))
  }
  feedback()
}
function showCol(key) {
  hiddenCols.value = hiddenCols.value.filter(k => k !== key)
  localStorage.setItem(HIDDEN_KEY, JSON.stringify(hiddenCols.value))
  feedback()
}
function getColLabel(key) { return COL_LABEL_MAP[key] || key }
function headerCellClassName({ column }) {
  return `col-hdr col-p-${column.property || 'none'}`
}
function injectHideButtons() {
  const table = mainTable.value?.$el
  if (!table) return
  const headers = table.querySelectorAll('.el-table__header th.el-table__cell')
  headers.forEach(th => {
    if (th.querySelector('.col-hide-btn')) return
    const m = th.className.match(/col-p-([\w-]+)/)
    const prop = m ? m[1] : null
    if (!prop || prop === 'none' || !ALL_COL_KEYS.includes(prop)) return
    const btn = document.createElement('span')
    btn.className = 'col-hide-btn'
    btn.textContent = '×'
    btn.onclick = (e) => { e.stopPropagation(); hideCol(prop) }
    th.style.position = 'relative'
    th.appendChild(btn)
  })
}
watch(hiddenCols, () => { nextTick(injectHideButtons) }, { deep: true })

let debounceTimer = null
function debouncedSearch() {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => { page.value = 1; loadData() }, 300)
}

const CUSTOM_STEPS = ['transporte', 'legalizacao', 'detencao', 'sobrestadia', 'porto', 'terminal']

const TERMINAL_ENTREGUE_STEPS = ['terminal']

const stepOwners = ref({})

function getStepOwner(stepName) {
  return stepOwners.value[stepName] || ''
}

async function loadStepOwner() {
  try {
    const { data } = await axios.get('/api/settings/step-owners')
    stepOwners.value = data.value || {}
  } catch {}
}

function onStepOwnerUpdated(data) {
  if (data && data.stepName) {
    stepOwners.value = { ...stepOwners.value, [data.stepName]: data.value || '' }
  }
}

async function editStepOwner(stepName) {
  if (!stepName) return
  try {
    const { value } = await ElMessageBox.prompt(
      'Nome do responsável desta coluna:',
      'Definir Responsável',
      { inputValue: stepOwners.value[stepName] || '', confirmButtonText: 'Salvar', cancelButtonText: 'Cancelar' }
    )
    const newVal = (value || '').trim()
    stepOwners.value = { ...stepOwners.value, [stepName]: newVal }
    await axios.put('/api/settings/step-owners', { stepName, value: newVal })
    feedback()
  } catch {}
}

function isTerminalEntregue(stepName) {
  return TERMINAL_ENTREGUE_STEPS.includes(stepName)
}

function getStepColClass(stepName) {
  if (stepName === 'terminal') return 'step-terminal-col'
  if (stepName === 'entregue') return 'step-entregue-col'
  return ''
}

function isCustomStep(stepName) {
  return CUSTOM_STEPS.includes(stepName)
}

function getStepStatusShort(row, stepName) {
  const step = row.steps?.find(s => s.step_name === stepName)
  const status = step?.status || 'selecionar'
  if (stepName === 'inspecao') {
    return { selecionar: 'Sel.', inspection: 'Inspect.', liberado: 'Liberado' }[status] || 'Sel.'
  }
  if (isCustomStep(stepName)) {
    return { selecionar: 'Sel.', em_curso: 'Cand.', fatura_emitida: 'Fatura', pago: 'Pago' }[status] || 'Sel.'
  }
  return { selecionar: 'Sel.', em_curso: 'Curso', concluido: 'Conc.' }[status] || 'Sel.'
}

function getStepTagType(row, stepName) {
  const step = row.steps?.find(s => s.step_name === stepName)
  const status = step?.status || 'selecionar'
  if (stepName === 'inspecao') {
    if (status === 'inspection') return 'danger'
    if (status === 'liberado') return 'success'
    return ''
  }
  if (isCustomStep(stepName)) {
    if (status === 'fatura_emitida') return 'danger'
    if (status === 'pago') return 'success'
    if (status === 'em_curso') return 'warning'
    return ''
  }
  if (status === 'em_curso') return 'warning'
  if (status === 'concluido') return 'success'
  return ''
}

function getStepTagStyle(row, stepName) {
  const step = row.steps?.find(s => s.step_name === stepName)
  const status = step?.status || 'selecionar'
  if (stepName === 'inspecao') {
    if (status === 'inspection') {
      return 'background: #cc0000; color: #fff; border-color: #cc0000; font-weight: 700; border-width: 2px;'
    }
    if (status === 'liberado') {
      return 'background: #006400; color: #fff; border-color: #006400; font-weight: 700; border-width: 2px;'
    }
    return ''
  }
  if (stepName === 'detencao') {
    if (status === 'concluido' || status === 'pago') {
      return 'border-width: 2px; border-color: #006400;'
    }
    if (status === 'em_curso' || status === 'fatura_emitida') {
      return 'border-width: 2px; border-color: #cc0000; font-weight: 700;'
    }
  }
  return ''
}

function getStepOperatedCode(row, stepName) {
  const step = row.steps?.find(s => s.step_name === stepName)
  return step?.operated_by_name || ''
}

function getStepOperatedTime(row, stepName) {
  const step = row.steps?.find(s => s.step_name === stepName)
  if (!step?.operated_at) return ''
  const dt = step.operated_at.replace('T', ' ')
  return dt.substring(5, 16).replace('-', '/')
}

function updateClock() {
  const now = new Date()
  const p = (n) => String(n).padStart(2, '0')
  currentTime.value = `${now.getFullYear()}-${p(now.getMonth()+1)}-${p(now.getDate())} ${p(now.getHours())}:${p(now.getMinutes())}:${p(now.getSeconds())}`
}

function goToDetail(row) {
  feedback()
  router.push(`/processes/${row.id}`)
}

const syncQueue = []
let syncTimer = null
let syncing = false

function queueSync(type, data) {
  syncQueue.push({ type, data, retries: 0 })
  if (syncTimer) clearTimeout(syncTimer)
  syncTimer = setTimeout(flushSync, 10000)
}

async function flushSync() {
  if (syncing || syncQueue.length === 0) return
  syncing = true
  while (syncQueue.length > 0) {
    const item = syncQueue.shift()
    try {
      if (item.type === 'step') {
        await axios.put(`/api/processes/${item.data.processId}/steps/${item.data.stepName}`, { status: item.data.status, note: item.data.note || '' })
      } else if (item.type === 'field') {
        await axios.put(`/api/processes/${item.data.processId}`, { [item.data.field]: item.data.value })
      }
    } catch (e) {
      if (item.retries < 3) {
        item.retries++
        syncQueue.push(item)
      }
    }
  }
  syncing = false
}

async function updateStepInList(row, stepName, newStatus) {
  const step = row.steps?.find(s => s.step_name === stepName)
  if (!step || step.status === newStatus) return
  if (step.operated_by && step.operated_by !== auth.user?.id && step.status !== 'selecionar') {
    try {
      await ElMessageBox.confirm(
        'Confirma a alteração do progresso operado por outra pessoa?',
        'Confirmação',
        { confirmButtonText: 'Sim', cancelButtonText: 'Não', type: 'warning' }
      )
    } catch {
      return
    }
  }
  step.status = newStatus
  step.operated_by = auth.user?.id
  step.operated_by_name = auth.user?.display_name || ''
  step.operated_at = new Date().toISOString().replace('T', ' ').substring(0, 19)
  successFeedback()
  queueSync('step', { processId: row.id, stepName, status: newStatus, note: step.note })
}

function saveField(row, field) {
  feedback()
  queueSync('field', { processId: row.id, field, value: row[field] || '' })
}

function saveDuNumber(row) {
  feedback()
  queueSync('field', { processId: row.id, field: 'du_number', value: row.du_number || '' })
}

function saveEntregueDate(row) {
  feedback()
  queueSync('field', { processId: row.id, field: 'entregue_date', value: row.entregue_date || '' })
}

function getEntregueStep(row) {
  return row.steps?.find(s => s.step_name === 'entregue')
}

function getEntregueStatusShort(row) {
  const status = getEntregueStep(row)?.status || 'selecionar'
  return { selecionar: 'Sel.', agendada: 'Agendada', concluida: 'Concluída' }[status] || 'Sel.'
}

function getEntregueTagType(row) {
  const status = getEntregueStep(row)?.status || 'selecionar'
  if (status === 'concluida') return 'success'
  if (status === 'agendada') return 'warning'
  return ''
}

function getEntregueTagStyle(row) {
  const status = getEntregueStep(row)?.status || 'selecionar'
  if (status === 'concluida') {
    return 'background: #006400; color: #fff; border-color: #006400; font-weight: 700; border-width: 2px;'
  }
  if (status === 'agendada') {
    return 'background: #f5c518; color: #000; border-color: #f5c518; font-weight: 700; border-width: 2px;'
  }
  return ''
}

function isBlUrgent(row) {
  if (!row.prevista_date) return false
  const prevista = new Date(row.prevista_date)
  const now = new Date()
  const diffDays = (prevista - now) / (1000 * 60 * 60 * 24)
  if (diffDays < 5) {
    const legalStep = row.steps?.find(s => s.step_name === 'legalizacao')
    return !legalStep || legalStep.status === 'selecionar'
  }
  return false
}

function isBlDuplicate(row) {
  if (!row.bl_number) return false
  return data.value.filter(r => r.bl_number && r.bl_number === row.bl_number).length > 1
}

function getBlStyle(row) {
  if (isBlDuplicate(row)) return 'font-size: 16px; color: #0d3b66; font-weight: 700; width: 100%; background: #d6e4ff;'
  if (isBlUrgent(row)) return 'font-size: 16px; color: #cc0000; font-weight: 700; width: 100%;'
  return 'font-size: 16px; width: 100%;'
}

function getBlSpanStyle(row) {
  if (isBlDuplicate(row)) return 'color: #0d3b66; font-weight: 700; font-size: 16px;'
  if (isBlUrgent(row)) return 'color: #cc0000; font-weight: 700; font-size: 16px;'
  return 'font-size: 16px;'
}

function isPrevistaUrgent(row) {
  if (!row.prevista_date) return false
  const prevista = new Date(row.prevista_date)
  const now = new Date()
  const diffDays = (now - prevista) / (1000 * 60 * 60 * 24)
  if (diffDays >= 4) {
    const legalStep = row.steps?.find(s => s.step_name === 'legalizacao')
    const legalDone = legalStep && (legalStep.status === 'concluido' || legalStep.status === 'pago')
    return !legalDone
  }
  return false
}

function formatPrevista(dateStr) {
  if (!dateStr) return ''
  const parts = dateStr.split('-')
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`
  return dateStr
}


function isDetencaoActive(row) {
  const detStep = row.steps?.find(s => s.step_name === 'detencao')
  const insStep = row.steps?.find(s => s.step_name === 'inspecao')
  const detActive = detStep && detStep.status !== 'selecionar' && detStep.status !== 'concluido' && detStep.status !== 'pago'
  const insActive = insStep && insStep.status !== 'selecionar' && insStep.status !== 'concluido' && insStep.status !== 'pago'
  return detActive || insActive
}

function rowClassName({ row }) {
  const fechoStep = row.steps?.find(s => s.step_name === 'fecho')
  if (fechoStep && fechoStep.status === 'concluido') return 'row-pago'
  return ''
}

function saveFeeAmount(row) {
  feedback()
  queueSync('field', { processId: row.id, field: 'fee_amount', value: row.fee_amount || '' })
}

function saveFeeStatus(row) {
  feedback()
  queueSync('field', { processId: row.id, field: 'fee_status', value: row.fee_status || '' })
}

function getCategoryLabel(val) {
  return { '': 'Por escolher', favorito: 'Favorito', concluido: 'Concluído', oculto: 'Oculto' }[val] || 'Por escolher'
}

function getCategoryStyle(val) {
  if (val === 'concluido') return 'background: #006400; color: #fff; border-color: #006400; font-weight: 700; border-width: 2px;'
  if (val === 'favorito') return 'background: #fff8cc; color: #e6a200; border-color: #ffcc00; font-weight: 700;'
  if (val === 'oculto') return 'background: #909399; color: #fff; border-color: #909399; font-weight: 700;'
  return 'background: #f4f4f5; color: #909399; border-color: #dcdfe6;'
}

async function updateCategory(row, val) {
  if (row.category === val) return
  row.category = val
  feedback()
  queueSync('field', { processId: row.id, field: 'category', value: val || '' })
  if (val === 'oculto') {
    setTimeout(() => { loadData() }, 200)
  }
}

async function loadData() {
  loading.value = true
  try {
    const res = await axios.get('/api/processes', { params: { search: search.value, empresa: filterEmpresa.value, page: page.value, limit: limit.value } })
    data.value = res.data.data
    total.value = res.data.total
  } catch (e) {
    ElMessage.error('Erro ao carregar dados')
  } finally {
    loading.value = false
    requestAnimationFrame(updateScrollbarWidth)
    setTimeout(updateScrollbarWidth, 300)
  }
}

async function loadEmpresas() {
  try {
    const res = await axios.get('/api/processes/empresas')
    empresas.value = res.data
  } catch (e) {}
}

function setCompanyTab(e) {
  feedback()
  filterEmpresa.value = e
  page.value = 1
  loadData()
}

function onCellDblClick(row, column) {
  if (column.property === 'empresa' || column.property === 'seq_no') {
    goToDetail(row)
  }
}

async function createProcess() {
  creating.value = true
  try {
    const res = await axios.post('/api/processes', createForm.value)
    ElMessage.success('Processo criado')
    successFeedback()
    showCreate.value = false
    createForm.value = { empresa: '', bl_number: '', container_number: '', prevista_date: '', navio: '', fee_status: '', fee_amount: '', du_number: '', fecho: '', notes: '' }
    router.push(`/processes/${res.data.id}`)
  } catch (e) {
    ElMessage.error('Erro ao criar processo')
  } finally {
    creating.value = false
  }
}

async function deleteProcess(row) {
  try {
    await ElMessageBox.confirm(`Eliminar processo ${row.seq_no} - ${row.empresa || ''}?`, 'Atenção', { type: 'warning' })
    await axios.delete(`/api/processes/${row.id}`)
    ElMessage.success('Processo eliminado')
    feedback()
    loadData()
  } catch (e) {}
}

const selectedRows = ref([])
function onSelectionChange(rows) {
  selectedRows.value = rows
}

async function batchDelete() {
  if (selectedRows.value.length === 0) return
  try {
    await ElMessageBox.confirm(`Eliminar ${selectedRows.value.length} processo(s)?`, 'Atenção', { type: 'warning' })
    for (const row of selectedRows.value) {
      await axios.delete(`/api/processes/${row.id}`)
    }
    ElMessage.success(`${selectedRows.value.length} processo(s) eliminado(s)`)
    feedback()
    selectedRows.value = []
    loadData()
  } catch (e) {}
}

function fileCount(processId, stepName) {
  const key = `${processId}_${stepName}`
  return fileCounts.value[key] || 0
}

async function openFileDialog(processId, stepName) {
  feedback()
  fileDialogProcessId.value = processId
  fileDialogStep.value = stepName
  showFileDialog.value = true
  await loadFileList()
}

async function loadFileList() {
  fileLoading.value = true
  try {
    const res = await axios.get(`/api/processes/${fileDialogProcessId.value}/steps/${fileDialogStep.value}/files`)
    fileList.value = res.data
    fileCounts.value[`${fileDialogProcessId.value}_${fileDialogStep.value}`] = res.data.length
  } catch (e) {
    ElMessage.error('Erro ao carregar arquivos')
  } finally {
    fileLoading.value = false
  }
}

async function handleFileUpload(file) {
  const maxSize = 80 * 1024 * 1024
  if (file.size > maxSize) {
    ElMessage.error('Arquivo muito grande. Limite: 80MB')
    return false
  }
  const formData = new FormData()
  formData.append('file', file)
  try {
    await axios.post(`/api/processes/${fileDialogProcessId.value}/steps/${fileDialogStep.value}/files`, formData)
    ElMessage.success('Arquivo enviado')
    successFeedback()
    loadFileList()
  } catch (e) {
    ElMessage.error('Erro ao enviar arquivo')
  }
  return false
}

function downloadFile(file) {
  feedback()
  window.open(file.file_url, '_blank')
}

async function deleteFile(file) {
  try {
    await ElMessageBox.confirm(`Eliminar ${file.file_name}?`, 'Atenção', { type: 'warning' })
    await axios.delete(`/api/processes/${fileDialogProcessId.value}/steps/${fileDialogStep.value}/files/${file.id}`)
    ElMessage.success('Arquivo eliminado')
    feedback()
    loadFileList()
  } catch (e) {}
}

function formatFileSize(bytes) {
  if (!bytes) return ''
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

async function exportExcel() {
  exporting.value = true
  ElMessage({ message: 'A exportar Excel...', customClass: 'blue-msg', duration: 0 })
  try {
    const res = await axios.get('/api/export/excel', { responseType: 'blob' })
    const url = window.URL.createObjectURL(new Blob([res.data]))
    const a = document.createElement('a')
    a.href = url
    a.download = 'processos.xlsx'
    a.click()
    window.URL.revokeObjectURL(url)
    ElMessage.closeAll()
    ElMessage({ message: 'Excel exportado com sucesso!', customClass: 'blue-msg' })
  } catch (e) {
    ElMessage.closeAll()
    ElMessage.error('Erro ao exportar Excel')
  } finally {
    exporting.value = false
  }
}

async function exportPDF() {
  exporting.value = true
  ElMessage({ message: 'A exportar PDF...', customClass: 'blue-msg', duration: 0 })
  try {
    const res = await axios.get('/api/export/pdf', { responseType: 'blob' })
    const url = window.URL.createObjectURL(new Blob([res.data]))
    const a = document.createElement('a')
    a.href = url
    a.download = 'processos.pdf'
    a.click()
    window.URL.revokeObjectURL(url)
    ElMessage.closeAll()
    ElMessage({ message: 'PDF exportado com sucesso!', customClass: 'blue-msg' })
  } catch (e) {
    ElMessage.closeAll()
    ElMessage.error('Erro ao exportar PDF')
  } finally {
    exporting.value = false
  }
}

onMounted(() => {
  updateClock()
  clockTimer = setInterval(updateClock, 1000)
  loadData()
  loadEmpresas()
  loadStepOwner()
  nextTick(injectHideButtons)
  setTimeout(injectHideButtons, 500)
  let reloadTimer = null
  const throttledReload = () => {
    if (reloadTimer) return
    reloadTimer = setTimeout(() => { reloadTimer = null; loadData() }, 500)
  }
  socketStore.on('process:created', throttledReload)
  socketStore.on('process:deleted', throttledReload)
  socketStore.on('step_owners:updated', onStepOwnerUpdated)
  window.addEventListener('beforeunload', flushSync)
  window.addEventListener('resize', updateScrollbarWidth)
  setTimeout(() => {

    updateScrollbarWidth()
  }, 500)
})

onUnmounted(() => {
  clearInterval(clockTimer)
  socketStore.off('process:created')
  socketStore.off('process:deleted')
  socketStore.off('step_owners:updated', onStepOwnerUpdated)
  window.removeEventListener('beforeunload', flushSync)
  window.removeEventListener('resize', updateScrollbarWidth)
  flushSync()
})
</script>