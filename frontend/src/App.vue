<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import PuppetStage from './PuppetStage.vue'
import { initialAnchors, type AnchorId } from './stage'
import { sampleDemo, techniques } from './techniques'

const selected = ref<(typeof techniques)[number]>(techniques[0])
const displacements = ref(initialAnchors())
const selectedAnchor = ref<AnchorId | null>(null)
const mode = ref<'ready' | 'demo' | 'practice'>('ready')
let demoFrame: number | null = null

const stageStatus = computed(() => {
  if (mode.value === 'demo') return '示范播放中'
  if (mode.value === 'practice') return '练习中'
  return '准备就绪'
})

function cancelDemo() {
  if (demoFrame !== null) {
    cancelAnimationFrame(demoFrame)
    demoFrame = null
  }
}

function selectTechnique(technique: (typeof techniques)[number]) {
  if (selected.value.id === technique.id) return
  cancelDemo()
  selected.value = technique
  displacements.value = initialAnchors()
  selectedAnchor.value = null
  mode.value = 'ready'
}

function playDemo() {
  cancelDemo()
  if (mode.value === 'demo') {
    displacements.value = initialAnchors()
    mode.value = 'ready'
    return
  }

  const keyframes = selected.value.demoKeyframes
  const duration = keyframes[keyframes.length - 1].elapsedMs
  const start = performance.now()
  selectedAnchor.value = null
  mode.value = 'demo'
  displacements.value = sampleDemo(keyframes, 0)

  function tick(now: number) {
    const elapsed = Math.min(now - start, duration)
    displacements.value = sampleDemo(keyframes, elapsed)
    if (elapsed < duration) {
      demoFrame = requestAnimationFrame(tick)
      return
    }
    demoFrame = null
    mode.value = 'ready'
  }

  demoFrame = requestAnimationFrame(tick)
}

function startOrResetPractice() {
  cancelDemo()
  displacements.value = initialAnchors()
  selectedAnchor.value = null
  mode.value = 'practice'
}

onBeforeUnmount(cancelDemo)
</script>

<template>
  <header class="site-header">
    <div class="site-header__inner">
      <span class="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none">
          <path d="M6 7h20M10 7v9m6-9v5m6-5v9M16 17v8m-4 0h8M11 17l5 2 5-2" />
          <circle cx="16" cy="14.5" r="2.5" />
          <circle cx="10" cy="17" r="1" />
          <circle cx="22" cy="17" r="1" />
        </svg>
      </span>
      <span class="site-title">泉州提线木偶</span>
      <span class="site-section">基础技法实训</span>
    </div>
  </header>

  <main class="workspace">
    <div class="intro">
      <h1>提线木偶实训</h1>
      <p>选择技法，观看示范，再用七根提线操控木偶。</p>
    </div>

    <div class="workspace-grid">
      <section class="stage-card" aria-labelledby="stage-heading">
        <div class="stage-heading">
          <h2 id="stage-heading">练习舞台</h2>
          <span class="stage-status" :class="{ 'stage-status--active': mode !== 'ready' }" role="status">
            <span aria-hidden="true"></span>{{ stageStatus }}
          </span>
        </div>

        <PuppetStage
          v-model:anchors="displacements"
          v-model:selected-anchor="selectedAnchor"
          :interactive="mode === 'practice'"
        />

        <div class="stage-caption">
          <span>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 5v14m-4-10 4-4 4 4m-8 6 4 4 4-4" />
            </svg>
            {{ mode === 'practice' ? '上下拖动锚点，或使用方向键微调。' : '点击「开始练习」后拖动锚点。' }}
          </span>
          <div class="stage-actions">
            <button class="reset-button" type="button" @click="playDemo">
              <svg v-if="mode !== 'demo'" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="m7 4.5 8 5.5-8 5.5z" />
              </svg>
              <svg v-else viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <rect x="5.5" y="5.5" width="9" height="9" rx="1" />
              </svg>
              {{ mode === 'demo' ? '停止示范' : '观看示范' }}
            </button>
            <button class="reset-button stage-primary" type="button" @click="startOrResetPractice">
              {{ mode === 'practice' ? '重置姿态' : '开始练习' }}
            </button>
          </div>
        </div>
      </section>

      <aside class="sidebar-card technique-panel" aria-labelledby="technique-heading">
        <h2 id="technique-heading">选择技法</h2>
        <div class="techniques" role="group" aria-label="基础技法">
          <button
            v-for="technique in techniques"
            :key="technique.id"
            class="technique-option"
            type="button"
            :aria-pressed="technique.id === selected.id"
            @click="selectTechnique(technique)"
          >
            <span class="technique-icon" aria-hidden="true">
              <svg v-if="technique.id === 'stand'" viewBox="0 0 32 32" fill="none">
                <circle cx="16" cy="8" r="3.25" />
                <path d="M16 11v9m-6-6h12m-6 6-4 6m4-6 4 6M6 27h20" />
              </svg>
              <svg v-else viewBox="0 0 32 32" fill="none">
                <circle cx="19.5" cy="8.5" r="3.25" />
                <path d="m18 12-5 7-1 7m1-7 5 7m-2-11 4 3 4-3m-8 1 2 4 6-5M6 27h20" />
              </svg>
            </span>
            <strong>{{ technique.name }}</strong>
            <span class="radio-mark" aria-hidden="true"></span>
          </button>
        </div>
        <div class="technique-detail">
          <h3>动作要点</h3>
          <p>{{ selected.description }}</p>
          <ol class="technique-steps">
            <li v-for="(step, index) in selected.steps" :key="step">
              <span aria-hidden="true">{{ index + 1 }}</span>{{ step }}
            </li>
          </ol>
        </div>
      </aside>
    </div>
  </main>
</template>
