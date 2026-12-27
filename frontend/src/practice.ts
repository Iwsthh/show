import { strings, type Anchors } from './stage'
import type { Technique, TechniqueCriteria } from './techniques'

interface ScoreSample {
  synchronization: number
  poseAccuracy: number
}

interface ScoredStep extends ScoreSample {
  synchronizationAdvice?: string
  poseAdvice?: string
}

export interface PracticeHint {
  stepId: number
  targetAnchors: Partial<Anchors>
  message: string
}

export interface ScoreResult extends ScoreSample {
  total: number
  timing: number
  feedback: string[]
}

function newPhase() {
  return {
    leftHandAt: null as number | null,
    rightHandAt: null as number | null,
    liftAt: null as number | null,
    attemptedLift: false,
    strideDelay: null as number | null,
    stableAt: null as number | null,
    blocked: false,
    upright: false,
  }
}

export function createPractice(technique: Technique) {
  return {
    technique,
    techniqueId: technique.id,
    anchors: { ...technique.demoKeyframes[0].displacements },
    currentStep: 0,
    metrics: {
      steps: [] as ScoredStep[],
      holdStartedAt: null as number | null,
      longestHold: 0,
      completedSteps: 0,
      phase: newPhase(),
    },
  }
}

export type PracticeSession = ReturnType<typeof createPractice>

function within(value: number, target: number, tolerance: number) {
  return Math.abs(value - target) <= tolerance
}

function matches(anchors: Anchors, targets: Partial<Anchors>, criteria: TechniqueCriteria) {
  return strings.every(({ id }) => {
    const target = targets[id]
    return target === undefined || within(anchors[id], target, target === 0 ? criteria.tolerances.resting : criteria.tolerances.motion)
  })
}

function closeness(error: number, scale: number) {
  return Math.round(100 * Math.max(0, 1 - error / scale))
}

function posture(anchors: Anchors, targets: Partial<Anchors>, action: string, criteria: TechniqueCriteria) {
  let count = 0
  let error = 0
  let largestError = 0
  let poseAdvice = ''
  for (const { id, label } of strings) {
    const target = targets[id]
    if (target === undefined) continue
    count += 1
    const difference = anchors[id] - target
    const deviation = Math.abs(difference)
    error += deviation
    if (deviation > largestError) {
      largestError = deviation
      poseAdvice = `${action}时，${label}偏${difference < 0 ? '高，请稍微下放' : '低，请稍微上提'}。`
    }
  }
  const poseAccuracy = closeness(error / count, criteria.poseErrorScale)
  return { poseAccuracy, poseAdvice: poseAccuracy < 100 ? poseAdvice : undefined }
}

function supportHint(anchors: Anchors, targets: Pick<Anchors, 'leftFoot' | 'rightFoot'>, criteria: TechniqueCriteria) {
  if (!within(anchors.leftFoot, targets.leftFoot, criteria.tolerances.resting)) return '请让左脚着地，将左脚线调回目标位置。'
  if (!within(anchors.rightFoot, targets.rightFoot, criteria.tolerances.resting)) return '请让右脚着地，将右脚线调回目标位置。'
  return ''
}

function shouldersBalanced(anchors: Anchors, criteria: TechniqueCriteria) {
  return within(anchors.leftShoulder, anchors.rightShoulder, criteria.tolerances.shoulderBalance)
}

function storeStep(session: PracticeSession, sample: ScoredStep) {
  session.metrics.steps[session.currentStep] = sample
  session.currentStep += 1
  session.metrics.phase = newPhase()
}

function arrivalTime(inRange: boolean, previous: number | null, elapsed: number) {
  return inRange ? previous ?? elapsed : null
}

function trackHands(session: PracticeSession, targets: Pick<Anchors, 'leftHand' | 'rightHand'>, elapsed: number) {
  const { anchors, metrics: { phase } } = session
  const tolerance = session.technique.criteria.tolerances.motion
  phase.leftHandAt = arrivalTime(within(anchors.leftHand, targets.leftHand, tolerance), phase.leftHandAt, elapsed)
  phase.rightHandAt = arrivalTime(within(anchors.rightHand, targets.rightHand, tolerance), phase.rightHandAt, elapsed)
}

