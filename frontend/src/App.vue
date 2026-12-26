<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import PuppetStage from './PuppetStage.vue'
import type { PracticeHint, PracticeSession, ScoreResult } from './practice'
import { initialAnchors, strings, type AnchorId, type Anchors } from './stage'
import { sampleDemo, techniques, type Technique, type TechniqueId } from './techniques'

const selectedId = ref<TechniqueId | null>(null)
const selected = computed(() => techniques.find(technique => technique.id === selectedId.value))
const startingAnchors = computed(() => selected.value?.demoKeyframes[0].displacements ?? initialAnchors())
const displacements = shallowRef(initialAnchors())
const selectedAnchor = ref<AnchorId | null>(null)
const offsetX = ref(0)
const mode = ref<'ready' | 'loading' | 'demo' | 'practice' | 'result'>('ready')
const hint = shallowRef<PracticeHint | null>(null)
const groupMode = ref<'off' | 'selecting' | 'moving'>('off')
const emptyGroup: readonly AnchorId[] = []
const groupSelection = shallowRef(emptyGroup)
const groupError = ref('')
const score = shallowRef<ScoreResult | null>(null)
const fieldError = ref('')
const notice = ref<{ kind: 'success' | 'error'; message: string } | null>(null)
const techniqueForm = ref<HTMLFormElement | null>(null)
const resultHeading = ref<HTMLHeadingElement | null>(null)
const dimensions = [
  { id: 'synchronization', label: '线位同步度' },
  { id: 'timing', label: '动作时序' },
  { id: 'poseAccuracy', label: '姿态偏差' },
] as const

let demoFrame: number | null = null
let practiceTimer: number | null = null
let practiceModule: typeof import('./practice') | undefined
let session: PracticeSession | undefined
let startedAt = 0
let revision = 0

const statusLabels = { ready: '准备就绪', loading: '加载练习中', demo: '示范播放中', practice: '练习中', result: '已结算' }
const complete = computed(() => !!selected.value && (hint.value?.stepId ?? 0) >= selected.value.steps.length)
const linkSuggestion = computed(() => {
  const technique = selected.value
  const stepId = hint.value?.stepId
  return stepId !== undefined && technique && 'linkSuggestion' in technique.steps[stepId]
    ? technique.steps[stepId].linkSuggestion
    : undefined
})
const interactive = computed(() => mode.value === 'practice' && !complete.value)
const linkedAnchors = computed(() => groupMode.value === 'moving' ? groupSelection.value : emptyGroup)
const groupName = computed(() => strings.filter(line => groupSelection.value.includes(line.id)).map(line => line.label).join(' ＋ '))
const groupAction = computed(() => ({ off: '选择联动线', selecting: '启用联动', moving: '取消联动' })[groupMode.value])

function clearGroup() {
  groupMode.value = 'off'
  groupSelection.value = emptyGroup
  groupError.value = ''
}

watch([interactive, () => hint.value?.stepId], clearGroup)

function changeGroupMode() {
  if (!interactive.value) return
  selectedAnchor.value = null
  if (groupMode.value === 'off') {
    groupMode.value = 'selecting'
  } else if (groupMode.value === 'selecting') {
    if (groupSelection.value.length < 2) {
      groupError.value = '请至少选择两根线。'
      return
    }
    groupMode.value = 'moving'
  } else {
    clearGroup()
  }
}

function toggleGroupAnchor(id: AnchorId) {
  if (!interactive.value || groupMode.value !== 'selecting') return
  const current = groupSelection.value
  groupSelection.value = current.includes(id) ? current.filter(anchor => anchor !== id) : [...current, id]
  groupError.value = ''
}

function cancelDemo() {
  if (demoFrame !== null) {
    cancelAnimationFrame(demoFrame)
    demoFrame = null
  }
}

function clearPracticeTimer() {
  if (practiceTimer !== null) window.clearInterval(practiceTimer)
  practiceTimer = null
}

