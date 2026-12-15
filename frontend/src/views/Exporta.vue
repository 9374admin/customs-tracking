<template>
  <div>
    <div style="background: linear-gradient(135deg, #006400, #228b22); padding: 16px 24px; border-radius: 8px 8px 0 0; display: flex; justify-content: space-between; align-items: center; margin-bottom: 0;">
      <div style="display: flex; align-items: center; gap: 16px;">
        <span style="font-size: 28px; font-weight: 900; color: #fff; letter-spacing: 3px; text-shadow: 2px 2px 4px rgba(0,0,0,0.3);">EXPORTA</span>
        <span style="font-size: 14px; color: #90ee90;">Processo de Exportação</span>
      </div>
      <span style="font-size: 18px; color: #fff; font-weight: 700; font-variant-numeric: tabular-nums; padding: 6px 16px; background: rgba(255,255,255,0.15); border-radius: 8px; backdrop-filter: blur(4px);">
        {{ currentTime }}
      </span>
    </div>

    <el-card style="border-radius: 0 0 8px 8px; margin-top: 0;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
        <el-input v-model="search" placeholder="Buscar por BL, CNTR, destino..." clearable style="width: 300px;" prefix-icon="Search" @input="debouncedSearch" />
        <div style="display: flex; gap: 12px; align-items: center;">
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
        max-height="calc(100vh - 260px)"
        :header-cell-class-name="headerCellClassName"
        :row-class-name="rowClassName"
        @selection-change="onSelectionChange">
        <el-table-column type="selection" width="40" v-if="auth.isAdmin" />
        <el-table-column prop="seq_no" label="Nº" width="50" sortable align="center" v-if="!isHidden('seq_no')">
          <template #default="{ row }">
            <span style="font-weight: 700; font-size: 14px;">{{ row.seq_no }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="bl" label="BL" width="120" fixed="left" v-if="!isHidden('bl')">
          <template #default="{ row }">
            <div :style="isBlDuplicate(row) ? 'background: #0d3b66; padding: 2px 4px; border-radius: 3px; width: 100%;' : ''">
              <el-input v-model="row.bl" size="small" :style="isBlDuplicate(row) ? 'font-size: 14px; color: #fff; font-weight: 700; width: 100%; --el-fill-color-blank: transparent;' : 'font-size: 14px; width: 100%;'" @change="saveField(row, 'bl')" v-if="auth.canEdit" />
              <span v-else :style="isBlDuplicate(row) ? 'font-size: 14px; color: #fff; font-weight: 700;' : 'font-size: 14px;'">{{ row.bl }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="empresa" label="Empresa" width="100" v-if="!isHidden('empresa')">
          <template #default="{ row }">
            <el-input v-model="row.empresa" size="small" style="font-size: 12px;" @change="saveField(row, 'empresa')" v-if="auth.canEdit" />
            <span v-else style="font-size: 12px;">{{ row.empresa }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="booking_text" label="BOOKING" width="110" v-if="!isHidden('booking_text')">
          <template #default="{ row }">
            <el-input v-model="row.booking_text" size="small" style="font-size: 12px;" @change="saveField(row, 'booking_text')" v-if="auth.canEdit" />
            <span v-else style="font-size: 12px;">{{ row.booking_text }}</span>
          </template>
        </el-table-column>

        <template v-for="col in STEP_COLS" :key="col.key">
        <el-table-column :prop="col.key" :label="col.label" :width="col.width || 90" align="center" v-if="!isHidden(col.key)">
          <template #default="{ row }">
            <div style="display: flex; flex-direction: column; align-items: center;">
              <el-dropdown trigger="click" @command="(cmd) => updateStep(row, col.key, cmd)" v-if="auth.canEdit">
                <el-tag :type="getTagType(row, col.key)" :style="getTagStyle(row, col.key)" style="cursor: pointer; min-width: 64px; text-align: center; display: inline-block; font-size: 12px; padding: 3px 6px;">
                  {{ getStepShort(row, col.key) }}
                </el-tag>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="selecionar">Por escolher</el-dropdown-item>
                    <el-dropdown-item command="em_curso">Processando</el-dropdown-item>
                    <el-dropdown-item command="concluido">Concluído</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              <el-tag v-else :type="getTagType(row, col.key)" :style="getTagStyle(row, col.key)" style="min-width: 64px; text-align: center; display: inline-block; font-size: 12px; padding: 3px 6px;">
                {{ getStepShort(row, col.key) }}
              </el-tag>
              <div v-if="getOperatedCode(row, col.key)" style="font-size: 9px; margin-top: 2px; line-height: 1.2; white-space: nowrap;">
                <span style="color: #409eff; font-weight: 600;">{{ getOperatedCode(row, col.key) }}</span>
                <span style="color: #c0c4cc;"> {{ getOperatedTime(row, col.key) }}</span>
              </div>
              <div style="margin-top: 2px; display: flex; gap: 4px; align-items: center;">
                <el-icon :size="13" style="cursor: pointer; color: #409eff;" @click="openFileDialog(row.id, col.key)"><Paperclip /></el-icon>
                <span v-if="fileCount(row.id, col.key)" style="font-size: 10px; color: #006400; font-weight: 600; cursor: pointer;" @click="openFileDialog(row.id, col.key)">{{ fileCount(row.id, col.key) }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        </template>

        <el-table-column prop="cntr_number" label="Nº de Cntr" width="110" v-if="!isHidden('cntr_number')">
          <template #default="{ row }">
            <el-input v-model="row.cntr_number" size="small" style="font-size: 12px;" @change="saveField(row, 'cntr_number')" v-if="auth.canEdit" />
            <span v-else style="font-size: 12px;">{{ row.cntr_number }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="data_vazio" label="Data Vazio" width="110" v-if="!isHidden('data_vazio')">
          <template #default="{ row }">
            <el-date-picker v-model="row.data_vazio" type="date" value-format="YYYY-MM-DD" format="DD/MM/YYYY" size="small" style="width: 90px; font-size: 12px;" @change="saveField(row, 'data_vazio')" v-if="auth.canEdit" />
            <span v-else style="font-size: 12px;">{{ formatDate(row.data_vazio) }}</span>
          </template>
        </el-table-column>

        <template v-for="col in STEP_COLS2" :key="col.key">
        <el-table-column :prop="col.key" :label="col.label" :width="col.width || 90" align="center" v-if="!isHidden(col.key)">
          <template #default="{ row }">
            <div style="display: flex; flex-direction: column; align-items: center;">
              <el-dropdown trigger="click" @command="(cmd) => updateStep(row, col.key, cmd)" v-if="auth.canEdit">
                <el-tag :type="getTagType(row, col.key)" :style="getTagStyle(row, col.key)" style="cursor: pointer; min-width: 64px; text-align: center; display: inline-block; font-size: 12px; padding: 3px 6px;">
                  {{ getStepShort(row, col.key) }}
                </el-tag>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="selecionar">Por escolher</el-dropdown-item>
                    <el-dropdown-item command="em_curso">Processando</el-dropdown-item>
                    <el-dropdown-item command="concluido">Concluído</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              <el-tag v-else :type="getTagType(row, col.key)" :style="getTagStyle(row, col.key)" style="min-width: 64px; text-align: center; display: inline-block; font-size: 12px; padding: 3px 6px;">
                {{ getStepShort(row, col.key) }}
              </el-tag>
              <div v-if="getOperatedCode(row, col.key)" style="font-size: 9px; margin-top: 2px; line-height: 1.2; white-space: nowrap;">
                <span style="color: #409eff; font-weight: 600;">{{ getOperatedCode(row, col.key) }}</span>
                <span style="color: #c0c4cc;"> {{ getOperatedTime(row, col.key) }}</span>
              </div>
              <div style="margin-top: 2px; display: flex; gap: 4px; align-items: center;">
                <el-icon :size="13" style="cursor: pointer; color: #409eff;" @click="openFileDialog(row.id, col.key)"><Paperclip /></el-icon>
                <span v-if="fileCount(row.id, col.key)" style="font-size: 10px; color: #006400; font-weight: 600; cursor: pointer;" @click="openFileDialog(row.id, col.key)">{{ fileCount(row.id, col.key) }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        </template>

        <el-table-column prop="partida_date" label="Partida" width="110" v-if="!isHidden('partida_date')">
          <template #default="{ row }">
            <el-date-picker v-model="row.partida_date" type="date" value-format="YYYY-MM-DD" format="DD/MM/YYYY" size="small" :style="isPartidaUrgent(row) ? 'width: 90px; font-size: 12px; --el-fill-color: #fee; border: 2px solid #cc0000;' : 'width: 90px; font-size: 12px;'" @change="saveField(row, 'partida_date')" v-if="auth.canEdit" />
            <span v-else :style="isPartidaUrgent(row) ? 'font-size: 12px; color: #cc0000; font-weight: 700;' : 'font-size: 12px;'">{{ formatDate(row.partida_date) }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="chegado_date" label="Chegado" width="110" v-if="!isHidden('chegado_date')">
          <template #default="{ row }">
            <el-date-picker v-model="row.chegado_date" type="date" value-format="YYYY-MM-DD" format="DD/MM/YYYY" size="small" style="width: 90px; font-size: 12px;" @change="saveField(row, 'chegado_date')" v-if="auth.canEdit" />
            <span v-else style="font-size: 12px;">{{ formatDate(row.chegado_date) }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="destino" label="Destino" width="90" v-if="!isHidden('destino')">
          <template #default="{ row }">
            <el-input v-model="row.destino" size="small" style="font-size: 12px;" @change="saveField(row, 'destino')" v-if="auth.canEdit" />
            <span v-else style="font-size: 12px;">{{ row.destino }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="navio" label="Navio" width="90" v-if="!isHidden('navio')">
          <template #default="{ row }">
            <el-input v-model="row.navio" size="small" style="font-size: 12px;" @change="saveField(row, 'navio')" v-if="auth.canEdit" />
            <span v-else style="font-size: 12px;">{{ row.navio }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="navegador" label="Navegador" width="90" v-if="!isHidden('navegador')">
          <template #default="{ row }">
            <el-input v-model="row.navegador" size="small" style="font-size: 12px;" @change="saveField(row, 'navegador')" v-if="auth.canEdit" />
            <span v-else style="font-size: 12px;">{{ row.navegador }}</span>
          </template>
        </el-table-column>

        <template v-for="col in STEP_COLS3" :key="col.key">
        <el-table-column :prop="col.key" :label="col.label" :width="col.width || 90" align="center" v-if="!isHidden(col.key)">
          <template #default="{ row }">
            <div style="display: flex; flex-direction: column; align-items: center;">
              <el-dropdown trigger="click" @command="(cmd) => updateStep(row, col.key, cmd)" v-if="auth.canEdit">
                <el-tag :type="getTagType(row, col.key)" :style="getTagStyle(row, col.key)" style="cursor: pointer; min-width: 64px; text-align: center; display: inline-block; font-size: 12px; padding: 3px 6px;">
                  {{ getStepShort(row, col.key) }}
                </el-tag>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="selecionar">Por escolher</el-dropdown-item>
                    <el-dropdown-item command="em_curso">Processando</el-dropdown-item>
                    <el-dropdown-item command="concluido">Concluído</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              <el-tag v-else :type="getTagType(row, col.key)" :style="getTagStyle(row, col.key)" style="min-width: 64px; text-align: center; display: inline-block; font-size: 12px; padding: 3px 6px;">
                {{ getStepShort(row, col.key) }}
              </el-tag>
              <div v-if="getOperatedCode(row, col.key)" style="font-size: 9px; margin-top: 2px; line-height: 1.2; white-space: nowrap;">
                <span style="color: #409eff; font-weight: 600;">{{ getOperatedCode(row, col.key) }}</span>
                <span style="color: #c0c4cc;"> {{ getOperatedTime(row, col.key) }}</span>
              </div>
              <div style="margin-top: 2px; display: flex; gap: 4px; align-items: center;">
                <el-icon :size="13" style="cursor: pointer; color: #409eff;" @click="openFileDialog(row.id, col.key)"><Paperclip /></el-icon>
                <span v-if="fileCount(row.id, col.key)" style="font-size: 10px; color: #006400; font-weight: 600; cursor: pointer;" @click="openFileDialog(row.id, col.key)">{{ fileCount(row.id, col.key) }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        </template>

        <el-table-column prop="cliente" label="Cliente" width="90" v-if="!isHidden('cliente')">
          <template #default="{ row }">
            <el-input v-model="row.cliente" size="small" style="font-size: 12px;" @change="saveField(row, 'cliente')" v-if="auth.canEdit" />
            <span v-else style="font-size: 12px;">{{ row.cliente }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="booking_date" label="BOOKING DATE" width="120" v-if="!isHidden('booking_date')">
          <template #default="{ row }">
            <el-date-picker v-model="row.booking_date" type="date" value-format="YYYY-MM-DD" format="DD/MM/YYYY" size="small" style="width: 90px; font-size: 12px;" @change="saveField(row, 'booking_date')" v-if="auth.canEdit" />
            <span v-else style="font-size: 12px;">{{ formatDate(row.booking_date) }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="terminal" label="Terminal" width="90" v-if="!isHidden('terminal')">
          <template #default="{ row }">
            <el-input v-model="row.terminal" size="small" style="font-size: 12px;" @change="saveField(row, 'terminal')" v-if="auth.canEdit" />
            <span v-else style="font-size: 12px;">{{ row.terminal }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="fatura" label="Fatura" width="100" align="center" v-if="!isHidden('fatura')">
          <template #default="{ row }">
            <div style="display: flex; flex-direction: column; align-items: center;">
              <el-dropdown trigger="click" @command="(cmd) => updateFatura(row, cmd)" v-if="auth.canEdit">
                <el-tag :style="getFaturaStyle(row.fatura)" style="cursor: pointer; min-width: 70px; text-align: center; display: inline-block; font-size: 12px; padding: 3px 6px; font-weight: 700;">
                  {{ getFaturaLabel(row.fatura) }}
                </el-tag>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="">Por escolher</el-dropdown-item>
                    <el-dropdown-item command="nao_pago">Não pago</el-dropdown-item>
                    <el-dropdown-item command="pago">Pago</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              <el-tag v-else :style="getFaturaStyle(row.fatura)" style="min-width: 70px; text-align: center; display: inline-block; font-size: 12px; padding: 3px 6px; font-weight: 700;">
                {{ getFaturaLabel(row.fatura) }}
              </el-tag>
            </div>
          </template>
        </el-table-column>

        <template v-for="col in STEP_COLS4" :key="col.key">
        <el-table-column :prop="col.key" :label="col.label" :width="col.width || 90" align="center" v-if="!isHidden(col.key)">
          <template #default="{ row }">
            <div style="display: flex; flex-direction: column; align-items: center;">
              <el-dropdown trigger="click" @command="(cmd) => updateStep(row, col.key, cmd)" v-if="auth.canEdit">
                <el-tag :type="getTagType(row, col.key)" :style="getTagStyle(row, col.key)" style="cursor: pointer; min-width: 64px; text-align: center; display: inline-block; font-size: 12px; padding: 3px 6px;">
                  {{ getStepShort(row, col.key) }}
                </el-tag>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="selecionar">Por escolher</el-dropdown-item>
                    <el-dropdown-item command="em_curso">Processando</el-dropdown-item>
                    <el-dropdown-item command="concluido">Concluído</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              <el-tag v-else :type="getTagType(row, col.key)" :style="getTagStyle(row, col.key)" style="min-width: 64px; text-align: center; display: inline-block; font-size: 12px; padding: 3px 6px;">
                {{ getStepShort(row, col.key) }}
              </el-tag>
              <div v-if="getOperatedCode(row, col.key)" style="font-size: 9px; margin-top: 2px; line-height: 1.2; white-space: nowrap;">
                <span style="color: #409eff; font-weight: 600;">{{ getOperatedCode(row, col.key) }}</span>
                <span style="color: #c0c4cc;"> {{ getOperatedTime(row, col.key) }}</span>
              </div>
              <div style="margin-top: 2px; display: flex; gap: 4px; align-items: center;">
                <el-icon :size="13" style="cursor: pointer; color: #409eff;" @click="openFileDialog(row.id, col.key)"><Paperclip /></el-icon>
                <span v-if="fileCount(row.id, col.key)" style="font-size: 10px; color: #006400; font-weight: 600; cursor: pointer;" @click="openFileDialog(row.id, col.key)">{{ fileCount(row.id, col.key) }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        </template>

        <el-table-column prop="obs" label="OBS" width="120" align="center" v-if="!isHidden('obs')">
          <template #default="{ row }">
            <div style="display: flex; flex-direction: column; align-items: center;">
              <el-dropdown trigger="click" @command="(cmd) => updateObs(row, cmd)" v-if="auth.canEdit">
                <el-tag :style="getObsStyle(row.obs)" style="cursor: pointer; min-width: 80px; text-align: center; display: inline-block; font-size: 12px; padding: 3px 6px;">
                  {{ getObsLabel(row.obs) }}
                </el-tag>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="">Por escolher</el-dropdown-item>
                    <el-dropdown-item command="chegado_ctt">chegado CTT</el-dropdown-item>
                    <el-dropdown-item command="retorno_ctt">retorno ctt</el-dropdown-item>
                    <el-dropdown-item command="intercheng">INTERCHENG</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              <el-tag v-else :style="getObsStyle(row.obs)" style="min-width: 80px; text-align: center; display: inline-block; font-size: 12px; padding: 3px 6px;">
                {{ getObsLabel(row.obs) }}
              </el-tag>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="Categoria" width="110" align="center">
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

    <el-dialog v-model="showCreate" title="Novo Processo de Exportação" width="500px">
      <el-form label-width="140px">
        <el-form-item label="BL"><el-input v-model="createForm.bl" /></el-form-item>
        <el-form-item label="BOOKING"><el-input v-model="createForm.booking_text" /></el-form-item>
        <el-form-item label="Nº de CNTR"><el-input v-model="createForm.cntr_number" /></el-form-item>
        <el-form-item label="Data Vazio"><el-date-picker v-model="createForm.data_vazio" type="date" value-format="YYYY-MM-DD" format="DD/MM/YYYY" style="width: 100%;" /></el-form-item>
        <el-form-item label="Partida"><el-date-picker v-model="createForm.partida_date" type="date" value-format="YYYY-MM-DD" format="DD/MM/YYYY" style="width: 100%;" /></el-form-item>
        <el-form-item label="Chegado"><el-date-picker v-model="createForm.chegado_date" type="date" value-format="YYYY-MM-DD" format="DD/MM/YYYY" style="width: 100%;" /></el-form-item>
        <el-form-item label="Destino"><el-input v-model="createForm.destino" /></el-form-item>
        <el-form-item label="Navio"><el-input v-model="createForm.navio" /></el-form-item>
        <el-form-item label="Navegador"><el-input v-model="createForm.navegador" /></el-form-item>
        <el-form-item label="Cliente"><el-input v-model="createForm.cliente" /></el-form-item>
        <el-form-item label="Booking Date"><el-date-picker v-model="createForm.booking_date" type="date" value-format="YYYY-MM-DD" format="DD/MM/YYYY" style="width: 100%;" /></el-form-item>
        <el-form-item label="Terminal"><el-input v-model="createForm.terminal" /></el-form-item>
        <el-form-item label="Fatura">
          <el-select v-model="createForm.fatura" style="width: 100%;">
            <el-option label="Por escolher" value="" />
            <el-option label="Não pago" value="nao_pago" />
            <el-option label="Pago" value="pago" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showCreate = false">Cancelar</el-button>
        <el-button type="primary" @click="createProcess" :loading="creating">Criar</el-button>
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
import { useAuthStore } from '../stores/auth'
import { useSocketStore } from '../stores/socket'
import axios from 'axios'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Delete, Upload, Download, Paperclip, Plus, View } from '@element-plus/icons-vue'
import { formatDateTime } from '../assets/constants'
import { feedback, successFeedback } from '../utils/feedback'

const auth = useAuthStore()
const socketStore = useSocketStore()
const data = ref([])
const total = ref(0)
const page = ref(1)
const limit = ref(50)
const search = ref('')
const filterEmpresa = ref('')
const empresas = ref([])
const empresaGroups = computed(() => {
  const groups = new Set()
  for (const e of empresas.value) {
    const key = (e || '').trim().split(/\s+/)[0]
    if (key) groups.add(key)
  }
  return [...groups].sort()
})
async function loadEmpresas() {
  try {
    const res = await axios.get('/api/exporta/empresas')
    empresas.value = res.data
  } catch (e) {}
}
function setCompanyTab(e) {
  feedback()
  filterEmpresa.value = e
  page.value = 1
  loadData()
}
const loading = ref(false)
const showCreate = ref(false)
const creating = ref(false)
const currentTime = ref('')
const topScrollbar = ref(null)
const mainTable = ref(null)
const tableContentWidth = ref(3000)
let syncingScroll = false
let clockTimer = null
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

const STEP_COLS = [

  { key: 'ctt', label: 'CTT' },
]
const STEP_COLS2 = [
  { key: 'draft', label: 'Draft' },
  { key: 'vgm', label: 'VGM' },
  { key: 'draft_final', label: 'Draft Final' },
]
const STEP_COLS3 = [
  { key: 'estado_ctt', label: 'Estado CTT' },
  { key: 'estado_selo', label: 'Estado Selo' },
  { key: 'entrada_terminal', label: 'Entrada Terminal' },
]
const STEP_COLS4 = [
  { key: 'frete', label: 'FRETE' },
  { key: 'fecho', label: 'FECHO' },
]

const showFileDialog = ref(false)
const fileDialogProcessId = ref(null)
const fileDialogStep = ref('')
const fileList = ref([])
const fileLoading = ref(false)
const fileCounts = ref({})

const createForm = ref({ bl: '', booking_text: '', cntr_number: '', data_vazio: '', destino: '', navio: '', navegador: '', cliente: '', booking_date: '', terminal: '', fatura: '', partida_date: '', chegado_date: '' })

const HIDDEN_KEY = 'hiddenCols_exporta'
const ALL_COL_KEYS = ['seq_no', 'bl', 'empresa', 'booking_text', 'ctt', 'draft', 'vgm', 'draft_final', 'cntr_number', 'data_vazio', 'estado_ctt', 'estado_selo', 'entrada_terminal', 'partida_date', 'chegado_date', 'destino', 'navio', 'navegador', 'cliente', 'booking_date', 'terminal', 'fatura', 'frete', 'fecho', 'obs']
const COL_LABEL_MAP = {
  seq_no: 'Nº', bl: 'BL', empresa: 'Empresa', booking_text: 'BOOKING', cntr_number: 'Nº de Cntr',
  data_vazio: 'Data Vazio', partida_date: 'Partida', chegado_date: 'Chegado',
  destino: 'Destino', navio: 'Navio', navegador: 'Navegador', cliente: 'Cliente',
  booking_date: 'BOOKING DATE', terminal: 'Terminal', fatura: 'Fatura', obs: 'OBS',
  ctt: 'CTT', draft: 'Draft', vgm: 'VGM', draft_final: 'Draft Final',
  estado_ctt: 'Estado CTT', estado_selo: 'Estado Selo', entrada_terminal: 'Entrada Terminal',
  frete: 'FRETE', fecho: 'FECHO'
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

function updateClock() {
  const now = new Date()
  const p = (n) => String(n).padStart(2, '0')
  currentTime.value = `${now.getFullYear()}-${p(now.getMonth()+1)}-${p(now.getDate())} ${p(now.getHours())}:${p(now.getMinutes())}:${p(now.getSeconds())}`
}

function getStepShort(row, stepName) {
  const step = row.steps?.find(s => s.step_name === stepName)
  const status = step?.status || 'selecionar'
  return { selecionar: 'Sel.', em_curso: 'Proc.', concluido: 'Conc.' }[status] || 'Sel.'
}

function getTagType(row, stepName) {
  const step = row.steps?.find(s => s.step_name === stepName)
  const status = step?.status || 'selecionar'
  if (status === 'em_curso') return 'warning'
  if (status === 'concluido') return 'success'
  return ''
}

function getTagStyle(row, stepName) {
  const step = row.steps?.find(s => s.step_name === stepName)
  const status = step?.status || 'selecionar'
  if (status === 'em_curso') return 'background: #fff8cc; color: #e6a200; border-color: #ffcc00; font-weight: 700;'
  if (status === 'concluido') return 'background: #c8efd0; color: #006400; border-color: #006400; font-weight: 700;'
  return ''
}

function getOperatedCode(row, stepName) {
  const step = row.steps?.find(s => s.step_name === stepName)
  return step?.operated_by_name || ''
}

function getOperatedTime(row, stepName) {
  const step = row.steps?.find(s => s.step_name === stepName)
  if (!step?.operated_at) return ''
  const dt = step.operated_at.replace('T', ' ')
  return dt.substring(5, 16).replace('-', '/')
}

function getFaturaLabel(fatura) {
  return { '': 'Por escolher', nao_pago: 'Não pago', pago: 'Pago' }[fatura] || 'Por escolher'
}

function getFaturaStyle(fatura) {
  if (fatura === 'nao_pago') return 'background: #cc0000; color: #fff; border-color: #cc0000; font-weight: 700; border-width: 2px;'
  if (fatura === 'pago') return 'background: #006400; color: #fff; border-color: #006400; font-weight: 700; border-width: 2px;'
  return 'background: #f4f4f5; color: #909399; border-color: #dcdfe6;'
}

function formatDate(dateStr) {
  if (!dateStr) return ''
  const parts = dateStr.split('-')
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`
  return dateStr
}

function isPartidaUrgent(row) {
  if (!row.partida_date) return false
  const partida = new Date(row.partida_date)
  const now = new Date()
  const diffDays = (partida - now) / (1000 * 60 * 60 * 24)
  return diffDays < 5
}

function isBlDuplicate(row) {
  if (!row.bl) return false
  return data.value.filter(r => r.bl && r.bl === row.bl).length > 1
}

const syncQueue = []
let syncTimer = null
let syncing = false

function queueSync(type, d) {
  syncQueue.push({ type, data: d, retries: 0 })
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
        await axios.put(`/api/exporta/${item.data.processId}/step/${item.data.stepName}`, { status: item.data.status })
      } else if (item.type === 'field') {
        await axios.put(`/api/exporta/${item.data.processId}`, { [item.data.field]: item.data.value })
      }
    } catch (e) {
      if (item.retries < 3) { item.retries++; syncQueue.push(item) }
    }
  }
  syncing = false
}

async function updateStep(row, stepName, newStatus) {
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
  queueSync('step', { processId: row.id, stepName, status: newStatus })
}

function updateFatura(row, newStatus) {
  if (row.fatura === newStatus) return
  row.fatura = newStatus
  successFeedback()
  queueSync('field', { processId: row.id, field: 'fatura', value: newStatus })
}

function saveField(row, field) {
  feedback()
  queueSync('field', { processId: row.id, field, value: row[field] || '' })
}

function updateObs(row, val) {
  if (row.obs === val) return
  row.obs = val
  successFeedback()
  queueSync('field', { processId: row.id, field: 'obs', value: val || '' })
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

function getObsLabel(val) {
  const map = { 'chegado_ctt': 'chegado CTT', 'retorno_ctt': 'retorno ctt', 'intercheng': 'INTERCHENG' }
  return map[val] || 'Por escolher'
}

function getObsStyle(val) {
  if (val === 'intercheng') return 'background: #c8efd0; color: #006400; border-color: #006400; font-weight: 700;'
  if (val === 'chegado_ctt' || val === 'retorno_ctt') return 'background: #fff8cc; color: #e6a200; border-color: #ffcc00; font-weight: 600;'
  return 'background: #f4f4f5; color: #909399; border-color: #dcdfe6;'
}

async function loadData() {
  loading.value = true
  try {
    const res = await axios.get('/api/exporta', { params: { search: search.value, empresa: filterEmpresa.value, page: page.value, limit: limit.value } })
    data.value = res.data.data
    total.value = res.data.total
  } catch (e) {
    ElMessage.error('Erro ao carregar dados')
  } finally {
    loading.value = false
    setTimeout(updateScrollbarWidth, 100)
    setTimeout(updateScrollbarWidth, 500)
    setTimeout(updateScrollbarWidth, 1000)
  }
}

async function createProcess() {
  creating.value = true
  try {
    const res = await axios.post('/api/exporta', createForm.value)
    ElMessage.success('Processo criado')
    successFeedback()
    showCreate.value = false
    createForm.value = { bl: '', booking_text: '', cntr_number: '', data_vazio: '', destino: '', navio: '', navegador: '', cliente: '', booking_date: '', terminal: '', fatura: '', partida_date: '', chegado_date: '' }
    await loadData()
    const idx = data.value.findIndex(r => r.id === res.data.id)
    if (idx >= 0) data.value[idx] = res.data
  } catch (e) {
    ElMessage.error('Erro ao criar processo')
  } finally {
    creating.value = false
  }
}

const selectedRows = ref([])
function onSelectionChange(rows) { selectedRows.value = rows }
function rowClassName({ row }) {
  if (selectedRows.value.includes(row)) return 'row-selected-orange'
  return ''
}

async function batchDelete() {
  if (selectedRows.value.length === 0) return
  try {
    await ElMessageBox.confirm(`Eliminar ${selectedRows.value.length} processo(s)?`, 'Atenção', { type: 'warning' })
    await axios.delete('/api/exporta', { data: { ids: selectedRows.value.map(r => r.id) } })
    ElMessage.success(`${selectedRows.value.length} processo(s) eliminado(s)`)
    feedback()
    selectedRows.value = []
    loadData()
  } catch (e) {}
}

function fileCount(processId, stepName) {
  return fileCounts.value[`${processId}_${stepName}`] || 0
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
    const res = await axios.get(`/api/exporta/${fileDialogProcessId.value}/files/${fileDialogStep.value}`)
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
  if (file.size > maxSize) { ElMessage.error('Arquivo muito grande. Limite: 80MB'); return false }
  const formData = new FormData()
  formData.append('file', file)
  try {
    await axios.post(`/api/exporta/${fileDialogProcessId.value}/files/${fileDialogStep.value}`, formData)
    ElMessage.success('Arquivo enviado')
    successFeedback()
    loadFileList()
  } catch (e) {
    ElMessage.error('Erro ao enviar arquivo')
  }
  return false
}

function downloadFile(file) { feedback(); window.open(file.file_url, '_blank') }

async function deleteFile(file) {
  try {
    await ElMessageBox.confirm(`Eliminar ${file.file_name}?`, 'Atenção', { type: 'warning' })
    await axios.delete(`/api/exporta/files/${file.id}`)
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

onMounted(() => {
  updateClock()
  clockTimer = setInterval(updateClock, 1000)
  loadData()
  loadEmpresas()
  nextTick(injectHideButtons)
  setTimeout(injectHideButtons, 500)
  window.addEventListener('beforeunload', flushSync)
  window.addEventListener('resize', updateScrollbarWidth)
  setTimeout(() => {

    updateScrollbarWidth()
  }, 500)
})

onUnmounted(() => {
  clearInterval(clockTimer)
  window.removeEventListener('beforeunload', flushSync)
  window.removeEventListener('resize', updateScrollbarWidth)
  flushSync()
})
</script>