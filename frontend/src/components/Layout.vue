<template>
  <el-container style="height: 100vh">
    <el-aside :width="sidebarCollapsed ? '0px' : '220px'" style="background: #304156; transition: width 0.3s ease; overflow: hidden;">
      <div style="height: 60px; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 16px; font-weight: 700;">
        Despacho Aduaneiro
      </div>
      <el-menu :default-active="$route.path" router background-color="#304156" text-color="#bfcbd9" active-text-color="#409eff">
        <el-menu-item index="/dashboard"><el-icon><DataAnalysis/></el-icon><span>Painel</span></el-menu-item>
        <el-menu-item index="/processes"><el-icon><Document/></el-icon><span>Importa</span></el-menu-item>
        <el-menu-item index="/exporta"><el-icon><Upload/></el-icon><span>Exporta</span></el-menu-item>
        <el-menu-item index="/ocultos"><el-icon><Hide/></el-icon><span>Ocultos</span></el-menu-item>
        <el-menu-item index="/chat"><el-icon><ChatDotRound/></el-icon><span>Chat</span></el-menu-item>
        <el-menu-item index="/logs" v-if="auth.isAdmin"><el-icon><List/></el-icon><span>Registos</span></el-menu-item>
        <el-menu-item index="/users" v-if="auth.isAdmin"><el-icon><User/></el-icon><span>Utilizadores</span></el-menu-item>
      </el-menu>
    </el-aside>

    <el-container>
      <el-header style="background: #fff; display: flex; align-items: center; justify-content: space-between; box-shadow: 0 1px 4px rgba(0,0,0,0.08);">
        <div style="display: flex; align-items: center; gap: 12px;">
          <el-icon :size="28" style="cursor: pointer; color: #fff; background: #006400; padding: 6px; border-radius: 6px; box-shadow: 0 2px 6px rgba(0,0,0,0.3); transition: all 0.2s;" @click="sidebarCollapsed = !sidebarCollapsed" @mouseenter="$event.target.style.background='#228b22'" @mouseleave="$event.target.style.background='#006400'">
            <Fold v-if="!sidebarCollapsed" />
            <Expand v-else />
          </el-icon>
          <div style="font-size: 18px; font-weight: 600; color: #333;">{{ $route.meta.title || 'Sistema' }}</div>
        </div>
        <div style="display: flex; align-items: center; gap: 16px;">
          <div style="display: flex; align-items: center; gap: 4px;">
            <span class="online-dot"></span>
            <span style="font-size: 13px; color: #666;">{{ socketStore.onlineUsers.length }} online</span>
          </div>
          <el-badge :value="unreadCount" :hidden="unreadCount === 0" :max="99" :type="hasOverrideNotification ? 'danger' : 'primary'">
            <el-icon :size="20" :style="hasOverrideNotification ? 'cursor: pointer; color: #cc0000;' : 'cursor: pointer;'" @click="showNotifications = !showNotifications"><Bell/></el-icon>
          </el-badge>
          <el-dropdown @command="handleCommand">
            <span style="cursor: pointer; display: flex; align-items: center; gap: 6px;">
              <el-avatar :size="32" style="background: #409eff;">{{ auth.user?.display_name?.charAt(0) }}</el-avatar>
              <span style="font-size: 14px;">{{ auth.user?.display_name }}</span>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="logout">Terminar sessão</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>

      <el-main style="background: #f0f2f5; overflow: auto;">
        <router-view />
      </el-main>
    </el-container>

    <el-drawer v-model="showNotifications" title="Notificações" direction="rtl" size="350px">
      <div v-if="notifications.length === 0" style="text-align: center; color: #999; padding: 40px;">Sem notificações</div>
      <div v-for="n in notifications" :key="n.id" :style="n.type === 'override' ? 'padding: 12px; border-bottom: 1px solid #eee; background: #fff0f0; border-left: 4px solid #cc0000; display: flex; align-items: flex-start; gap: 8px;' : 'padding: 12px; border-bottom: 1px solid #eee; display: flex; align-items: flex-start; gap: 8px;'">
        <el-button size="small" type="danger" circle style="flex-shrink: 0; width: 24px; height: 24px; min-height: 24px; padding: 0;" @click.stop="deleteNotification(n)">
          <el-icon :size="12"><Close/></el-icon>
        </el-button>
        <div style="flex: 1; cursor: pointer;" @click="markRead(n)">
          <div :style="n.type === 'override' ? 'font-weight: 700; font-size: 14px; color: #cc0000;' : 'font-weight: 600; font-size: 14px;'">{{ n.title }}</div>
          <div :style="n.type === 'override' ? 'font-size: 12px; color: #cc0000; margin-top: 4px;' : 'font-size: 12px; color: #999; margin-top: 4px;'">{{ n.content }}</div>
          <div style="font-size: 11px; color: #ccc; margin-top: 4px;">{{ n.created_at }}</div>
        </div>
      </div>
    </el-drawer>
  </el-container>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useSocketStore } from '../stores/socket'
import axios from 'axios'

const router = useRouter()
const auth = useAuthStore()
const socketStore = useSocketStore()
const showNotifications = ref(false)
const notifications = ref([])
const sidebarCollapsed = ref(false)

const unreadCount = computed(() => notifications.value.filter(n => !n.is_read).length)
const hasOverrideNotification = computed(() => notifications.value.some(n => n.type === 'override' && !n.is_read))

async function loadNotifications() {
  try {
    const res = await axios.get('/api/chat/notifications')
    notifications.value = res.data
  } catch (e) {}
}

function markRead(n) {
  if (!n.is_read) {
    axios.put(`/api/chat/notifications/${n.id}/read`)
    n.is_read = 1
  }
  if (n.related_id) router.push(`/processes/${n.related_id}`)
}

async function deleteNotification(n) {
  try {
    await axios.delete(`/api/chat/notifications/${n.id}`)
    notifications.value = notifications.value.filter(item => item.id !== n.id)
  } catch (e) {}
}

function handleCommand(cmd) {
  if (cmd === 'logout') {
    socketStore.disconnect()
    auth.logout()
    router.push('/login')
  }
}

onMounted(() => {
  socketStore.connect()
  loadNotifications()
  socketStore.on('notification:new', () => loadNotifications())

})

onUnmounted(() => {
  socketStore.off('notification:new')
})
</script>