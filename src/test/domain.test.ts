import { describe, expect, it } from 'vitest';
import { absoluteFromRelativeBearing, angularDifferenceDeg, circularTurnDisplacement, circularTurnPath, headingVector, normalizeAngleDeg } from '../domain/geometry';
import { formatRelativeTime, parseTimestampSeconds, relativeSeconds, relativeSecondsFromNow } from '../domain/time';
import { reconstructOwnShip } from '../domain/reconstruct';
import { estimateTargets } from '../domain/estimation';
import { createValidationEvents, runValidation } from './simulation';
import { angleOnBow, projectOwnShipNow, projectTargetAt } from '../domain/projection';
import { buildOwnShipTrackPoints } from '../domain/track';
import { ModelEventKind, type ModelEvent, TargetEstimate } from '../domain/types';

function timestamp(value: string): number {
  return parseTimestampSeconds(value) * 1000;
}

describe('geometry and time utilities', () => {
  it('uses north-zero clockwise heading vectors', () => {
    expect(headingVector(0).x).toBeCloseTo(0, 8);
    expect(headingVector(0).y).toBeCloseTo(1, 8);
    expect(headingVector(90).x).toBeCloseTo(1, 8);
    expect(headingVector(90).y).toBeCloseTo(0, 8);
  });

  it('wraps angles and relative bearings', () => {
    expect(normalizeAngleDeg(-10)).toBe(350);
    expect(angularDifferenceDeg(1, 359)).toBe(2);
    expect(absoluteFromRelativeBearing(30, 90)).toBe(120);
  });

  it('formats relative time and supports epoch millisecond timestamps', () => {
    expect(parseTimestampSeconds('01:02:03')).toBe(3723);
    expect(relativeSeconds(timestamp('01:02:03'), timestamp('01:00:00'))).toBe(123);
    expect(relativeSeconds(190000, 100000)).toBe(90);
    expect(relativeSecondsFromNow(190000, 100000)).toBe(90);
    expect(formatRelativeTime(123)).toBe('00:02:03');
  });

  it('computes circular turn displacement with shortest turn', () => {
    const displacement = circularTurnDisplacement(350, 10, 10, 0.1);
    expect(displacement.y).toBeGreaterThan(0);
    expect(displacement.x).toBeCloseTo(0, 1);
  });

  it('samples circular turn display paths along the same endpoint', () => {
    const endpoint = circularTurnDisplacement(0, 90, 10, 0.1);
    const path = circularTurnPath(0, 90, 10, 0.1, 8);
    expect(path.length).toBeGreaterThan(3);
    expect(path[0]).toEqual({ x: 0, y: 0 });
    expect(path.at(-1)?.x).toBeCloseTo(endpoint.x, 8);
    expect(path.at(-1)?.y).toBeCloseTo(endpoint.y, 8);
  });
});