function assessStanding(session: PracticeSession, elapsed: number, technique: Extract<Technique, { id: 'stand' }>) {
  const { anchors, metrics } = session
  const { criteria } = technique
  const { holdMs } = criteria
  const targets = technique.steps[0].targets
  const shoulderDifference = anchors.leftShoulder - anchors.rightShoulder
  const problem = supportHint(anchors, targets, criteria)
  if (problem || !matches(anchors, targets, criteria) || !shouldersBalanced(anchors, criteria)) {
    metrics.holdStartedAt = null
    session.currentStep = 0
    if (problem) return problem
    if (shouldersBalanced(anchors, criteria)) return '请将两根肩线调回目标位置，让躯干保持直立。'
    return shoulderDifference < 0 ? '左肩偏高，请微调左肩线。' : '右肩偏高，请微调右肩线。'
  }

  const synchronization = closeness((Math.abs(anchors.leftFoot - anchors.rightFoot) + Math.abs(shoulderDifference)) / 2, criteria.balanceErrorScale)
  const sample = posture(anchors, targets, '保持站姿', criteria)
  const best = metrics.steps[0]
  if (!best || sample.poseAccuracy > best.poseAccuracy) {
    const footDifference = Math.abs(anchors.leftFoot - anchors.rightFoot)
    const synchronizationAdvice = synchronization === 100 ? undefined : (
      footDifference > Math.abs(shoulderDifference)
        ? '保持站姿时，左右脚线高度不一致，请将两根脚线调到着地目标。'
        : '保持站姿时，双肩不平，请微调较高一侧的肩线。'
    )
    metrics.steps[0] = { synchronization, synchronizationAdvice, ...sample }
  }

  metrics.holdStartedAt ??= elapsed
  const held = elapsed - metrics.holdStartedAt
  metrics.longestHold = Math.max(metrics.longestHold, held)
  session.currentStep = held >= holdMs ? 2 : 1
  return `姿态已对齐，请保持 ${Math.ceil(Math.max(0, holdMs - held) / 1000)} 秒。`
}

function assessSalute(session: PracticeSession, elapsed: number, technique: Extract<Technique, { id: 'salute' }>) {
  const { anchors, currentStep, metrics: { phase } } = session
  const { criteria } = technique
  const { head, leftShoulder, rightShoulder, leftFoot, rightFoot, leftHand, rightHand } = technique.steps[2].targets
  const upright = { head, leftShoulder, rightShoulder }
  const restingHands = { leftHand, rightHand }
  const clasp = { leftHand: technique.steps[0].targets.leftHand, rightHand: technique.steps[0].targets.rightHand }
  const problem = supportHint(anchors, { leftFoot, rightFoot }, criteria)
  if (problem) {
    phase.leftHandAt = null
    phase.rightHandAt = null
    phase.upright = false
    return problem
  }
  const { name, targets } = technique.steps[currentStep]

  if (currentStep === 0) {
    trackHands(session, clasp, elapsed)
    if (phase.leftHandAt === null) return '请上提左手线，让左手靠到胸前。'
    if (phase.rightHandAt === null) return '请上提右手线，让右手靠到胸前。'
    if (!matches(anchors, upright, criteria) || !shouldersBalanced(anchors, criteria)) return '请保持拱手，并将头线和双肩线调回直立。'
    const delay = Math.abs(phase.leftHandAt - phase.rightHandAt)
    const synchronization = closeness(Math.max(0, delay - criteria.synchronizationGraceMs), criteria.synchronizationMs)
    storeStep(session, {
      synchronization,
      synchronizationAdvice: synchronization < 100
        ? `拱手时，${phase.leftHandAt > phase.rightHandAt ? '左手' : '右手'}到位偏晚，请让双手更接近同时合拢。`
        : undefined,
      ...posture(anchors, targets, name, criteria),
    })
    return ''
  }

  if (currentStep === 1) {
    if (!matches(anchors, clasp, criteria)) return '躬身前请保持双手合于胸前。'
    if (!matches(anchors, targets, criteria) || !shouldersBalanced(anchors, criteria)) {
      if (anchors.head > technique.steps[1].targets.head + criteria.tolerances.motion) return '躬身幅度过大，请稍微收回头线。'
      if (!shouldersBalanced(anchors, criteria)) return '躬身时请让两侧肩线保持平衡。'
      return '继续保持拱手，将头线和双肩线下放到躬身目标。'
    }
    storeStep(session, { synchronization: 0, ...posture(anchors, targets, name, criteria) })
    return ''
  }

  if (!matches(anchors, upright, criteria) || !shouldersBalanced(anchors, criteria)) {
    phase.upright = false
    return matches(anchors, clasp, criteria) ? '请保持拱手，把头线和肩线调回直立。' : '请恢复拱手姿势，身体回正后再放下双手。'
  }
  if (!phase.upright) {
    if (!matches(anchors, clasp, criteria)) return '请先恢复拱手姿势，再放下双手完成施礼。'
    phase.upright = true
  }
  if (!matches(anchors, restingHands, criteria)) return '身体已回正，请把双手放回体侧。'
  storeStep(session, { synchronization: 0, ...posture(anchors, targets, name, criteria) })
  return ''
}

