import { absoluteFromRelativeBearing, addPoint, circularTurnDisplacement, headingVector, normalizeAngleDeg, scalePoint, velocityVector } from './geometry';
import { relativeSeconds, secondsToHours } from './time';
import { ModelEventKind, type ModelEvent, ObservationSnapshot, OwnShipSnapshot, Point, ProcessedEvent, ReconstructionResult } from './types';

type ManeuverPhase =
  | { kind: 'cruise' }
  | { kind: 'speed-changing'; startOdometerNm: number; startPosition: Point; startHeadingDeg: number; startTimeSeconds: number }
  | { kind: 'course-changing'; startPosition: Point; startHeadingDeg: number; startSpeedKn: number; startTimeSeconds: number };

function makeSnapshot(timeSeconds: number, position: Point, headingDeg: number, speedKn: number): OwnShipSnapshot {
  return {
    timeSeconds,
    position,
    headingDeg: normalizeAngleDeg(headingDeg),
    speedKn,
    velocity: velocityVector(headingDeg, speedKn),
  };
}

function advanceCruise(position: Point, headingDeg: number, speedKn: number, elapsedSeconds: number): Point {
  return addPoint(position, scalePoint(headingVector(headingDeg), speedKn * secondsToHours(elapsedSeconds)));
}

function maneuverKinds(): Set<ModelEvent['kind']> {
  return new Set([ModelEventKind.SpeedChangeStart, ModelEventKind.SpeedChangeEnd, ModelEventKind.CourseChangeStart, ModelEventKind.CourseChangeEnd]);
}

export function reconstructOwnShip(events: ModelEvent[]): ReconstructionResult {
  const processedEvents: ProcessedEvent[] = [];
  const observations: ObservationSnapshot[] = [];
  const errors: string[] = [];

  if (events.length === 0) {
    return { processedEvents, observations, errors: ['Initialization event is required.'] };
  }

  const [firstEvent] = events;
  if (firstEvent.kind !== ModelEventKind.Init) {
    return { processedEvents, observations, errors: ['First event must be initialization.'] };
  }

  const originTimestamp = firstEvent.timestamp;
  let currentPosition: Point = { x: 0, y: 0 };
  let currentHeadingDeg = normalizeAngleDeg(firstEvent.headingDeg);
  let currentSpeedKn = firstEvent.speedKn;
  let lastTimeSeconds = 0;
  let phase: ManeuverPhase = { kind: 'cruise' };

  for (let index = 0; index < events.length; index += 1) {
    const event = events[index];
    const eventSeconds = relativeSeconds(event.timestamp, originTimestamp);
    let eventPosition = currentPosition;
    let status: ProcessedEvent['status'] = 'accepted';
    let message = 'Accepted';

    if (eventSeconds < lastTimeSeconds) {
      status = 'invalid';
      message = 'Events must be entered in chronological order.';
    }

    if (status === 'accepted' && phase.kind === 'cruise') {
      eventPosition = advanceCruise(currentPosition, currentHeadingDeg, currentSpeedKn, eventSeconds - lastTimeSeconds);
    }

    if (status === 'accepted') {
      switch (event.kind) {
        case ModelEventKind.Init:
          if (index !== 0) {
            status = 'invalid';
            message = 'Initialization is only valid as the first event.';
          } else {
            currentPosition = { x: 0, y: 0 };
          }
          break;
        case ModelEventKind.SpeedChangeStart:
          if (phase.kind !== 'cruise') {
            status = 'invalid';
            message = 'Speed-change start is only valid while cruising.';
          } else {
            currentPosition = eventPosition;
            phase = {
              kind: 'speed-changing',
              startOdometerNm: event.odometerNm,
              startPosition: eventPosition,
              startHeadingDeg: currentHeadingDeg,
              startTimeSeconds: eventSeconds,
            };
          }
          break;
        case ModelEventKind.SpeedChangeEnd:
          if (phase.kind !== 'speed-changing') {
            status = 'invalid';
            message = 'Speed-change end is only valid after speed-change start.';
          } else {
            const distanceNm = event.odometerNm - phase.startOdometerNm;
            currentPosition = addPoint(phase.startPosition, scalePoint(headingVector(phase.startHeadingDeg), distanceNm));
            currentSpeedKn = event.speedKn;
            currentHeadingDeg = phase.startHeadingDeg;
            phase = { kind: 'cruise' };
          }
          break;
        case ModelEventKind.CourseChangeStart:
          if (phase.kind !== 'cruise') {
            status = 'invalid';
            message = 'Course-change start is only valid while cruising.';
          } else {
            currentPosition = eventPosition;
            phase = {
              kind: 'course-changing',
              startPosition: eventPosition,
              startHeadingDeg: currentHeadingDeg,
              startSpeedKn: currentSpeedKn,
              startTimeSeconds: eventSeconds,
            };
          }
          break;
        case ModelEventKind.CourseChangeEnd:
          if (phase.kind !== 'course-changing') {
            status = 'invalid';
            message = 'Course-change end is only valid after course-change start.';
          } else {
            const elapsedHours = secondsToHours(eventSeconds - phase.startTimeSeconds);
            currentPosition = addPoint(
              phase.startPosition,
              circularTurnDisplacement(phase.startHeadingDeg, event.headingDeg, phase.startSpeedKn, elapsedHours),
            );
            currentHeadingDeg = normalizeAngleDeg(event.headingDeg);
            currentSpeedKn = phase.startSpeedKn;
            phase = { kind: 'cruise' };
          }
          break;
        case ModelEventKind.Observation:
          if (phase.kind !== 'cruise') {
            status = 'invalid';
            message = 'Observation is only valid while cruising.';
          } else {
            const ownShip = makeSnapshot(eventSeconds, eventPosition, currentHeadingDeg, currentSpeedKn);
            currentPosition = eventPosition;
            observations.push({
              targetId: event.targetId,
              timeSeconds: eventSeconds,
              timeHours: secondsToHours(eventSeconds),
              ownShip,
              absoluteBearingDeg: event.bearingMode === 'absolute'
                ? normalizeAngleDeg(event.bearingDeg)
                : absoluteFromRelativeBearing(currentHeadingDeg, event.bearingDeg),
            });
          }
          break;
      }
    }

    if (status === 'accepted') {
      lastTimeSeconds = eventSeconds;
    } else {
      errors.push(message);
    }

    processedEvents.push({
      event,
      relativeSeconds: eventSeconds,
      ownShip: makeSnapshot(eventSeconds, status === 'accepted' ? currentPosition : eventPosition, currentHeadingDeg, currentSpeedKn),
      status,
      message,
    });
  }

  return { processedEvents, observations, errors };
}

export function hasOwnShipManeuverDuringInterval(processedEvents: ProcessedEvent[], startSeconds: number, endSeconds: number): boolean {
  const maneuverKindsSet = maneuverKinds();
  return processedEvents.some((entry) => {
    if (entry.status !== 'accepted') {
      return false;
    }

    if (!maneuverKindsSet.has(entry.event.kind)) {
      return false;
    }

    return entry.relativeSeconds >= startSeconds && entry.relativeSeconds <= endSeconds;
  });
}