function selectTechnique(technique: Technique) {
  if (selectedId.value === technique.id) return
  revision += 1
  cancelDemo()
  clearPracticeTimer()
  session = undefined
  selectedId.value = technique.id
  displacements.value = { ...startingAnchors.value }
  selectedAnchor.value = null
  offsetX.value = 0
  hint.value = null
  score.value = null
  notice.value = null
  fieldError.value = ''
  mode.value = 'ready'
}

function requireTechnique() {
  if (selected.value) return selected.value
  fieldError.value = '请先选择一项练习技法。'
  techniqueForm.value?.querySelector<HTMLInputElement>('input[type="radio"]')?.focus()
  return null
}

function playDemo() {
  const technique = requireTechnique()
  if (!technique || mode.value === 'practice' || mode.value === 'loading') return
  cancelDemo()
  notice.value = null
  if (mode.value === 'demo') {
    displacements.value = { ...startingAnchors.value }
    offsetX.value = 0
    mode.value = 'ready'
    return
  }

  const keyframes = technique.demoKeyframes
  const duration = keyframes.at(-1)?.elapsedMs ?? 0
  if (!duration) {
    notice.value = { kind: 'error', message: '当前技法的示范不可用，可以直接开始练习。' }
    return
  }

  const start = performance.now()
  score.value = null
  hint.value = null
  selectedAnchor.value = null
  mode.value = 'demo'
  displacements.value = keyframes[0].displacements
  offsetX.value = keyframes[0].offsetX

  function tick(now: number) {
    const sample = sampleDemo(keyframes, now - start)
    displacements.value = sample.displacements
    offsetX.value = sample.offsetX
    if (sample.elapsedMs < duration) {
      demoFrame = requestAnimationFrame(tick)
      return
    }
    demoFrame = null
    mode.value = 'ready'
    notice.value = { kind: 'success', message: '示范播放完成，可以开始练习。' }
  }

  demoFrame = requestAnimationFrame(tick)
}

function refreshHint() {
  if (!session || !practiceModule || mode.value !== 'practice') return
  hint.value = practiceModule.evaluatePractice(session, performance.now() - startedAt)
  if (session.technique.id === 'walk') offsetX.value = session.metrics.completedSteps * session.technique.criteria.stepDistance
  if (complete.value) {
    clearPracticeTimer()
  } else if (practiceTimer === null && (session.technique.id === 'stand' || (session.technique.id === 'walk' && session.currentStep === session.technique.steps.length - 1))) {
    practiceTimer = window.setInterval(refreshHint, 80)
  }
}

async function startPractice() {
  const technique = requireTechnique()
  if (!technique || mode.value === 'loading') return
  const request = ++revision
  const resetting = mode.value === 'practice'
  cancelDemo()
  clearPracticeTimer()
  notice.value = null

  try {
    if (!practiceModule) {
      mode.value = 'loading'
      const module = await import('./practice')
      if (request !== revision) return
      practiceModule = module
    }

    session = practiceModule.createPractice(technique)
    displacements.value = session.anchors
    selectedAnchor.value = null
    clearGroup()
    offsetX.value = 0
    score.value = null
    startedAt = performance.now()
    mode.value = 'practice'
    refreshHint()
    if (resetting) notice.value = { kind: 'success', message: '本局已重置，可以从第一步开始。' }
  } catch {
    if (request !== revision) return
    session = undefined
    mode.value = score.value ? 'result' : 'ready'
    notice.value = { kind: 'error', message: '练习加载失败，请重试。如果仍然失败，请刷新页面。' }
  }
}

function updateAnchors(changes: Partial<Anchors>) {
  if (!session || !interactive.value) return
  if (!strings.some(({ id }) => changes[id] !== undefined && displacements.value[id] !== changes[id])) return
  session.anchors = { ...session.anchors, ...changes }
  displacements.value = session.anchors
  refreshHint()
}

async function finishPractice() {
  if (!session || !practiceModule || mode.value !== 'practice') return
  try {
    const finalHint = practiceModule.evaluatePractice(session, performance.now() - startedAt)
    score.value = practiceModule.scorePractice(session, finalHint)
    clearPracticeTimer()
    hint.value = null
    selectedAnchor.value = null
    mode.value = 'result'
    notice.value = { kind: 'success', message: '本局已结算。' }
    await nextTick()
    resultHeading.value?.focus()
  } catch {
    notice.value = { kind: 'error', message: '暂时无法结算，请再试一次。' }
  }
}

