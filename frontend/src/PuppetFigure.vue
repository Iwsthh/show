<script setup lang="ts">
import { computed } from 'vue'
import type { puppetPose } from './stage'

const props = defineProps<{ pose: ReturnType<typeof puppetPose> }>()

const sides = [
  { sign: -1, shoulder: 'leftShoulder', hand: 'leftHand', foot: 'leftFoot' },
  { sign: 1, shoulder: 'rightShoulder', hand: 'rightHand', foot: 'rightFoot' },
] as const
const layers = ['far', 'robe', 'near'] as const
const walkingCuffRise = 8
const farSleeves = computed(() => props.pose.walking ? [sides[1]] : [])
const nearSleeves = computed(() => props.pose.walking ? [sides[0]] : sides)
</script>

<template>
  <g :transform="pose.transform" aria-hidden="true" pointer-events="none" stroke-linejoin="round">
    <defs>
      <linearGradient id="robe-red" x2="1" y2=".32">
        <stop stop-color="#6e2634" />
        <stop offset=".48" stop-color="#a64446" />
        <stop offset="1" stop-color="#722c38" />
      </linearGradient>
      <linearGradient id="painted-face" x2=".95" y2=".85">
        <stop stop-color="#fff0d0" />
        <stop offset=".69" stop-color="#e9ac80" />
        <stop offset="1" stop-color="#c47d62" />
      </linearGradient>
      <pattern id="brocade" width="15" height="17" patternUnits="userSpaceOnUse">
        <path d="M7.5 4 11 8.5l-3.5 4L4 8.5Z" fill="none" stroke="#f2c67a" stroke-opacity=".32" stroke-width=".8" />
      </pattern>
    </defs>

    <g v-for="side in sides" :key="side.foot" :transform="`scale(${side.sign} 1)`">
      <path :d="`M8 94h25L${side.sign * pose.points[side.foot].x + 10} ${pose.points[side.foot].y - 8}h-21Z`" fill="#305453" stroke="#36292c" stroke-width="2" />
      <g :transform="`translate(${side.sign * pose.points[side.foot].x} ${pose.points[side.foot].y + 1})${pose.walking && side.sign < 0 ? ' scale(-.88 1)' : ''}`">
        <path d="M-11-10H9l3 8 10 2c6 3 4 10-4 11h-29c-5-1-5-8 0-21Z" fill="#352b30" stroke="#36292c" stroke-width="2" />
        <path d="M-13 6h34M9-5H-11" stroke="#d2aa6d" stroke-width="2" />
      </g>
    </g>

    <g :transform="pose.upperBodyTransform">
      <path v-if="pose.walking" :d="`M0-41h18L${pose.points.head.x + 9} ${pose.points.head.y + 64}h-18Z`" fill="#d39470" stroke="#513638" stroke-width="1.5" />

      <g v-for="layer in layers" :key="layer" :data-layer="layer">
        <g v-if="layer === 'robe'" :transform="pose.walking ? 'translate(5 0) scale(.86 1)' : undefined">
          <path d="M-35-25C-42 17-38 52-53 99q53 26 106 0C38 52 42 17 35-25Z" fill="url(#robe-red)" stroke="#472b2e" stroke-width="2" />
          <path d="M-35-25C-42 17-38 52-53 99q53 26 106 0C38 52 42 17 35-25Z" fill="url(#brocade)" />
          <path d="M-47 87q47 26 94 0l6 12q-53 26-106 0Z" fill="#273f40" stroke="#ddaa69" stroke-width="1.6" />
          <path d="M-49 94q49 25 98 0" fill="none" stroke="#d5a268" stroke-width="1" />
          <g :transform="pose.walking ? 'translate(10 1) scale(.92 1)' : undefined">
            <path d="M-19 10h38l5 81-24 13-24-13Z" fill="#304e4d" stroke="#e5b779" stroke-width="1.7" />
            <path d="M0 29c0 13-15 11-13 22 1 7 9 10 13 3 4 7 12 4 13-3C15 40 0 42 0 29Zm0 30c0 11-9 12-9 20l9 8 9-8C9 71 0 70 0 59Z" fill="none" stroke="#d1ab73" stroke-width="1.7" />
          </g>
          <path d="M-43-33q7-14 31-16h24q24 2 31 16l-7 51q-36 9-72 0Z" fill="url(#robe-red)" stroke="#472b2e" stroke-width="2" />
          <path :transform="pose.walking ? 'translate(9 0) scale(.76 1)' : undefined" d="M-28-41-2-6l-7 11-30-38m67-8L2-6l7 11 30-38" fill="#344b49" stroke="#e5b779" stroke-width="1.7" />
          <path d="M-36 14q36 7 72 0v8q-36 8-72 0Z" fill="#51343a" stroke="#d9ab70" stroke-width="1.5" />
          <circle :cx="pose.walking ? 10 : 0" cy="20" r="5" fill="#efc47e" stroke="#7d483b" />
        </g>

        <template v-else>
          <g v-for="side in layer === 'far' ? farSleeves : nearSleeves" :key="side.hand" :transform="`scale(${side.sign} 1)`">
            <g :transform="`translate(${side.sign * pose.points[side.hand].x} ${pose.points[side.hand].y + (layer === 'far' ? 6 : 0)})`">
              <path v-if="layer === 'far'" d="M-8-31q6-4 12 0L3-11l-1 7h-7l1-8Z" fill="url(#painted-face)" stroke="#543438" stroke-width="1.5" />
              <path d="M-5-8q11-3 13 6l4 5c1 5-4 9-9 7l-8-4Z" fill="url(#painted-face)" stroke="#543438" stroke-width="1.5" />
              <path d="M4 0 8 4m-6 0 5 4" stroke="#ac7158" stroke-width="1" />
            </g>
            <path
              :d="`M35-45 Q52-44 ${side.sign * pose.points[side.hand].x + (layer === 'far' ? 5 : -1)} ${pose.points[side.hand].y - 13 - (layer === 'far' ? walkingCuffRise : 0)} l-1 21 Q48 38 29-23Z`"
              fill="url(#robe-red)"
              stroke="#472b2e"
              stroke-width="2"
            />
            <path
              :d="`M37-39 Q54-28 ${side.sign * pose.points[side.hand].x - 8} ${pose.points[side.hand].y - 9 - (layer === 'far' ? walkingCuffRise : 0)} l-1 13 Q48 28 33-26Z`"
              fill="url(#brocade)"
              stroke="#daac73"
              stroke-width="1.25"
            />
            <path
              :d="`M${side.sign * pose.points[side.hand].x - 9} ${pose.points[side.hand].y - 14 - (layer === 'far' ? walkingCuffRise : 0)} ${layer === 'far' ? 'l15 1-1 21-16-2Z' : 'l9 1-1 21-10-2Z'}`"
              fill="#344b49"
              stroke="#dfb276"
              stroke-width="1.5"
            />
            <path d="M25-39q8-15 20-8l5 10-18 9Z" fill="#375453" stroke="#e5b779" stroke-width="1.6" />
            <circle cx="36" cy="-41" r="3" fill="#dba965" />
          </g>
        </template>
      </g>

      <path v-if="!pose.walking" :d="`M-10-45h20L12 ${pose.points.head.y + 64}h-24Z`" fill="#d39470" stroke="#513638" stroke-width="1.5" />
      <g :transform="pose.headTransform">
        <path d="M-25 28q-12-20-3-24 8-3 24 12M25 28Q37 8 28 4q-8-3-24 12" fill="#38323a" stroke="#cb9d57" stroke-width="2" />
        <path d="M-27 31q-9-6-11 3l-2 18m67-21q9-6 11 3l2 18" fill="none" stroke="#bb8956" stroke-width="2" />
        <circle cx="-40" cy="54" r="3" fill="#ae584d" />
        <circle cx="40" cy="54" r="3" fill="#ae584d" />
        <path d="M-29 35q-9-3-8 6 1 7 10 8m56-14q9-3 8 6-1 7-10 8" fill="#d29470" stroke="#563639" stroke-width="1.7" />
        <path d="M-30 31q2-16 30-16t30 16l-2 19C26 66 11 75 0 76c-11-1-26-10-28-26Z" fill="url(#painted-face)" stroke="#563639" stroke-width="2" />
        <ellipse cx="-18" cy="53" rx="6.8" ry="4" fill="#c97066" opacity=".47" />
        <ellipse cx="18" cy="53" rx="6.8" ry="4" fill="#c97066" opacity=".47" />
        <path :d="pose.walking ? 'M-15 37q5-4 11 0m15 0q6-4 14 0M8 44l8 9-7 3' : 'M-23 37q8-5 16 0m14 0q8-5 16 0m-21 7 2 10-5 1'" fill="none" stroke="#6c4440" stroke-width="1.6" stroke-linecap="round" />
        <path :d="pose.walking ? 'M-14 44q5-4 10 0m15 0q6-5 13 0' : 'M-22 44q8-5 15 0m14 0q7-5 15 0'" fill="none" stroke="#462f32" stroke-width="1.9" stroke-linecap="round" />
        <circle :cx="pose.walking ? -8 : -14" cy="44" :r="pose.walking ? 1.65 : 2" fill="#422e30" />
        <circle :cx="pose.walking ? 19 : 14" cy="44" r="2" fill="#422e30" />
        <path :transform="pose.walking ? 'translate(9 0) scale(.85 1)' : undefined" d="M-7 62q7 2 14 0-7 8-14 0Z" fill="#963f45" />
        <path d="M-30 32q-5-11 5-22Q-14-4 0 7q14-11 25 3 10 11 5 22-30-12-60 0Z" fill="#41333b" stroke="#d4a264" stroke-width="2" />
        <path d="M-29 25q29-15 58 0l1 7q-30-12-60 0Z" fill="#74404a" stroke="#e1ad6c" stroke-width="1.5" />
        <path d="M-13 17 0 5l13 12-13 9Z" fill="#e3b578" stroke="#60414a" stroke-width="1.2" />
        <path d="M-5 16 0 11l5 5-5 4Z" fill="#7e3a43" />
        <circle cy="1" r="5" fill="#ac504d" stroke="#edc586" stroke-width="1.5" />
        <circle cx="-22" cy="6" r="3.7" fill="#ad554f" stroke="#e2b975" stroke-width="1.4" />
        <circle cx="22" cy="6" r="3.7" fill="#ad554f" stroke="#e2b975" stroke-width="1.4" />
        <g v-if="pose.crownVisibility > 0" :opacity="pose.crownVisibility">
          <path d="M-33 13C-33-4 33-4 33 13q5 13-2 25Q0 53-31 38q-7-12-2-25Z" fill="#41333b" stroke="#d4a264" stroke-width="2" />
          <path d="M-31 30Q0 45 31 30l-1 9Q0 53-30 39Z" fill="#74404a" stroke="#d4a264" stroke-width="1.5" />
          <path d="M-15 5q-8 13-3 23M15 5q8 13 3 23" fill="none" stroke="#bb8956" stroke-width="1.5" />
          <path d="M0 8l10 13L0 34-10 21Z" fill="#e3b578" stroke="#60414a" stroke-width="1.4" />
          <path d="M0 16l4 5-4 5-4-5Z" fill="#7e3a43" />
        </g>
      </g>
    </g>
  </g>
</template>
