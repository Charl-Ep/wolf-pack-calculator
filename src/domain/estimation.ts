import { angularDifferenceDeg, bearingFromTo, degToRad, headingFromVelocity, normalizeAngleDeg, radToDeg } from './geometry';
import { hasOwnShipManeuverDuringInterval } from './reconstruct';
import { inverse4, normInf4Matrix, solve4, type Matrix4, type Vector4 } from './algebra';
import type { ConfidenceInterval, ObservationSnapshot, ProcessedEvent, TargetEstimate, TargetResult } from './types';

function groupObservations(observations: ObservationSnapshot[]): Map<string, ObservationSnapshot[]> {
  const groups = new Map<string, ObservationSnapshot[]>();
  for (const observation of observations) {
    const existing = groups.get(observation.targetId) ?? [];
    existing.push(observation);
    groups.set(observation.targetId, existing);
  }
  for (const value of groups.values()) {
    value.sort((a, b) => a.timeSeconds - b.timeSeconds);
  }
  return groups;
}

function zeroMatrix4(): Matrix4 {
  return [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
}

function zeroVector4(): Vector4 {
  return [0, 0, 0, 0];
}

function buildObservationRow(observation: ObservationSnapshot): { row: Vector4; rhs: number } {
  const radians = degToRad(observation.absoluteBearingDeg);
  const nx = Math.cos(radians);
  const ny = -Math.sin(radians);
  return {
    row: [nx, ny, nx * observation.timeHours, ny * observation.timeHours],
    rhs: nx * observation.ownShip.position.x + ny * observation.ownShip.position.y,
  };
}

function buildNormalEquations(observations: ObservationSnapshot[]): { normal: Matrix4; target: Vector4 } {
  const normal = zeroMatrix4();
  const target = zeroVector4();

  for (const observation of observations) {
    const { row, rhs } = buildObservationRow(observation);
    for (let r = 0; r < 4; r += 1) {
      target[r] += row[r] * rhs;
      for (let c = 0; c < 4; c += 1) {
        normal[r][c] += row[r] * row[c];
      }
    }
  }

  return { normal, target };
}

function evaluateResiduals(observations: ObservationSnapshot[], solution: Vector4): { rms: number; max: number } {
  const [p0x, p0y, vx, vy] = solution;
  const residuals = observations.map((observation) => {
    const targetPosition = {
      x: p0x + vx * observation.timeHours,
      y: p0y + vy * observation.timeHours,
    };
    const predicted = bearingFromTo(observation.ownShip.position, targetPosition);
    return angularDifferenceDeg(predicted, observation.absoluteBearingDeg);
  });

  const sumSquares = residuals.reduce((sum, value) => sum + value * value, 0);
  const rms = Math.sqrt(sumSquares / residuals.length);
  const max = residuals.reduce((acc, value) => Math.max(acc, Math.abs(value)), 0);
  return { rms, max };
}

function estimateSolution(observations: ObservationSnapshot[]): { solution: Vector4; conditionNumber: number } | null {
  const { normal, target } = buildNormalEquations(observations);
  const solution = solve4(normal, target);
  if (solution === null) {
    return null;
  }

  const inverse = inverse4(normal);
  const conditionNumber = inverse === null ? Number.POSITIVE_INFINITY : normInf4Matrix(normal) * normInf4Matrix(inverse);
  return { solution, conditionNumber };
}

function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function std(values: number[], average: number): number {
  if (values.length < 2) {
    return 0;
  }
  const variance = values.reduce((sum, value) => sum + (value - average) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

function percentile(values: number[], fraction: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.floor(fraction * (sorted.length - 1))));
  return sorted[index];
}

function circularMeanDeg(values: number[]): number {
  const sumX = values.reduce((sum, value) => sum + Math.cos(degToRad(value)), 0);
  const sumY = values.reduce((sum, value) => sum + Math.sin(degToRad(value)), 0);
  return normalizeAngleDeg(radToDeg(Math.atan2(sumY, sumX)));
}

function emptyConfidence(): ConfidenceInterval {
  return {
    samples: 0,
    speedMeanKn: 0,
    speedStdKn: 0,
    speedLow95Kn: 0,
    speedHigh95Kn: 0,
    headingMeanDeg: 0,
    headingStdDeg: 0,
    headingLow95Deg: 0,
    headingHigh95Deg: 0,
  };
}

function buildConfidence(samples: { speed: number; heading: number }[]): ConfidenceInterval {
  if (samples.length === 0) {
    return emptyConfidence();
  }

  const speeds = samples.map((sample) => sample.speed);
  const headings = samples.map((sample) => sample.heading);
  const speedMean = mean(speeds);
  const headingMean = circularMeanDeg(headings);
  const headingDeltas = headings.map((value) => angularDifferenceDeg(value, headingMean));

  return {
    samples: samples.length,
    speedMeanKn: speedMean,
    speedStdKn: std(speeds, speedMean),
    speedLow95Kn: percentile(speeds, 0.025),
    speedHigh95Kn: percentile(speeds, 0.975),
    headingMeanDeg: headingMean,
    headingStdDeg: std(headingDeltas, mean(headingDeltas)),
    headingLow95Deg: normalizeAngleDeg(headingMean + percentile(headingDeltas, 0.025)),
    headingHigh95Deg: normalizeAngleDeg(headingMean + percentile(headingDeltas, 0.975)),
  };
}

function runMonteCarlo(observations: ObservationSnapshot[], measurementPrecisionDeg: number, samples = 400): ConfidenceInterval {
  let state = 0x9e3779b9;
  const random = (): number => {
    state += 0x6d2b79f5;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };

  const results: { speed: number; heading: number }[] = [];
  const halfStep = measurementPrecisionDeg / 2;
  let attempts = 0;
  const maxAttempts = samples * 3;

  while (results.length < samples && attempts < maxAttempts) {
    attempts += 1;
    const perturbed = observations.map((observation) => ({
      ...observation,
      absoluteBearingDeg: normalizeAngleDeg(observation.absoluteBearingDeg + (random() * 2 - 1) * halfStep),
    }));
    const estimate = estimateSolution(perturbed);
    if (estimate !== null) {
      const [, , vx, vy] = estimate.solution;
      results.push({ speed: Math.hypot(vx, vy), heading: headingFromVelocity({ x: vx, y: vy }) });
    }
  }

  return buildConfidence(results);
}

function calculateTarget(targetId: string, observations: ObservationSnapshot[], measurementPrecisionDeg: number): TargetEstimate | null {
  const estimate = estimateSolution(observations);
  if (estimate === null) {
    return null;
  }

  const [p0x, p0y, vx, vy] = estimate.solution;
  const residuals = evaluateResiduals(observations, estimate.solution);
  return {
    targetId,
    status: 'calculated',
    initialPosition: { x: p0x, y: p0y },
    velocity: { x: vx, y: vy },
    speedKn: Math.hypot(vx, vy),
    headingDeg: headingFromVelocity({ x: vx, y: vy }),
    residualRmsDeg: residuals.rms,
    residualMaxDeg: residuals.max,
    conditionNumber: estimate.conditionNumber,
    confidence: measurementPrecisionDeg > 0 ? runMonteCarlo(observations, measurementPrecisionDeg) : emptyConfidence(),
  };
}

export function estimateTargets(observations: ObservationSnapshot[], processedEvents: ProcessedEvent[], measurementPrecisionDeg: number): TargetResult[] {
  const grouped = groupObservations(observations);
  const results: TargetResult[] = [];

  for (const [targetId, targetObservations] of grouped.entries()) {
    if (targetObservations.length < 4) {
      results.push({ targetId, status: 'blocked', reason: 'At least four observations are required.' });
      continue;
    }

    const startSeconds = targetObservations[0].timeSeconds;
    const endSeconds = targetObservations[targetObservations.length - 1].timeSeconds;
    if (!hasOwnShipManeuverDuringInterval(processedEvents, startSeconds, endSeconds)) {
      results.push({ targetId, status: 'blocked', reason: 'Own-ship maneuver is required during the observation interval.' });
      continue;
    }

    const estimate = calculateTarget(targetId, targetObservations, measurementPrecisionDeg);
    results.push(estimate === null
      ? { targetId, status: 'blocked', reason: 'Observation geometry is singular.' }
      : estimate);
  }

  return results;
}

export function estimateObservationsDirect(observations: ObservationSnapshot[]): TargetEstimate | null {
  const estimate = calculateTarget('direct', observations, 0);
  return estimate;
}