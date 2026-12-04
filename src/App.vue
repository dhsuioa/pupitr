<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useRegisterSW } from 'virtual:pwa-register/vue'
import { useApp } from './stores/app'

const { needRefresh, updateServiceWorker } = useRegisterSW()
const app = useApp()
const route = useRoute()
const router = useRouter()
const onStage = computed(() => route.path.startsWith('/stage'))

// Сессия пропала (вышли на другом устройстве, токен отозван) — на вход.
watch(() => app.user, (u) => {
  if (!u && !route.meta.public) router.replace('/login')
})
</script>

<template>
  <div v-if="app.offline && !onStage" class="bg-neutral-800 px-4 py-1 text-center text-sm text-neutral-300">
    Нет связи — показаны сохранённые данные
  </div>
  <div v-if="app.sessionLost && !onStage" class="bg-amber-300 px-4 py-1 text-center text-sm text-black">
    Вход истёк — скачанные ноты на месте. <RouterLink to="/login" class="underline">Войти снова</RouterLink>
  </div>
  <RouterView />
  <div
    v-if="needRefresh && !onStage"
    class="fixed inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-amber-300 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-black"
  >
    <span>Есть обновление приложения</span>
    <button class="rounded bg-black px-3 py-1 text-white" @click="updateServiceWorker()">Обновить</button>
  </div>
</template>
