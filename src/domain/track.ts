import { addPoint, circularTurnPath, headingVector, scalePoint } from './geometry';
import { relativeSeconds, secondsToHours } from './time';
import { ModelEventKind, type ModelEvent, type OwnShipSnapshot, type Point, type ProcessedEvent } from './types';

type TrackPhase =
  | { kind: 'cruise' }
  | { kind: 'course-changing'; startPosition: Point; startHeadingDeg: number; startSpeedKn: number; startSeconds: number }
  | { kind: 'speed-changing' };

function appendIfDifferent(points: Point[], point: Point): Point[] {
  const lastPoint = points[points.length - 1];
  if (!lastPoint || lastPoint.x !== point.x || lastPoint.y !== point.y) {
    return [...points, point];
  }
  return points;
}

export function buildOwnShipTrackPoints(events: ModelEvent[], processedEvents: ProcessedEvent[], currentOwnShip: OwnShipSnapshot | undefined): Point[] {
  if (events.length === 0 || processedEvents.length === 0) {
    return currentOwnShip ? [currentOwnShip.position] : [];
  }

  const origin = events[0].timestamp;
  let points: Point[] = [];
  let phase: TrackPhase = { kind: 'cruise' };
  let headingDeg = 0;
  let speedKn = 0;
  let position: Point = { x: 0, y: 0 };
  let lastSeconds = 0;

  for (let index = 0; index < events.length; index += 1) {
    const event = events[index];
    const entry = processedEvents[index];
    if (!entry || entry.status !== 'accepted') {
      continue;
    }

    const eventSeconds = relativeSeconds(event.timestamp, origin);
    if (phase.kind === 'cruise') {
      const elapsedHours = secondsToHours(eventSeconds - lastSeconds);
      position = addPoint(position, scalePoint(headingVector(headingDeg), speedKn * elapsedHours));
    }

    switch (event.kind) {
      case ModelEventKind.Init:
        headingDeg = event.headingDeg;
        speedKn = event.speedKn;
        position = { x: 0, y: 0 };
        points = appendIfDifferent(points, position);
        break;
      case ModelEventKind.CourseChangeStart:
        phase = { kind: 'course-changing', startPosition: position, startHeadingDeg: headingDeg, startSpeedKn: speedKn, startSeconds: eventSeconds };
        points = appendIfDifferent(points, position);
        break;
      case ModelEventKind.CourseChangeEnd:
        if (phase.kind === 'course-changing') {
          const coursePhase = phase;
          const elapsedHours = secondsToHours(eventSeconds - coursePhase.startSeconds);
          const arcPoints = circularTurnPath(coursePhase.startHeadingDeg, event.headingDeg, coursePhase.startSpeedKn, elapsedHours).map((point) => addPoint(coursePhase.startPosition, point));
          points = [...points, ...arcPoints.slice(1)];
          position = arcPoints[arcPoints.length - 1];
          headingDeg = event.headingDeg;
          speedKn = coursePhase.startSpeedKn;
        } else {
          position = entry.ownShip.position;
          headingDeg = event.headingDeg;
        }
        phase = { kind: 'cruise' };
        break;
      case ModelEventKind.SpeedChangeStart:
        phase = { kind: 'speed-changing' };
        points = appendIfDifferent(points, position);
        break;
      case ModelEventKind.SpeedChangeEnd:
        position = entry.ownShip.position;
        speedKn = event.speedKn;
        headingDeg = entry.ownShip.headingDeg;
        points = appendIfDifferent(points, position);
        phase = { kind: 'cruise' };
        break;
      case ModelEventKind.Observation:
        position = entry.ownShip.position;
        headingDeg = entry.ownShip.headingDeg;
        speedKn = entry.ownShip.speedKn;
        points = appendIfDifferent(points, position);
        break;
    }

    lastSeconds = eventSeconds;
  }

  return currentOwnShip ? appendIfDifferent(points, currentOwnShip.position) : points;
}