onBeforeUnmount(() => {
  revision += 1
  cancelDemo()
  clearPracticeTimer()
})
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
      <span class="site-section">基础技法模拟练习</span>
    </div>
  </header>

  <main class="workspace">
    <div class="intro">
      <h1>提线木偶模拟练习</h1>
      <p>选择一项技法，用七根提线操控木偶。</p>
    </div>

    <div class="workspace-grid">
      <section class="stage-card" aria-labelledby="stage-heading">
        <div class="stage-heading">
          <h2 id="stage-heading">练习舞台</h2>
          <span class="stage-status" :class="{ 'stage-status--active': mode !== 'ready' }" role="status">
            <span aria-hidden="true"></span>{{ statusLabels[mode] }}
          </span>
        </div>

        <div class="stage-viewport" :class="{ 'with-controls': mode === 'practice' }">
          <div v-if="mode === 'practice'" class="stage-controls">
            <button
              class="reset-button group-button"
              :class="{ 'group-active': groupMode !== 'off' }"
              type="button"
              :disabled="!interactive"
              aria-describedby="group-guide"
              @click="changeGroupMode"
            >{{ groupAction }}</button>
            <div id="group-guide" class="group-guide" aria-live="polite">
              <strong v-if="groupName">{{ groupName }}</strong>
              <p v-if="groupError" class="group-error" role="alert">{{ groupError }}</p>
              <p v-else-if="groupMode === 'selecting'">点选至少两个锚点，再启用联动。</p>
              <p v-else-if="groupMode === 'moving'">{{ selectedId === 'walk' ? '拖动任一高亮锚点向右迈步，向左回位。' : '上下拖动任一高亮锚点。' }}</p>
              <button v-if="groupMode === 'selecting'" class="cancel-selection" type="button" @click="clearGroup">取消选线</button>
            </div>
          </div>
          <PuppetStage
            v-model:selected-anchor="selectedAnchor"
            :anchors="displacements"
            :starting-anchors="startingAnchors"
            :targets="interactive ? hint?.targetAnchors : undefined"
            :interactive="interactive"
            :technique-id="selectedId"
            :offset-x="offsetX"
            :selecting-group="groupMode === 'selecting'"
            :group-selection="groupSelection"
            :linked-anchors="linkedAnchors"
            @anchor-change="updateAnchors"
            @toggle-group-anchor="toggleGroupAnchor"
          />
        </div>

        <div v-if="mode === 'practice' && hint" class="stage-guide" aria-live="polite">
          <strong>{{ complete ? '动作已完成' : selected?.steps[hint.stepId]?.name }}</strong>
          <p>{{ hint.message }}</p>
          <p v-if="linkSuggestion" class="link-suggestion">建议联动：{{ linkSuggestion }}</p>
          <p v-if="interactive" class="target-key"><i class="key-origin" aria-hidden="true"></i> 起始位置 <i class="key-goal" aria-hidden="true"></i> 目标位置</p>
        </div>

        <div class="stage-caption">
          <span>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 5v14m-4-10 4-4 4 4m-8 6 4 4 4-4" />
            </svg>
            {{ mode === 'demo' ? '示范期间请观察提线与木偶。' : '上下拖动锚点，或使用方向键微调。' }}
          </span>
          <div class="stage-actions">
            <button v-if="mode !== 'practice'" class="reset-button" type="button" :disabled="mode === 'loading'" @click="playDemo">
              <svg v-if="mode !== 'demo'" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="m7 4.5 8 5.5-8 5.5z" />
              </svg>
              <svg v-else viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <rect x="5.5" y="5.5" width="9" height="9" rx="1" />
              </svg>
              {{ mode === 'demo' ? '停止示范' : '观看示范' }}
            </button>
            <button v-if="mode === 'practice'" class="reset-button" type="button" @click="startPractice">重置姿态</button>
            <button v-if="mode === 'practice'" class="reset-button stage-primary" type="button" @click="finishPractice">结束练习</button>
            <button v-else class="reset-button stage-primary" type="submit" form="technique-form" :aria-busy="mode === 'loading'" :disabled="mode === 'loading'">
              {{ mode === 'loading' ? '加载中…' : mode === 'result' ? '再练一次' : '开始练习' }}
            </button>
          </div>
        </div>
        <p v-if="notice" class="operation-message" :class="notice.kind" :role="notice.kind === 'error' ? 'alert' : 'status'">{{ notice.message }}</p>
      </section>

      <aside class="practice-sidebar">
        <section class="sidebar-card technique-panel" aria-labelledby="technique-heading">
          <h2 id="technique-heading">选择技法</h2>
          <form id="technique-form" ref="techniqueForm" novalidate @submit.prevent="startPractice">
            <div class="techniques" role="radiogroup" aria-labelledby="technique-heading" aria-required="true">
              <label v-for="technique in techniques" :key="technique.id" class="technique-option" :class="{ 'is-selected': technique.id === selectedId }">
                <input
                  type="radio"
                  name="technique"
                  :value="technique.id"
                  :checked="technique.id === selectedId"
                  required
                  :aria-invalid="!!fieldError"
                  :aria-describedby="fieldError ? 'technique-error' : undefined"
                  @change="selectTechnique(technique)"
                />
                <span class="technique-icon" aria-hidden="true">
                  <svg v-if="technique.id === 'stand'" viewBox="0 0 32 32" fill="none">
                    <circle cx="16" cy="8" r="3.25" />
                    <path d="M16 11v9m-6-6h12m-6 6-4 6m4-6 4 6M6 27h20" />
                  </svg>
                  <svg v-else-if="technique.id === 'salute'" viewBox="0 0 32 32" fill="none">
                    <circle cx="19.5" cy="8.5" r="3.25" />
                    <path d="m18 12-5 7-1 7m1-7 5 7m-2-11 4 3 4-3m-8 1 2 4 6-5M6 27h20" />
                  </svg>
                  <svg v-else viewBox="0 0 32 32" fill="none">
                    <circle cx="18" cy="7" r="3" />
                    <path d="m17 11-3 9-5 7m5-7 5 2 4 5m-8-13-5 5-4-1m10-4 4 4 5-2M6 28h20" />
                  </svg>
                </span>
                <strong>{{ technique.name }}</strong>
                <span class="radio-mark" aria-hidden="true"></span>
              </label>
            </div>
            <p v-if="fieldError" id="technique-error" class="field-error" role="alert">{{ fieldError }}</p>
          </form>
          <div v-if="selected" class="technique-detail">
            <h3>动作要点</h3>
            <p>{{ selected.description }}</p>
            <ol class="technique-steps" :class="{ 'technique-steps--detailed': selectedId === 'walk' }">
              <li v-for="(step, index) in selected.steps" :key="step.name" :aria-current="hint?.stepId === index ? 'step' : undefined">
                <span aria-hidden="true">{{ index + 1 }}</span>
                <div v-if="'instruction' in step"><strong>{{ step.name }}</strong> {{ step.instruction }}</div>
                <template v-else>{{ step.name }}</template>
              </li>
            </ol>
          </div>
          <p v-else class="empty-message">请选择技法，查看对应的动作要点。</p>
        </section>
        <section class="sidebar-card score-card" aria-labelledby="score-heading">
          <h2 id="score-heading" ref="resultHeading" tabindex="-1">练习结果</h2>
          <p v-if="!score" class="empty-message">暂无成绩。结束一局练习后，可在这里查看评分。</p>
          <template v-else>
            <p class="total-score"><strong>{{ score.total }}</strong> <span>/ 100</span></p>
            <dl class="score-breakdown">
              <div v-for="dimension in dimensions" :key="dimension.id">
                <dt>{{ dimension.label }}</dt>
                <dd>{{ score[dimension.id] }}<span> / 100</span></dd>
              </div>
            </dl>
            <ul class="score-feedback">
              <li v-for="message in score.feedback" :key="message">{{ message }}</li>
            </ul>
          </template>
        </section>
      </aside>
    </div>
  </main>
</template>
