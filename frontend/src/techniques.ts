import { initialAnchors, strings, type Anchors } from './stage'

interface Keyframe {
  elapsedMs: number
  displacements: Anchors
}

interface Technique {
  id: string
  name: string
  description: string
  steps: readonly string[]
  demoKeyframes: readonly Keyframe[]
}

function frame(elapsedMs: number, displacements: Partial<Anchors> = {}): Keyframe {
  return { elapsedMs, displacements: { ...initialAnchors(), ...displacements } }
}

const clasp = { leftHand: -0.9, rightHand: -0.9 } satisfies Partial<Anchors>
const bow = { ...clasp, head: 0.7, leftShoulder: 0.4, rightShoulder: 0.4 } satisfies Partial<Anchors>

export const techniques = [
  {
    id: 'stand',
    name: '静立稳偶',
    description: '让木偶双脚平稳着地，肩线保持平衡。',
    steps: ['调整双脚', '保持平稳'],
    demoKeyframes: [
      frame(0, { leftFoot: -0.36, rightFoot: -0.36 }),
      frame(1100),
      frame(3000),
    ],
  },
  {
    id: 'salute',
    name: '拱手施礼',
    description: '先合拢双手，再微微躬身，最后复位。',
    steps: ['拱手', '躬身', '复位'],
    demoKeyframes: [
      frame(0),
      frame(1050, clasp),
      frame(1800, bow),
      frame(2350, bow),
      frame(3000, clasp),
      frame(3800),
    ],
  },
] as const satisfies readonly Technique[]

export function sampleDemo(keyframes: readonly Keyframe[], elapsedMs: number): Anchors {
  const nextIndex = keyframes.findIndex((keyframe) => keyframe.elapsedMs > elapsedMs)

  if (nextIndex < 0) {
    return keyframes[keyframes.length - 1].displacements
  }

  const next = keyframes[nextIndex]
  const previous = keyframes[Math.max(0, nextIndex - 1)]
  if (previous === next) {
    return next.displacements
  }

  const progress = (elapsedMs - previous.elapsedMs) / (next.elapsedMs - previous.elapsedMs)
  const eased = progress * progress * (3 - 2 * progress)
  const result = initialAnchors()

  for (const { id } of strings) {
    result[id] = previous.displacements[id] + (next.displacements[id] - previous.displacements[id]) * eased
  }

  return result
}
