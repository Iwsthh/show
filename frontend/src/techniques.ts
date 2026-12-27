import { initialAnchors, strings, type Anchors } from './stage'

interface Keyframe {
  elapsedMs: number
  displacements: Anchors
  offsetX: number
}

function frame(elapsedMs: number, displacements: Partial<Anchors> = {}, offsetX = 0): Keyframe {
  return { elapsedMs, displacements: { ...initialAnchors(), ...displacements }, offsetX }
}

export const standingFeet = { leftFoot: 0, rightFoot: 0 }
export const levelShoulders = { leftShoulder: 0, rightShoulder: 0 }
export const upright = { ...levelShoulders, head: 0 }
export const restingHands = { leftHand: 0, rightHand: 0 }
export const clasp = { leftHand: -0.9, rightHand: -0.9 }
const bow = { ...clasp, head: 0.7, leftShoulder: 0.4, rightShoulder: 0.4 }
const standPose = { ...standingFeet, ...levelShoulders }
const leftStride = { ...initialAnchors(), leftFoot: -0.7, rightHand: -0.7, head: 0.6, leftShoulder: 0.4, rightShoulder: 0.7 }
const rightStride = { ...initialAnchors(), rightFoot: -0.7, leftHand: -0.7, head: 0.6, leftShoulder: 0.7, rightShoulder: 0.4 }
const landing = { ...initialAnchors(), head: 0.2, leftShoulder: 0.2, rightShoulder: 0.2 }
const stepDistance = 56

const commonCriteria = {
  tolerances: { resting: 0.13, motion: 0.19, shoulderBalance: 0.13 },
  poseErrorScale: 0.65,
  totalWeights: { synchronization: 0.3, timing: 0.4, poseAccuracy: 0.3 },
  synchronizationSamples: 1,
} as const

export const techniques = [
  {
    id: 'stand',
    name: '静立稳偶',
    description: '让木偶双脚平稳着地，肩线保持平衡。',
    steps: [
      {
        name: '调整站姿',
        targets: standPose,
        linkSuggestion: '左脚线＋右脚线，一起调至着地；左肩线＋右肩线，一起调至同一高度。',
      },
      {
        name: '保持平稳',
        targets: standPose,
        linkSuggestion: '左脚线＋右脚线，一起保持着地；左肩线＋右肩线，一起保持同一高度。',
      },
    ],
    criteria: { ...commonCriteria, holdMs: 2000, balanceErrorScale: 0.55 },
    demoKeyframes: [
      frame(0, { leftFoot: -0.36, rightFoot: -0.36 }),
      frame(1100),
      frame(3100),
    ],
  },
  {
    id: 'salute',
    name: '拱手施礼',
    description: '先合拢双手，再微微躬身，最后复位。',
    steps: [
      {
        name: '拱手',
        targets: { ...clasp, ...upright, ...standingFeet },
        linkSuggestion: '左手线＋右手线，一起上提至胸前；双脚线保持着地。',
      },
      {
        name: '躬身',
        targets: { ...bow, ...standingFeet },
        linkSuggestion: '左肩线＋右肩线，一起下放；头线单独下放至躬身标记。双手线保持拱手。',
      },
      {
        name: '起身与复位',
        targets: initialAnchors(),
        linkSuggestion: '头线＋左肩线＋右肩线，一起上提回中位；左手线＋右手线，一起下放回体侧。',
      },
    ],
    criteria: { ...commonCriteria, synchronizationMs: 1400, synchronizationGraceMs: 350 },
    demoKeyframes: [
      frame(0),
      frame(1050, clasp),
      frame(1800, bow),
      frame(2350, bow),
      frame(3000, clasp),
      frame(3800),
    ],
  },
  {
    id: 'walk',
    name: '行走',
    description: '配合手脚线与头肩线向右迈出两步，再站稳收势。',
    steps: [
      {
        name: '左脚迈出', targets: leftStride,
        linkSuggestion: '左脚线＋右手线，一起上提。',
        instruction: '上提左脚线和右手线。下放头线，稍下放左肩线，多下放右肩线。右脚线保持中位支撑，左手线保持中位。',
      },
      {
        name: '左脚落地', targets: landing,
        linkSuggestion: '左脚线＋右手线，一起下放至中位。',
        instruction: '下放左脚线和右手线至中位。上提头线、左肩线和右肩线至各自的落脚标记，让双肩回平。右脚线和左手线保持中位。',
      },
      {
        name: '右脚迈出', targets: rightStride,
        linkSuggestion: '右脚线＋左手线，一起上提。',
        instruction: '上提右脚线和左手线。下放头线，多下放左肩线，稍下放右肩线。左脚线保持中位支撑，右手线保持中位。',
      },
      {
        name: '右脚落地', targets: landing,
        linkSuggestion: '右脚线＋左手线，一起下放至中位。',
        instruction: '下放右脚线和左手线至中位。上提头线、左肩线和右肩线至各自的落脚标记，让双肩回平。左脚线和右手线保持中位。',
      },
      {
        name: '站稳收势', targets: initialAnchors(),
        linkSuggestion: '头线＋左肩线＋右肩线，一起上提至中位。',
        instruction: '上提头线、左肩线和右肩线至中位，双手线、双脚线保持中位，站稳约半秒。',
      },
    ],
    criteria: {
      ...commonCriteria,
      synchronizationSamples: 2,
      synchronizationMs: 2000,
      synchronizationGraceMs: 400,
      headAndShoulderTolerance: 0.09,
      stepDistance,
      standMs: 550,
    },
    demoKeyframes: [
      frame(0),
      frame(850, leftStride),
      frame(1100, leftStride),
      frame(1650, landing),
      frame(1800, landing, stepDistance),
      frame(2650, rightStride, stepDistance),
      frame(2900, rightStride, stepDistance),
      frame(3450, landing, stepDistance),
      frame(3600, landing, stepDistance * 2),
      frame(4100, {}, stepDistance * 2),
      frame(4650, {}, stepDistance * 2),
    ],
  },
] as const

export type Technique = (typeof techniques)[number]
export type TechniqueId = Technique['id']
export type TechniqueCriteria = Technique['criteria']

export function sampleDemo(keyframes: readonly Keyframe[], elapsedMs: number): Keyframe {
  const nextIndex = keyframes.findIndex((keyframe) => keyframe.elapsedMs > elapsedMs)

  if (nextIndex < 0) {
    return keyframes[keyframes.length - 1]
  }

  const next = keyframes[nextIndex]
  const previous = keyframes[Math.max(0, nextIndex - 1)]
  if (previous === next) {
    return next
  }

  const progress = (elapsedMs - previous.elapsedMs) / (next.elapsedMs - previous.elapsedMs)
  const eased = progress * progress * (3 - 2 * progress)
  const result = initialAnchors()

  for (const { id } of strings) {
    result[id] = previous.displacements[id] + (next.displacements[id] - previous.displacements[id]) * eased
  }

  return {
    elapsedMs,
    displacements: result,
    offsetX: previous.offsetX + (next.offsetX - previous.offsetX) * eased,
  }
}