function assessWalking(session: PracticeSession, elapsed: number, technique: Extract<Technique, { id: 'walk' }>) {
  const { anchors, currentStep, metrics: { phase } } = session
  const { criteria } = technique
  const restingPose = technique.steps[technique.steps.length - 1].targets
  const { name, targets } = technique.steps[currentStep]
  const mismatch = strings.find(({ id }) => {
    const headOrShoulder = id === 'head' || id === 'leftShoulder' || id === 'rightShoulder'
    const tolerance = headOrShoulder ? criteria.headAndShoulderTolerance : targets[id] === 0 ? criteria.tolerances.resting : criteria.tolerances.motion
    return !within(anchors[id], targets[id], tolerance)
  })
  const adjustment = mismatch
    ? `请${anchors[mismatch.id] < targets[mismatch.id] ? '下放' : '上提'}${mismatch.label}，对准本步骤的目标标记。`
    : ''

  if (currentStep === technique.steps.length - 1) {
    if (mismatch || !shouldersBalanced(anchors, criteria)) {
      phase.stableAt = null
      return supportHint(anchors, restingPose, criteria) || adjustment || '请让两根肩线回到中位，保持双肩平衡。'
    }
    phase.stableAt ??= elapsed
    if (elapsed - phase.stableAt < technique.criteria.standMs) return '双脚已着地，请保持站稳。'
    storeStep(session, { synchronization: 0, ...posture(anchors, targets, name, criteria) })
    return ''
  }

  const left = currentStep < 2
  const landing = currentStep % 2 === 1
  const movingFoot = left ? 'leftFoot' : 'rightFoot'
  const supportFoot = left ? 'rightFoot' : 'leftFoot'
  const footName = left ? '左脚' : '右脚'
  const handName = left ? '右手' : '左手'
  const supportName = left ? '右脚' : '左脚'
  const liftTarget = targets[movingFoot]
  const footDown = within(anchors[movingFoot], restingPose[movingFoot], criteria.tolerances.resting)

  if (!within(anchors[supportFoot], restingPose[supportFoot], criteria.tolerances.resting)) {
    if (landing) {
      session.currentStep -= 1
      session.metrics.steps.length = session.currentStep
    }
    session.metrics.phase = newPhase()
    session.metrics.phase.blocked = !footDown
    return `请让${supportName}着地支撑，再迈${footName}。`
  }
  if (phase.blocked && !footDown) return `请先让${footName}落地，再重新完成这一步。`
  phase.blocked = false

  if (landing) {
    if (!shouldersBalanced(anchors, criteria)) {
      return anchors.leftShoulder < anchors.rightShoulder
        ? '左肩偏高，请稍微下放左肩线。'
        : '右肩偏高，请稍微下放右肩线。'
    }
    if (mismatch) return adjustment
    session.metrics.completedSteps += 1
    storeStep(session, { synchronization: 0, ...posture(anchors, targets, name, criteria) })
    return ''
  }

  if (footDown && phase.attemptedLift) {
    session.metrics.phase = newPhase()
    return `请让${footName}、${handName}、头线和双肩线都到位，再落脚。`
  }
  phase.attemptedLift ||= anchors[movingFoot] < restingPose[movingFoot] - criteria.tolerances.resting
  if (phase.strideDelay === null) {
    trackHands(session, targets, elapsed)
    phase.liftAt = arrivalTime(within(anchors[movingFoot], liftTarget, criteria.tolerances.motion), phase.liftAt, elapsed)
    const handAt = left ? phase.rightHandAt : phase.leftHandAt
    if (phase.liftAt !== null && handAt !== null) {
      phase.strideDelay = handAt - phase.liftAt
    }
  }
  if (mismatch) return adjustment

  const handDelay = phase.strideDelay ?? 0
  const synchronization = closeness(Math.max(0, Math.abs(handDelay) - criteria.synchronizationGraceMs), criteria.synchronizationMs)
  storeStep(session, {
    synchronization,
    synchronizationAdvice: synchronization < 100
      ? `${name}时，${handDelay > 0 ? `${handName}前摆偏晚` : `${footName}抬脚偏晚`}，请让手脚更接近同时到位。`
      : undefined,
    ...posture(anchors, targets, name, criteria),
  })
  return ''
}

