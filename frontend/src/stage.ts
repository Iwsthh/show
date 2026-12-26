import type { TechniqueId } from './techniques'

export const strings = [
  { id: 'leftFoot', label: '左脚线', x: 172 },
  { id: 'leftHand', label: '左手线', x: 248 },
  { id: 'leftShoulder', label: '左肩线', x: 324 },
  { id: 'head', label: '头线', x: 400 },
  { id: 'rightShoulder', label: '右肩线', x: 476 },
  { id: 'rightHand', label: '右手线', x: 552 },
  { id: 'rightFoot', label: '右脚线', x: 628 },
] as const

export type AnchorId = (typeof strings)[number]['id']
export type Anchors = Record<AnchorId, number>

export const anchorY = 81
export const anchorTravel = 24

export function initialAnchors(): Anchors {
  return {
    leftFoot: 0,
    leftHand: 0,
    leftShoulder: 0,
    head: 0,
    rightShoulder: 0,
    rightHand: 0,
    rightFoot: 0,
  }
}

export function clampDisplacement(value: number) {
  return Math.max(-1, Math.min(1, value))
}

export function puppetPose(anchors: Anchors, techniqueId: TechniqueId | null = null, offsetX = 0) {
  const walking = techniqueId === 'walk'
  const saluting = techniqueId === 'salute'
  const centerX = 400 + offsetX
  const rise = saluting ? 0 : (anchors.leftShoulder + anchors.rightShoulder) * 7
  const tilt = (anchors.rightShoulder - anchors.leftShoulder) * 6
  const hipY = 79
  const bowAmount = (anchors.head + (anchors.leftShoulder + anchors.rightShoulder) / 2) / 1.1
  const pitch = saluting ? Math.max(0, Math.min(1.2, bowAmount)) * 42 * Math.PI / 180 : 0
  // Forward pitch brings the shoulders toward the viewer and makes the crown visible.
  const bowDepth = Math.sin(pitch)
  const upperBodyScaleX = 1 + 0.19 * bowDepth
  const upperBodyScaleY = Math.cos(pitch)
  const upperBodyShiftY = hipY * (1 - upperBodyScaleY)
  const headScaleY = 1 - 0.24 * bowDepth
  const crownVisibility = Math.min(1, bowDepth / 0.66)
  const leftReach = Math.min(1, Math.max(0, -anchors.leftHand) / 0.9)
  const rightReach = Math.min(1, Math.max(0, -anchors.rightHand) / 0.9)
  const leftStep = walking ? Math.max(0, -anchors.leftFoot) : 0
  const rightStep = walking ? Math.max(0, -anchors.rightFoot) : 0
  const footBaseY = walking ? 149 : 142
  const footTravel = walking ? 41 : 26
  const points = {
    leftFoot: {
      x: walking ? -18 + leftStep * 36 : -27,
      y: footBaseY + Math.min(anchors.leftFoot * footTravel, 12) - rise,
    },
    leftHand: walking
      ? { x: -56 - anchors.leftHand * 43, y: 49 + anchors.leftHand * 30 }
      : { x: -86 + leftReach * 80, y: 34 + anchors.leftHand * 55 },
    leftShoulder: { x: -36, y: -45 },
    head: { x: walking ? 12 + anchors.head * 16 : 0, y: -133 + anchors.head * 14 },
    rightShoulder: { x: 36, y: -45 },
    rightHand: walking
      ? { x: 51 + Math.min(0.74, -anchors.rightHand) * 23, y: 48 + anchors.rightHand * 23 }
      : { x: 86 - rightReach * 80, y: 34 + anchors.rightHand * 55 },
    rightFoot: {
      x: walking ? 24 + rightStep * 42 : 27,
      y: footBaseY + Math.min(anchors.rightFoot * footTravel, 12) - rise,
    },
  }
  const angle = tilt * Math.PI / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)

  return {
    transform: `translate(${centerX} ${309 + rise}) rotate(${saluting || walking ? 0 : tilt})`,
    upperBodyTransform: saluting ? `rotate(${tilt}) translate(0 ${upperBodyShiftY}) scale(${upperBodyScaleX} ${upperBodyScaleY})` : walking ? `rotate(${tilt})` : undefined,
    headTransform: `translate(${points.head.x} ${points.head.y}) scale(${walking ? 0.9 : 1} ${headScaleY})`,
    crownVisibility,
    walking,
    points,
    attachment(id: AnchorId) {
      const { x, y } = points[id]
      const isFoot = id === 'leftFoot' || id === 'rightFoot'
      if ((saluting || walking) && isFoot) return { x: centerX + x, y: 309 + rise + y }
      const projectedX = x * upperBodyScaleX
      const projectedY = y * upperBodyScaleY + upperBodyShiftY
      return { x: centerX + projectedX * cos - projectedY * sin, y: 309 + rise + projectedX * sin + projectedY * cos }
    },
  }
}

