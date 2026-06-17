import { addPoint, angularDifferenceDeg, bearingFromTo, normalizeAngleDeg, scalePoint, velocityVector } from '../domain/geometry';
import { parseTimestampSeconds } from '../domain/time';
import { reconstructOwnShip } from '../domain/reconstruct';
import { estimateTargets } from '../domain/estimation';
import { ModelEventKind, type ModelEvent } from '../domain/types';

type ValidationResult = {
  precisionDeg: number;
  estimatedHeadingDeg: number;
  trueHeadingDeg: number;
  headingErrorDeg: number;
  estimatedSpeedKn: number;
  trueSpeedKn: number;
  speedErrorKn: number;
  residualRmsDeg: number;
};

function timestamp(value: string): number {
  return parseTimestampSeconds(value) * 1000;
}

function quantize(value: number, step: number): number {
  return normalizeAngleDeg(Math.round(value / step) * step);
}

export function baseValidationEvents(): ModelEvent[] {
  return [
    { kind: ModelEventKind.Init, timestamp: timestamp('00:00:00'), headingDeg: 0, speedKn: 12 },
    { kind: ModelEventKind.Observation, timestamp: timestamp('00:04:30'), targetId: 'ALPHA', bearingDeg: 0, bearingMode: 'absolute' },
    { kind: ModelEventKind.SpeedChangeStart, timestamp: timestamp('00:09:20'), odometerNm: 1.87 },
    { kind: ModelEventKind.SpeedChangeEnd, timestamp: timestamp('00:12:20'), odometerNm: 1.87, speedKn: 0 },
    { kind: ModelEventKind.CourseChange, timestamp: timestamp('00:12:30'), headingDeg: 55 },
    { kind: ModelEventKind.SpeedChangeStart, timestamp: timestamp('00:12:40'), odometerNm: 1.87 },
    { kind: ModelEventKind.SpeedChangeEnd, timestamp: timestamp('00:12:50'), odometerNm: 1.87, speedKn: 12 },
    { kind: ModelEventKind.Observation, timestamp: timestamp('00:15:10'), targetId: 'ALPHA', bearingDeg: 0, bearingMode: 'absolute' },
    { kind: ModelEventKind.Observation, timestamp: timestamp('00:22:40'), targetId: 'ALPHA', bearingDeg: 0, bearingMode: 'absolute' },
    { kind: ModelEventKind.SpeedChangeStart, timestamp: timestamp('00:27:15'), odometerNm: 4.75 },
    { kind: ModelEventKind.SpeedChangeEnd, timestamp: timestamp('00:31:00'), odometerNm: 4.75, speedKn: 0 },
    { kind: ModelEventKind.CourseChange, timestamp: timestamp('00:31:10'), headingDeg: 115 },
    { kind: ModelEventKind.SpeedChangeStart, timestamp: timestamp('00:31:20'), odometerNm: 4.75 },
    { kind: ModelEventKind.SpeedChangeEnd, timestamp: timestamp('00:31:30'), odometerNm: 4.75, speedKn: 12 },
    { kind: ModelEventKind.SpeedChangeStart, timestamp: timestamp('00:34:25'), odometerNm: 40.0 },
    { kind: ModelEventKind.SpeedChangeEnd, timestamp: timestamp('00:38:10'), odometerNm: 40.7, speedKn: 7 },
    { kind: ModelEventKind.Observation, timestamp: timestamp('00:42:30'), targetId: 'ALPHA', bearingDeg: 0, bearingMode: 'absolute' },
    { kind: ModelEventKind.Observation, timestamp: timestamp('00:51:50'), targetId: 'ALPHA', bearingDeg: 0, bearingMode: 'absolute' },
    { kind: ModelEventKind.Observation, timestamp: timestamp('01:03:20'), targetId: 'ALPHA', bearingDeg: 0, bearingMode: 'absolute' },
  ];
}

export function createValidationEvents(precisionDeg: number): ModelEvent[] {
  const events = baseValidationEvents();
  const reconstruction = reconstructOwnShip(events);
  const targetStart = { x: 8.5, y: 18.0 };
  const targetVelocity = velocityVector(128, 9.4);
  let observationIndex = 0;

  return events.map((event) => {
    if (event.kind !== ModelEventKind.Observation) {
      return event;
    }

    const ownObservation = reconstruction.observations[observationIndex];
    observationIndex += 1;
    const timeHours = event.timestamp / 1000 / 3600;
    const targetPosition = addPoint(targetStart, scalePoint(targetVelocity, timeHours));
    const bearing = bearingFromTo(ownObservation.ownShip.position, targetPosition);
    return {
      ...event,
      bearingDeg: quantize(bearing, precisionDeg),
    };
  });
}

export function runValidation(precisionDeg: number): ValidationResult {
  const trueHeadingDeg = 128;
  const trueSpeedKn = 9.4;
  const events = createValidationEvents(precisionDeg);
  const reconstruction = reconstructOwnShip(events);
  const results = estimateTargets(reconstruction.observations, reconstruction.processedEvents, precisionDeg);
  const calculated = results.find((result) => result.status === 'calculated');

  if (calculated?.status !== 'calculated') {
    return {
      precisionDeg,
      estimatedHeadingDeg: 0,
      trueHeadingDeg,
      headingErrorDeg: 0,
      estimatedSpeedKn: 0,
      trueSpeedKn,
      speedErrorKn: 0,
      residualRmsDeg: 0,
    };
  }

  return {
    precisionDeg,
    estimatedHeadingDeg: calculated.headingDeg,
    trueHeadingDeg,
    headingErrorDeg: angularDifferenceDeg(calculated.headingDeg, trueHeadingDeg),
    estimatedSpeedKn: calculated.speedKn,
    trueSpeedKn,
    speedErrorKn: calculated.speedKn - trueSpeedKn,
    residualRmsDeg: calculated.residualRmsDeg,
  };
}