describe('own-ship reconstruction and projection', () => {
  it('handles cruise, course-change, speed-change, and observation snapshots', () => {
    const events: ModelEvent[] = [
      { kind: ModelEventKind.Init, timestamp: timestamp('00:00:00'), headingDeg: 0, speedKn: 10 },
      { kind: ModelEventKind.Observation, timestamp: timestamp('00:06:00'), targetId: 'A', bearingDeg: 90, bearingMode: 'relative' },
      { kind: ModelEventKind.CourseChangeStart, timestamp: timestamp('00:10:00') },
      { kind: ModelEventKind.CourseChangeEnd, timestamp: timestamp('00:13:00'), headingDeg: 30 },
      { kind: ModelEventKind.SpeedChangeStart, timestamp: timestamp('00:20:00'), odometerNm: 5 },
      { kind: ModelEventKind.SpeedChangeEnd, timestamp: timestamp('00:24:00'), odometerNm: 5.5, speedKn: 8 },
      { kind: ModelEventKind.Observation, timestamp: timestamp('00:30:00'), targetId: 'A', bearingDeg: 100, bearingMode: 'absolute' },
    ];

    const result = reconstructOwnShip(events);
    expect(result.errors).toEqual([]);
    expect(result.observations).toHaveLength(2);
    expect(result.observations[0].absoluteBearingDeg).toBe(90);
    expect(result.processedEvents.at(-1)?.ownShip.speedKn).toBe(8);
  });

  it('rejects observations during speed changes', () => {
    const result = reconstructOwnShip([
      { kind: ModelEventKind.Init, timestamp: timestamp('00:00:00'), headingDeg: 0, speedKn: 10 },
      { kind: ModelEventKind.SpeedChangeStart, timestamp: timestamp('00:02:00'), odometerNm: 2 },
      { kind: ModelEventKind.Observation, timestamp: timestamp('00:03:00'), targetId: 'A', bearingDeg: 20, bearingMode: 'absolute' },
    ]);

    expect(result.errors).toContain('Observation is only valid while cruising.');
    expect(result.observations).toHaveLength(0);
  });

  it('projects own-ship cruise position from epoch millisecond timestamps', () => {
    const events: ModelEvent[] = [
      { kind: ModelEventKind.Init, timestamp: 100000, headingDeg: 90, speedKn: 10 },
      { kind: ModelEventKind.Observation, timestamp: 100000, targetId: '1', bearingDeg: 0, bearingMode: 'relative' },
    ];
    const reconstruction = reconstructOwnShip(events);
    const current = projectOwnShipNow(events, reconstruction.processedEvents, 460000);
    expect(current?.mode).toBe('cruise');
    expect(current?.snapshot.position.x).toBeCloseTo(1, 5);
    expect(current?.snapshot.position.y).toBeCloseTo(0, 5);
    expect(current?.headingState).toBe('known');
  });

  it('reports changing heading as structured projection state', () => {
    const events: ModelEvent[] = [
      { kind: ModelEventKind.Init, timestamp: 100000, headingDeg: 90, speedKn: 10 },
      { kind: ModelEventKind.CourseChangeStart, timestamp: 160000 },
    ];
    const reconstruction = reconstructOwnShip(events);
    const current = projectOwnShipNow(events, reconstruction.processedEvents, 220000);
    expect(current?.mode).toBe('course-changing');
    expect(current?.headingState).toBe('changing');
  });

  it('builds own-ship track points using circular turn sampling', () => {
    const events: ModelEvent[] = [
      { kind: ModelEventKind.Init, timestamp: timestamp('00:00:00'), headingDeg: 0, speedKn: 10 },
      { kind: ModelEventKind.CourseChangeStart, timestamp: timestamp('00:06:00') },
      { kind: ModelEventKind.CourseChangeEnd, timestamp: timestamp('00:12:00'), headingDeg: 90 },
    ];
    const reconstruction = reconstructOwnShip(events);
    const track = buildOwnShipTrackPoints(events, reconstruction.processedEvents, undefined);
    const endpoint = reconstruction.processedEvents.at(-1)?.ownShip.position;

    expect(track.length).toBeGreaterThan(3);
    expect(endpoint).toBeDefined();
    expect(track.at(-1)?.x).toBeCloseTo(endpoint?.x ?? 0, 8);
    expect(track.at(-1)?.y).toBeCloseTo(endpoint?.y ?? 0, 8);
  });

  it('extends own-ship track to current projected position', () => {
    const events: ModelEvent[] = [
      { kind: ModelEventKind.Init, timestamp: 100000, headingDeg: 90, speedKn: 10 },
      { kind: ModelEventKind.Observation, timestamp: 100000, targetId: '1', bearingDeg: 0, bearingMode: 'relative' },
    ];
    const reconstruction = reconstructOwnShip(events);
    const current = projectOwnShipNow(events, reconstruction.processedEvents, 460000);
    const track = buildOwnShipTrackPoints(events, reconstruction.processedEvents, current?.snapshot);

    expect(track.at(-1)?.x).toBeCloseTo(current?.snapshot.position.x ?? 0, 8);
    expect(track.at(-1)?.y).toBeCloseTo(current?.snapshot.position.y ?? 0, 8);
  });
});

describe('target estimation and validation', () => {
  it('blocks targets with fewer than four observations', () => {
    const events: ModelEvent[] = [
      { kind: ModelEventKind.Init, timestamp: timestamp('00:00:00'), headingDeg: 0, speedKn: 10 },
      { kind: ModelEventKind.Observation, timestamp: timestamp('00:01:00'), targetId: 'A', bearingDeg: 20, bearingMode: 'absolute' },
      { kind: ModelEventKind.Observation, timestamp: timestamp('00:02:00'), targetId: 'A', bearingDeg: 21, bearingMode: 'absolute' },
      { kind: ModelEventKind.Observation, timestamp: timestamp('00:03:00'), targetId: 'A', bearingDeg: 22, bearingMode: 'absolute' },
    ];
    const reconstruction = reconstructOwnShip(events);
    const results = estimateTargets(reconstruction.observations, reconstruction.processedEvents, 0.1);
    expect(results[0].status).toBe('blocked');
  });

  it('computes target-perspective angle on bow side', () => {
    const target: TargetEstimate = {
      targetId: '1',
      status: 'calculated',
      initialPosition: { x: 0, y: 0 },
      velocity: { x: 0, y: 10 },
      speedKn: 10,
      headingDeg: 0,
      residualRmsDeg: 0,
      residualMaxDeg: 0,
      conditionNumber: 1,
      confidence: {
        samples: 0,
        speedMeanKn: 0,
        speedStdKn: 0,
        speedLow95Kn: 0,
        speedHigh95Kn: 0,
        headingMeanDeg: 0,
        headingStdDeg: 0,
        headingLow95Deg: 0,
        headingHigh95Deg: 0,
      },
    };
    const targetPosition = projectTargetAt(target, 0).position;
    expect(angleOnBow(target, { x: 1, y: 0 }, targetPosition)).toEqual({ side: 'right', angleDeg: 90 });
    expect(angleOnBow(target, { x: -1, y: 0 }, targetPosition)).toEqual({ side: 'left', angleDeg: 90 });
  });

  it('estimates generated non-uniform validation data at multiple precisions', () => {
    for (const precision of [1, 0.1, 0.05]) {
      const validation = runValidation(precision);
      expect(Math.abs(validation.speedErrorKn)).toBeLessThan(12);
      expect(Math.abs(validation.headingErrorDeg)).toBeLessThan(120);
    }
  });

  it('produces a calculated result for validation events', () => {
    const events = createValidationEvents(0.1);
    const reconstruction = reconstructOwnShip(events);
    const results = estimateTargets(reconstruction.observations, reconstruction.processedEvents, 0.1);
    expect(results[0].status).toBe('calculated');
  });
});
