<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useApp } from '../stores/app'
import { errorMessage } from '../lib/errors'
import LoginForm from '../components/LoginForm.vue'
import PositionPicker from '../components/PositionPicker.vue'

const app = useApp()
const token = String(useRoute().params.token)
const step = ref<'login' | 'joining' | 'pick' | 'install'>('joining')
const error = ref('')
const ua = navigator.userAgent
const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const standalone = matchMedia('(display-mode: standalone)').matches
// Встроенный браузер мессенджера: на iOS в нём нет «Safari» в UA, на Android — «; wv)».
// В нём установка на экран «Домой» не сработает — надо открыть ссылку в обычном браузере.
const inApp = isIOS ? !/Safari/.test(ua) : /; wv\)/.test(ua)

async function join() {
  step.value = 'joining'
  error.value = ''
  try {
    await app.join(token)
    step.value = app.me?.position_id || app.isOwner ? 'install' : 'pick'
  } catch (e) {
    error.value = errorMessage(e)
  }
}

onMounted(async () => {
  await app.start()
  if (app.user) join()
  else step.value = 'login'
})
</script>

<template>
  <main class="mx-auto max-w-sm space-y-4 p-6">
    <h1 class="text-2xl font-semibold">Приглашение в Пюпитр</h1>
    <template v-if="error">
      <p class="text-red-400">{{ error }}</p>
      <button v-if="app.user" class="btn" @click="join">Повторить</button>
    </template>
    <template v-else-if="step === 'login'">
      <p>Войдите по почте: пароль не нужен, придёт код.</p>
      <LoginForm @done="join" />
    </template>
    <p v-else-if="step === 'joining'">Подключаемся…</p>
    <template v-else-if="step === 'pick'">
      <PositionPicker @picked="step = 'install'" />
      <button class="link" @click="step = 'install'">Выбрать позже</button>
    </template>
    <template v-else>
      <p>Готово, вы в коллективе.</p>
      <p v-if="inApp && !standalone" class="rounded border border-amber-500 p-3 text-sm text-amber-200">
        Ссылка открыта во встроенном браузере — установить приложение отсюда не получится.
        Откройте её в обычном браузере ({{ isIOS ? 'Safari' : 'Chrome' }}) через меню или кнопку браузера.
      </p>
      <div v-if="!standalone && !inApp" class="space-y-2 text-sm text-neutral-300">
        <p v-if="isIOS">
          Чтобы ноты были под рукой без сети, добавьте приложение на экран «Домой»:
          кнопка «Поделиться» → «На экран „Домой“». Потом откройте его с экрана «Домой»
          и войдите ещё раз по почте — у установленного приложения своя память.
        </p>
        <p v-else>
          Установите приложение: в меню браузера выберите «Установить приложение»
          или «Добавить на главный экран».
        </p>
      </div>
      <RouterLink to="/" class="btn inline-block">Открыть Пюпитр</RouterLink>
    </template>
  </main>
</template>
