<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import logo from './assets/img/logo.png'
import barrierFreeIcon from './assets/img/barrierFree.png'
import audio10min from './assets/audio/10min.wav'
import audio7min from './assets/audio/7min.wav'
import audio5min from './assets/audio/5min.wav'
import audio3min from './assets/audio/3min.wav'
import audioArrived from './assets/audio/arrived.wav'
import { busLines } from './data/busLines'
import { getLineColorByIndex } from './data/lineColors'

const formatSpeed = (speed) => `${speed} km/h`
const formatDistance = (meters) => `${meters} 米`
const formatStops = (stops) => `${stops} 站`

// 全局倒计时：用于“预计到达”剩余时间显示
const now = ref(Date.now())
const startTimestamp = Date.now()
let timerId

// 已经播放过的提示音，避免重复播放
const playedAlertKeys = new Set()
// 是否已获得用户交互授权播放音频
const audioEnabled = ref(false)
// 记录每条线路第一班车上次的剩余秒数，用于判断是否刚刚跨过阈值
const lastRemainingByTrip = new Map()

const alertThresholds = [
  { seconds: 10 * 60, audio: audio10min },
  { seconds: 7 * 60, audio: audio7min },
  { seconds: 5 * 60, audio: audio5min },
  { seconds: 3 * 60, audio: audio3min },
  { seconds: 0, audio: audioArrived },
]

const playAlertIfNeeded = () => {
  if (!audioEnabled.value) return

  const elapsed = Math.floor((now.value - startTimestamp) / 1000)

  busLines.forEach((line) => {
    const firstTrip = line.trips?.[0]
    if (!firstTrip || typeof firstTrip.etaSeconds !== 'number' || firstTrip.etaSeconds === null) {
      return
    }

    const remaining = Math.max(firstTrip.etaSeconds - elapsed, 0)
    const prevRemaining = lastRemainingByTrip.has(firstTrip.id)
      ? lastRemainingByTrip.get(firstTrip.id)
      : remaining
    lastRemainingByTrip.set(firstTrip.id, remaining)

    alertThresholds.forEach(({ seconds, audio }) => {
      const key = `${firstTrip.id}-${seconds}`
      if (playedAlertKeys.has(key)) return

      // 仅在“从大于阈值”到“小于等于阈值”的那一刻触发一次
      if (prevRemaining > seconds && remaining <= seconds) {
        const sound = new Audio(audio)
        // play() 返回 Promise，这里显式吞掉异常，避免控制台出现未捕获错误
        void sound.play().catch(() => {
          // 浏览器可能因为未交互禁止自动播放，这里静默忽略
        })
        playedAlertKeys.add(key)
      }
    })
  })
}

onMounted(() => {
  timerId = setInterval(() => {
    now.value = Date.now()
    playAlertIfNeeded()
  }, 1000)
})

onUnmounted(() => {
  if (timerId) {
    clearInterval(timerId)
  }
})

// 引导用户点击一次以启用音频
const enableAudio = () => {
  if (audioEnabled.value) return
  audioEnabled.value = true

  // 初始化每条线路第一班车的剩余时间，避免一开启就连环触发多次提示音
  const elapsed = Math.floor((now.value - startTimestamp) / 1000)
  busLines.forEach((line) => {
    const firstTrip = line.trips?.[0]
    if (!firstTrip || typeof firstTrip.etaSeconds !== 'number' || firstTrip.etaSeconds === null) {
      return
    }
    const remaining = Math.max(firstTrip.etaSeconds - elapsed, 0)
    lastRemainingByTrip.set(firstTrip.id, remaining)
  })
}

const formatEtaCountdown = (trip) => {
  if (typeof trip.etaSeconds !== 'number' || trip.etaSeconds === null) {
    // 没有倒计时配置时，回退到原来的静态文案
    return trip.eta || '—'
  }

  const elapsed = Math.floor((now.value - startTimestamp) / 1000)
  const remaining = Math.max(trip.etaSeconds - elapsed, 0)

  const minutes = Math.floor(remaining / 60)
  const seconds = remaining % 60

  return `${minutes} 分 ${seconds.toString().padStart(2, '0')} 秒`
}
</script>

