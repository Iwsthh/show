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

export function puppetPose(anchors: Anchors) {
  const rise = (anchors.leftShoulder + anchors.rightShoulder) * 7
  const tilt = (anchors.rightShoulder - anchors.leftShoulder) * 6
  const leftReach = Math.min(1, Math.max(0, -anchors.leftHand) / 0.9)
  const rightReach = Math.min(1, Math.max(0, -anchors.rightHand) / 0.9)
  const points = {
    leftFoot: { x: -27, y: 142 + Math.min(anchors.leftFoot * 26, 12) - rise },
    leftHand: { x: -86 + leftReach * 80, y: 34 + anchors.leftHand * 55 },
    leftShoulder: { x: -36, y: -45 },
    head: { x: 0, y: -133 + anchors.head * 14 },
    rightShoulder: { x: 36, y: -45 },
    rightHand: { x: 86 - rightReach * 80, y: 34 + anchors.rightHand * 55 },
    rightFoot: { x: 27, y: 142 + Math.min(anchors.rightFoot * 26, 12) - rise },
  }
  const angle = tilt * Math.PI / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)

  return {
    transform: `translate(400 ${309 + rise}) rotate(${tilt})`,
    points,
    attachment(id: AnchorId) {
      const { x, y } = points[id]
      return { x: 400 + x * cos - y * sin, y: 309 + rise + x * sin + y * cos }
    },
  }
}
