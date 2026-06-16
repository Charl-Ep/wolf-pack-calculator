import { addPoint, angularDifferenceDeg, bearingFromTo, headingVector, normalizeAngleDeg, scalePoint } from './geometry';
import { relativeSeconds, relativeSecondsFromNow, secondsToHours } from './time';
import { ModelEventKind, type ModelEvent, OwnShipSnapshot, Point, ProcessedEvent, TargetEstimate } from './types';

export type ConsoleMode = 'cruise' | 'course-changing' | 'speed-changing';

export type CurrentOwnShipState = {
  mode: ConsoleMode;
  snapshot: OwnShipSnapshot;
  headingState: 'known' | 'changing';
};

export type ProjectedTarget = {
  targetId: string;
  position: Point;
};

export type AngleOnBow = {
  side: 'left' | 'right';
  angleDeg: number;
};

function velocity(headingDeg: number, speedKn: number): Point {
  const unit = headingVector(headingDeg);
  return { x: unit.x * speedKn, y: unit.y * speedKn };
}

function snapshot(timeSeconds: number, position: Point, headingDeg: number, speedKn: number): OwnShipSnapshot {
  return {
    timeSeconds,
    position,
    headingDeg: normalizeAngleDeg(headingDeg),
    speedKn,
    velocity: velocity(headingDeg, speedKn),
  };
}

export function inferMode(events: ModelEvent[]): ConsoleMode {
  let mode: ConsoleMode = 'cruise';
  for (const event of events) {
    if (event.kind === ModelEventKind.SpeedChangeStart) {
      mode = 'speed-changing';
    }
    if (event.kind === ModelEventKind.SpeedChangeEnd) {
      mode = 'cruise';
    }
    if (event.kind === ModelEventKind.CourseChangeStart) {
      mode = 'course-changing';
    }
    if (event.kind === ModelEventKind.CourseChangeEnd) {
      mode = 'cruise';
    }
  }
  return mode;
}

export function projectOwnShipNow(events: ModelEvent[], processedEvents: ProcessedEvent[], nowMs: number): CurrentOwnShipState | null {
  if (events.length === 0 || processedEvents.length === 0) {
    return null;
  }

  const latest = processedEvents.filter((event) => event.status === 'accepted').at(-1);
  if (!latest) {
    return null;
  }

  const mode = inferMode(events);
  const originTimestamp = events[0].timestamp;
  const nowSeconds = Math.max(latest.relativeSeconds, relativeSecondsFromNow(nowMs, originTimestamp));

  if (mode !== 'cruise') {
    return {
      mode,
      snapshot: snapshot(nowSeconds, latest.ownShip.position, latest.ownShip.headingDeg, latest.ownShip.speedKn),
      headingState: mode === 'course-changing' ? 'changing' : 'known',
    };
  }

  const elapsedSeconds = nowSeconds - latest.relativeSeconds;
  const distanceNm = latest.ownShip.speedKn * secondsToHours(elapsedSeconds);
  const position = addPoint(latest.ownShip.position, scalePoint(headingVector(latest.ownShip.headingDeg), distanceNm));

  return {
    mode,
    snapshot: snapshot(nowSeconds, position, latest.ownShip.headingDeg, latest.ownShip.speedKn),
    headingState: 'known',
  };
}

export function projectTargetAt(target: TargetEstimate, timeSeconds: number): ProjectedTarget {
  const timeHours = secondsToHours(timeSeconds);
  return {
    targetId: target.targetId,
    position: {
      x: target.initialPosition.x + target.velocity.x * timeHours,
      y: target.initialPosition.y + target.velocity.y * timeHours,
    },
  };
}

export function angleOnBow(target: TargetEstimate, ownShipPosition: Point, targetPosition: Point): AngleOnBow {
  const bearingTargetToOwn = bearingFromTo(targetPosition, ownShipPosition);
  const relative = angularDifferenceDeg(bearingTargetToOwn, target.headingDeg);
  return {
    side: relative >= 0 ? 'right' : 'left',
    angleDeg: Math.abs(relative),
  };
}

export function eventRelativeSeconds(event: ModelEvent, origin: ModelEvent): number {
  return relativeSeconds(event.timestamp, origin.timestamp);
}