<template>
  <div class="min-h-screen bg-base-200 text-base-content flex flex-col">
    <!-- 顶部导航栏 -->
    <div class="navbar bg-base-100 shadow-md px-4 py-1 min-h-0">
      <!-- 左侧 logo -->
      <div class="flex-none flex items-center">
        <img :src="logo" alt="logo" class="h-14 w-14 sm:h-20 sm:w-48 object-contain" />
      </div>

      <!-- 中间标题：居中显示 -->
      <div class="flex-1 flex items-center justify-center">
        <span class="text-2xl font-bold tracking-wide whitespace-nowrap">
          杭州实时公交电子看板
        </span>
      </div>

      <!-- 右侧操作区域 -->
      <div class="flex-none flex items-center gap-2">
        <span class="badge badge-outline badge-primary hidden sm:inline-flex">
          Beta 预览版
        </span>
        <button class="btn btn-ghost" onclick="about_modal.showModal()">
          关于
        </button>
      </div>
    </div>

    <!-- 主体内容 -->
    <main class="flex-1 overflow-y-auto">
      <div class="max-w-6xl mx-auto py-6 px-4 lg:px-0 space-y-4">
        <!-- 音频授权提示 -->
        <div
          v-if="!audioEnabled"
          class="alert alert-info shadow-sm flex flex-wrap items-center gap-3 text-sm"
        >
          <span>为确保提示音正常播放，请先点击右侧按钮启用音频。</span>
          <button class="btn btn-sm btn-primary" @click="enableAudio">
            启用提示音
          </button>
        </div>

        <div class="space-y-1">
          <h2 class="text-2xl font-semibold">线路总览</h2>
          <p class="text-base opacity-70">
            数据仅供参考，请以实际排图为准。
          </p>
        </div>

        <!-- 线路折叠卡片 -->
        <div class="space-y-3">
          <div
            v-for="(line, lineIndex) in busLines"
            :key="line.id"
            class="collapse collapse-arrow bg-base-100 shadow-sm rounded-box"
          >
            <input type="checkbox" :checked="true" />
            <div class="collapse-title flex flex-wrap items-center gap-3">
              <div class="flex items-center gap-2">
                <span
                  class="badge badge-lg font-mono border-0 text-base-100"
                  :style="{ backgroundColor: getLineColorByIndex(lineIndex) }"
                >
                  {{ line.code }}
                </span>
                <span class="font-semibold text-base sm:text-lg">
                  {{ line.name }}
                </span>
              </div>
              <div class="flex-1 flex flex-wrap items-center gap-3 text-base justify-between">
                <div class="flex items-center gap-1">
                  <span class="font-medium">{{ line.startStation }}</span>
                  <span class="opacity-70">→</span>
                  <span class="font-medium">{{ line.endStation }}</span>
                </div>
                <div class="flex items-center gap-2 text-sm opacity-80">
                  <span>运行时间</span>
                  <span class="font-mono">
                    {{ line.serviceTime.start }} - {{ line.serviceTime.end }}
                  </span>
                </div>
              </div>
            </div>

            <div class="collapse-content border-t border-base-200">
              <!-- 线路图 Steps -->
              <section class="py-4 space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <h3 class="text-base font-semibold uppercase tracking-wide opacity-70">
                    线路示意
                  </h3>
                  <span class="text-sm opacity-70">
                    共 {{ line.stations.length }} 站 · 全程 {{ line.totalDistanceKm }} km
                  </span>
                </div>
                <ul
                  class="steps steps-horizontal w-full overflow-x-auto pb-2"
                  :style="{ '--line-color': getLineColorByIndex(lineIndex) }"
                >
                  <li
                    v-for="(station, index) in line.stations"
                    :key="station.name + index"
                    class="step"
                    :class="{
                      'step-primary': index <= line.currentStationIndex
                    }"
                  >
                    <span class="text-sm whitespace-nowrap">
                      {{ station.name }}
                    </span>
                  </li>
                </ul>
              </section>

              <!-- 班次 Accordion -->
              <section class="space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <h3 class="text-base font-semibold uppercase tracking-wide opacity-70">
                    班次信息
                  </h3>
                  <span class="text-sm opacity-70">
                    当前 {{ line.trips.length }} 个班次
                  </span>
                </div>

                <div class="space-y-2">
                  <details
                    v-for="(trip, index) in line.trips"
                    :key="trip.id"
                    class="collapse collapse-plus border border-base-200 bg-base-100"
                    :open="index === 0"
                  >
                    <summary class="collapse-title flex flex-wrap items-center gap-3">
                      <span class="badge badge-lg badge-info font-semibold text-base-100">
                        第 {{ index + 1 }} 班
                      </span>
                      <div class="flex-1 flex flex-wrap items-center gap-3 text-sm">
                        <div class="flex items-center gap-2">
                          <span class="opacity-70">预计到达</span>
                          <span class="font-mono text-lg font-semibold">
                            {{ formatEtaCountdown(trip) }}
                          </span>
                        </div>
                        <div class="flex items-center gap-2">
                          <span class="opacity-70">平均速度</span>
                          <span class="font-mono">{{ formatSpeed(trip.avgSpeedKmh) }}</span>
                        </div>
                      </div>
                    </summary>

                    <div class="collapse-content flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div class="space-y-1 text-sm">
                        <div class="flex flex-wrap items-center gap-2">
                          <span class="opacity-70">车牌号</span>
                          <span class="font-mono font-semibold">
                            {{ trip.plateNumber }}
                          </span>
                          <span class="badge badge-md badge-info text-base-100">
                            {{ trip.vehicleType }}
                          </span>
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                          <span class="opacity-70">下一站</span>
                          <span class="font-semibold">{{ trip.nextStation }}</span>
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                          <span class="opacity-70">距离当前站</span>
                          <span class="font-mono">
                            {{ formatDistance(trip.distanceMeters) }}
                          </span>
                          <span class="opacity-70">
                            （{{ formatStops(trip.stopsCount) }}）
                          </span>
                        </div>
                      </div>

                      <div class="flex items-center justify-start sm:justify-end gap-3">
                        <div
                          class="tooltip tooltip-left"
                          data-tip="是否配备无障碍设施"
                        >
                          <div class="flex items-center gap-2">
                            <img
                              v-if="trip.hasBarrierFree"
                              :src="barrierFreeIcon"
                              alt="无障碍设施"
                              class="w-8 h-8 sm:w-10 sm:h-10 object-contain"
                            />
                            <div
                              v-else
                              class="w-8 h-8 sm:w-10 sm:h-10 rounded-box border border-dashed border-base-300 flex items-center justify-center text-xs opacity-60"
                            >
                              无
                            </div>
                            <span class="text-xs sm:text-sm opacity-80">
                              残障设施
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </details>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </main>

    <!-- 关于弹窗 -->
    <dialog id="about_modal" class="modal">
      <div class="modal-box max-w-md">
        <h3 class="font-bold text-lg mb-2">关于本项目</h3>
        <p class="text-sm opacity-80 mb-3">
          这是一个使用 Vue 3、Tailwind CSS 与 daisyUI 搭建的「杭州实时公交电子看板」示例页面，
          用于演示公交线路与班次信息的可视化展示。
        </p>
        <div class="space-y-1 text-sm">
          <p><span class="font-medium">作者：</span>（在这里填写你的名字）</p>
          <p><span class="font-medium">说明：</span>当前页面所有数据均为假数据，仅作界面展示使用。</p>
        </div>
        <div class="modal-action">
          <form method="dialog">
            <button class="btn btn-primary btn-sm">知道了</button>
          </form>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop">
        <button>close</button>
      </form>
    </dialog>
  </div>
</template>
