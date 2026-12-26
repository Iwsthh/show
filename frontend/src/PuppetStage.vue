<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import PuppetFigure from './PuppetFigure.vue'
import type { TechniqueId } from './techniques'
import {
  anchorTravel,
  anchorY,
  clampDisplacement,
  puppetPose,
  strings,
  type AnchorId,
  type Anchors,
} from './stage'

const props = defineProps<{
  interactive: boolean
  anchors: Anchors
  techniqueId: TechniqueId | null
  offsetX: number
  startingAnchors: Anchors
  targets?: Partial<Anchors>
  selectingGroup: boolean
  groupSelection: readonly AnchorId[]
  linkedAnchors: readonly AnchorId[]
}>()
const emit = defineEmits<{
  anchorChange: [changes: Partial<Anchors>]
  toggleGroupAnchor: [id: AnchorId]
}>()
const selectedAnchor = defineModel<AnchorId | null>('selectedAnchor', { required: true })
const canvas = ref<SVGSVGElement | null>(null)
const walking = computed(() => props.techniqueId === 'walk')
const pose = computed(() => puppetPose(props.anchors, props.techniqueId, props.offsetX))
const markers = computed(() => strings.flatMap(({ id, x }) => {
  const target = props.targets?.[id]
  if (target === undefined) return []
  return [{ id, x, startY: anchorY + props.startingAnchors[id] * anchorTravel, goalY: anchorY + target * anchorTravel }]
}))
const drags = new Map<number, {
  ids: readonly AnchorId[]
  startX: number
  startY: number
  startValue: number
  axis: 'x' | 'y' | null
}>()
const keyboardSteps: Partial<Record<string, number>> = { ArrowUp: -0.1, ArrowDown: 0.1 }

function stagePoint(event: PointerEvent) {
  const matrix = canvas.value?.getScreenCTM()
  if (!matrix) return null
  return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
}

function movingAnchors(id: AnchorId) {
  return props.linkedAnchors.includes(id) ? props.linkedAnchors : [id]
}

function toggleGroupAnchor(id: AnchorId) {
  if (props.interactive && props.selectingGroup) emit('toggleGroupAnchor', id)
}

function setDisplacement(ids: readonly AnchorId[], value: number) {
  if (!props.interactive) return
  const nextValue = clampDisplacement(value)
  const changes: Partial<Anchors> = {}
  for (const id of ids) changes[id] = nextValue
  emit('anchorChange', changes)
}

function startDrag(event: PointerEvent, id: AnchorId) {
  if (!props.interactive || props.selectingGroup || event.button !== 0) return
  const ids = movingAnchors(id)
  if ([...drags.values()].some(drag => drag.ids.some(anchor => ids.includes(anchor)))) return
  const point = stagePoint(event)
  if (!point || !canvas.value) return

  canvas.value.setPointerCapture(event.pointerId)
  drags.set(event.pointerId, { ids, startX: point.x, startY: point.y, startValue: props.anchors[id], axis: walking.value && ids.length > 1 ? null : 'y' })
  selectedAnchor.value = id
}

function moveDrag(event: PointerEvent) {
  const drag = drags.get(event.pointerId)
  if (!drag) return
  const point = stagePoint(event)
  if (!point) return
  const dx = point.x - drag.startX
  const dy = point.y - drag.startY
  if (drag.axis === null) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 2) return
    drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
  }
  setDisplacement(drag.ids, drag.startValue + (drag.axis === 'x' ? -dx : dy) / anchorTravel)
}

function stopDrag(event: PointerEvent) {
  drags.delete(event.pointerId)
}

function moveWithKeyboard(event: KeyboardEvent, id: AnchorId) {
  if (!props.interactive) return
  if (props.selectingGroup) {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      toggleGroupAnchor(id)
    }
    return
  }
  const ids = movingAnchors(id)
  let step = keyboardSteps[event.key]
  if (walking.value && ids.length > 1) {
    if (event.key === 'ArrowRight') step = -0.1
    if (event.key === 'ArrowLeft') step = 0.1
  }
  if (step === undefined && event.key !== 'Home' && event.key !== 'End') return

  event.preventDefault()
  selectedAnchor.value = id
  const nextValue = step === undefined ? (event.key === 'Home' ? 1 : -1) : props.anchors[id] + step
  setDisplacement(ids, nextValue)
}

