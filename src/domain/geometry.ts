import type { Point } from './types';

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function normalizeAngleDeg(deg: number): number {
  const normalized = deg % 360;
  return normalized < 0 ? normalized + 360 : normalized;
}

export function angularDifferenceDeg(a: number, b: number): number {
  const diff = normalizeAngleDeg(a - b + 180) - 180;
  return diff === -180 ? 180 : diff;
}

export function headingVector(headingDeg: number): Point {
  const radians = degToRad(headingDeg);
  return {
    x: Math.sin(radians),
    y: Math.cos(radians),
  };
}

export function velocityVector(headingDeg: number, speedKn: number): Point {
  const unit = headingVector(headingDeg);
  return {
    x: unit.x * speedKn,
    y: unit.y * speedKn,
  };
}

export function addPoint(a: Point, b: Point): Point {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function subtractPoint(a: Point, b: Point): Point {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function scalePoint(point: Point, scalar: number): Point {
  return { x: point.x * scalar, y: point.y * scalar };
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function absoluteFromRelativeBearing(ownHeadingDeg: number, relativeBearingDeg: number): number {
  return normalizeAngleDeg(ownHeadingDeg + relativeBearingDeg);
}

export function bearingFromTo(from: Point, to: Point): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return normalizeAngleDeg(radToDeg(Math.atan2(dx, dy)));
}

export function headingFromVelocity(velocity: Point): number {
  return normalizeAngleDeg(radToDeg(Math.atan2(velocity.x, velocity.y)));
}

export function shortestTurnDeg(fromDeg: number, toDeg: number): number {
  return angularDifferenceDeg(toDeg, fromDeg);
}

export function circularTurnDisplacement(headingStartDeg: number, headingEndDeg: number, speedKn: number, elapsedHours: number): Point {
  const turnRad = degToRad(shortestTurnDeg(headingStartDeg, headingEndDeg));
  const arcLengthNm = speedKn * elapsedHours;

  if (Math.abs(turnRad) < 1e-9) {
    return scalePoint(headingVector(headingStartDeg), arcLengthNm);
  }

  const startRad = degToRad(headingStartDeg);
  const endRad = startRad + turnRad;
  const scale = arcLengthNm / turnRad;

  return {
    x: scale * (Math.cos(startRad) - Math.cos(endRad)),
    y: scale * (Math.sin(endRad) - Math.sin(startRad)),
  };
}
export function circularTurnPath(headingStartDeg: number, headingEndDeg: number, speedKn: number, elapsedHours: number, samples = 24): Point[] {
  const turnDeg = shortestTurnDeg(headingStartDeg, headingEndDeg);
  const sampleCount = Math.max(2, Math.ceil(Math.abs(turnDeg) / 5), samples);
  const points: Point[] = [];

  for (let index = 0; index <= sampleCount; index += 1) {
    const fraction = index / sampleCount;
    const heading = headingStartDeg + turnDeg * fraction;
    points.push(circularTurnDisplacement(headingStartDeg, heading, speedKn, elapsedHours * fraction));
  }

  return points;
}