export function evaluatePractice(session: PracticeSession, elapsedMs: number): PracticeHint {
  const { technique } = session
  const before = session.currentStep
  if (before >= technique.steps.length) return { stepId: before, targetAnchors: {}, message: '动作已完成，可以结束练习查看评分。' }

  let message: string
  switch (technique.id) {
    case 'stand': message = assessStanding(session, elapsedMs, technique); break
    case 'salute': message = assessSalute(session, elapsedMs, technique); break
    case 'walk': message = assessWalking(session, elapsedMs, technique); break
  }
  const stepId = session.currentStep
  if (stepId >= technique.steps.length) return { stepId, targetAnchors: {}, message: '动作已完成，可以结束练习查看评分。' }
  if (stepId !== before && technique.id !== 'stand') return evaluatePractice(session, elapsedMs)

  let targetAnchors: Partial<Anchors> = technique.steps[stepId].targets
  if (technique.id === 'salute' && stepId === 2 && !session.metrics.phase.upright) {
    targetAnchors = technique.steps[0].targets
  }
  return { stepId, targetAnchors, message }
}

export function scorePractice(session: PracticeSession, hint: PracticeHint): ScoreResult {
  const { technique, currentStep, metrics } = session
  const sum = (key: keyof ScoreSample) => metrics.steps.reduce((total, sample) => total + sample[key], 0)
  const standing = technique.id === 'stand'
  const synchronizationCount = technique.criteria.synchronizationSamples
  const poseCount = standing ? 1 : technique.steps.length
  const synchronization = Math.round(sum('synchronization') / synchronizationCount)
  const poseAccuracy = Math.round(sum('poseAccuracy') / poseCount)
  const timing = Math.round(100 * (standing
    ? Math.min(1, metrics.longestHold / technique.criteria.holdMs)
    : currentStep / technique.steps.length))
  const deductions: { message: string; loss: number }[] = []
  for (const step of metrics.steps) {
    if (step.synchronizationAdvice) {
      deductions.push({ message: step.synchronizationAdvice, loss: (100 - step.synchronization) / synchronizationCount })
    }
    if (step.poseAdvice) {
      deductions.push({ message: step.poseAdvice, loss: (100 - step.poseAccuracy) / poseCount })
    }
  }
  const feedback = [...new Set(deductions.sort((a, b) => b.loss - a.loss).map(({ message }) => message))].slice(0, 2)
  const unfinished = technique.steps.slice(currentStep)
  if (unfinished.length) {
    feedback.push(`尚未完成${unfinished.map(({ name }) => `「${name}」`).join('、')}。`)
    feedback.push(`当前步骤「${unfinished[0].name}」：${hint.message}`)
  }
  if (!feedback.length) feedback.push('已按顺序完成本次动作。可以再练一次，让动作更平稳。')

  const weights = technique.criteria.totalWeights
  return { total: Math.round(synchronization * weights.synchronization + timing * weights.timing + poseAccuracy * weights.poseAccuracy), synchronization, timing, poseAccuracy, feedback }
}