watch([() => props.interactive, selectedAnchor], ([interactive, selected]) => {
  if (!interactive || selected === null) drags.clear()
})
watch([() => props.linkedAnchors, () => props.selectingGroup], () => drags.clear())
</script>

<template>
  <svg
    ref="canvas"
    class="puppet-stage"
    viewBox="0 0 800 530"
    role="group"
    aria-labelledby="scene-title"
    aria-describedby="scene-description"
    @pointermove="moveDrag"
    @pointerup="stopDrag"
    @pointercancel="stopDrag"
    @lostpointercapture="stopDrag"
  >
    <title id="scene-title">泉州提线木偶舞台</title>
    <desc id="scene-description">拖动七个锚点控制木偶。用键盘聚焦锚点后可按向上和向下键调整。</desc>

    <defs>
      <radialGradient id="stage-light" cx="50%" cy="49%" r="68%">
        <stop stop-color="#fff3da" />
        <stop offset=".64" stop-color="#f4e4c5" />
        <stop offset="1" stop-color="#e3c594" />
      </radialGradient>
      <linearGradient id="curtain" x2="1" y2="0" gradientUnits="objectBoundingBox">
        <stop stop-color="#4e1f29" />
        <stop offset=".52" stop-color="#75313c" />
        <stop offset="1" stop-color="#9d4b49" />
      </linearGradient>
      <linearGradient id="stage-floor" x2="0" y2="1" gradientUnits="objectBoundingBox">
        <stop stop-color="#a86f48" />
        <stop offset="1" stop-color="#62372f" />
      </linearGradient>
      <pattern id="stage-weave" width="14" height="14" patternUnits="userSpaceOnUse">
        <path d="M0 0h14M0 7h14M0 0v14M7 0v14" stroke="#65462e" stroke-opacity=".055" />
      </pattern>
      <g id="stage-wing">
        <path d="M0 0h92C78 81 68 120 42 160 61 216 64 319 75 470H0Z" fill="url(#curtain)" />
        <path d="M0 0h17v470H0Z" fill="#5a2932" />
        <path d="M27 0c4 51 1 109-9 164 11 92 10 198 11 305M54 0c-3 58-12 119-30 163 18 86 22 213 23 306M76 0C63 77 48 132 36 162c19 91 21 218 26 307" fill="none" stroke="#d18b69" stroke-opacity=".31" stroke-width="2" />
        <path d="M91 0c-11 67-26 114-49 160 18 65 22 180 33 310" fill="none" stroke="#cf9b60" stroke-width="3" />
        <path d="M3 155c12 8 27 12 42 9m-42-4c12 9 30 13 43 9" fill="none" stroke="#d7a969" stroke-width="2" />
        <path d="M43 170c10 4 16 15 16 26m-3 0h6l3 13H54Z" fill="#d7a969" stroke="#d7a969" />
      </g>
      <g id="stage-cloud" fill="none" stroke="#aa774e" stroke-width="1.4">
        <path d="M0 20h70c17 0 16-17 3-18-9-1-14 8-7 12 5 2 8-4 4-5M2 26h48m-29-12H9c-7 0-7-8 0-8h25c11 0 19 11 11 14m41-5h15" />
      </g>
    </defs>

    <g aria-hidden="true" pointer-events="none">
      <path d="M0 0h800v530H0Z" fill="url(#stage-light)" />
      <path d="M0 0h800v470H0Z" fill="url(#stage-weave)" />
      <path d="M76 13h648v446H76Z" fill="none" stroke="#a7794f" stroke-opacity=".42" />
      <path d="M88 23h624v427H88Z" fill="none" stroke="#aa8057" stroke-opacity=".22" />
      <circle cx="400" cy="301" r="141" fill="#fbeccf" stroke="#cda574" stroke-opacity=".27" />
      <circle cx="400" cy="301" r="130" fill="none" stroke="#cda574" stroke-opacity=".23" />
      <g opacity=".33">
        <use href="#stage-cloud" x="109" y="253" />
        <use href="#stage-cloud" transform="translate(690 266) scale(-1 1)" />
        <use href="#stage-cloud" transform="translate(143 335) scale(.65)" />
        <use href="#stage-cloud" transform="translate(660 350) scale(-.68 .68)" />
      </g>
      <use href="#stage-wing" />
      <use href="#stage-wing" transform="translate(800) scale(-1 1)" />
      <path d="M0 470h800v60H0Z" fill="url(#stage-floor)" />
      <path d="M0 470h800m-800 16h800m-800 21h800M155 470l-88 60m178-60-47 60m359-60 47 60m43-60 88 60" stroke="#f1c68d" stroke-opacity=".29" />
      <ellipse :cx="400 + offsetX" cy="463" rx="82" ry="11" fill="#825838" opacity=".16" />
      <path d="M147 116h506" fill="none" stroke="#b2926c" stroke-opacity=".44" stroke-dasharray="2 6" />
    </g>

    <g class="puppet-strings" aria-hidden="true">
      <line
        v-for="{ id, x } in strings"
        :key="id"
        :class="{ 'is-selected': selectedAnchor === id, 'is-grouped': groupSelection.includes(id) }"
        :x1="x"
        :y1="anchorY + anchors[id] * anchorTravel"
        :x2="pose.attachment(id).x"
        :y2="pose.attachment(id).y"
      />
    </g>

    <PuppetFigure :pose="pose" />

    <g class="stage-markers" aria-hidden="true" pointer-events="none">
      <g v-for="marker in markers" :key="marker.id">
        <circle class="marker-origin" :cx="marker.x - 24" :cy="marker.startY" r="5" />
        <path class="marker-goal" :transform="`translate(${marker.x + 24} ${marker.goalY})`" d="M0-7 7 0 0 7-7 0Z" />
      </g>
    </g>

    <g
      v-for="{ id, label, x } in strings"
      :key="id"
      class="anchor"
      :class="{ 'is-selected': selectedAnchor === id, 'is-grouped': groupSelection.includes(id), 'anchor--linked': linkedAnchors.includes(id), 'anchor--choosing': selectingGroup, 'anchor--locked': !interactive }"
      :role="interactive ? (selectingGroup ? 'checkbox' : 'slider') : undefined"
      :tabindex="interactive ? 0 : undefined"
      :aria-label="interactive ? label : undefined"
      :aria-hidden="interactive ? undefined : true"
      :aria-checked="selectingGroup ? groupSelection.includes(id) : undefined"
      :aria-orientation="selectingGroup ? undefined : (walking && linkedAnchors.includes(id) ? 'horizontal' : 'vertical')"
      :aria-valuemin="selectingGroup ? undefined : -100"
      :aria-valuemax="selectingGroup ? undefined : 100"
      :aria-valuenow="selectingGroup ? undefined : Math.round(-anchors[id] * 100)"
      @focus="selectedAnchor = id"
      @pointerdown="startDrag($event, id)"
      @click="toggleGroupAnchor(id)"
      @keydown="moveWithKeyboard($event, id)"
    >
      <text :x="x" y="38" text-anchor="middle" aria-hidden="true">{{ label }}</text>
      <g :transform="`translate(${x} ${anchorY + anchors[id] * anchorTravel})`" aria-hidden="true">
        <rect class="anchor-hit" x="-33" y="-30" width="66" height="60" />
        <circle class="anchor-ring" r="15" />
        <circle class="anchor-dot" r="10" />
        <path class="anchor-grip" d="M-3-2h6M-3 2h6" />
      </g>
    </g>
  </svg>
</template>
