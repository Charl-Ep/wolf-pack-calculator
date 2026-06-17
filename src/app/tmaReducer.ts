import { inferMode, type ConsoleMode } from '../domain/projection';
import { reconstructOwnShip } from '../domain/reconstruct';
import { ModelEventKind, type BearingMode, type ModelEvent } from '../domain/types';
import { INITIAL_HEADING, INITIAL_PRECISION, INITIAL_SPEED, TARGET_COUNT, TARGET_IDS } from './tmaDefaults';
import { TmaActionError } from './tmaErrors';

export type ObservationInputs = {
  relative: string[];
  absolute: string[];
};

export type TmaState = {
  events: ModelEvent[];
  initialHeading: number;
  initialSpeed: number;
  courseHeading: number;
  odometerNm: number;
  speedKn: number;
  measurementPrecisionDeg: number;
  targetLabels: string[];
  observationInputs: ObservationInputs;
  visibleTargets: boolean[];
};

export type TmaAction =
  | { kind: 'set-initial-heading'; value: number }
  | { kind: 'set-initial-speed'; value: number }
  | { kind: 'set-course-heading'; value: number }
  | { kind: 'set-odometer'; value: number }
  | { kind: 'set-speed'; value: number }
  | { kind: 'set-measurement-precision'; value: number }
  | { kind: 'set-target-label'; index: number; value: string }
  | { kind: 'set-observation-input'; bearingMode: BearingMode; index: number; value: string }
  | { kind: 'set-visible-target'; index: number; value: boolean }
  | { kind: 'reset'; timestamp: number }
  | { kind: 'change-course'; timestamp: number }
  | { kind: 'toggle-speed'; timestamp: number }
  | { kind: 'submit-observation'; timestamp: number; targetId: string; bearingMode: BearingMode; index: number };

export function makeInitEvent(headingDeg: number, speedKn: number, timestamp = Date.now()): ModelEvent {
  return { kind: ModelEventKind.Init, timestamp, headingDeg, speedKn };
}

export function initialTmaState(timestamp = Date.now()): TmaState {
  return {
    events: [makeInitEvent(INITIAL_HEADING, INITIAL_SPEED, timestamp)],
    initialHeading: INITIAL_HEADING,
    initialSpeed: INITIAL_SPEED,
    courseHeading: INITIAL_HEADING,
    odometerNm: 0,
    speedKn: INITIAL_SPEED,
    measurementPrecisionDeg: INITIAL_PRECISION,
    targetLabels: TARGET_IDS,
    observationInputs: {
      relative: Array.from({ length: TARGET_COUNT }, () => ''),
      absolute: Array.from({ length: TARGET_COUNT }, () => ''),
    },
    visibleTargets: Array.from({ length: TARGET_COUNT }, () => true),
  };
}

function updateAt<T>(values: T[], index: number, value: T): T[] {
  return values.map((entry, entryIndex) => (entryIndex === index ? value : entry));
}

function appendEvent(state: TmaState, event: ModelEvent): TmaState {
  return { ...state, events: [...state.events, event] };
}

function requireObservationMode(mode: ConsoleMode): void {
  if (mode === 'speed-changing') {
    throw new TmaActionError('observation-disabled-during-speed-change');
  }
}

function currentSpeedKn(state: TmaState): number {
  const acceptedEvents = reconstructOwnShip(state.events).processedEvents.filter((event) => event.status === 'accepted');
  const latest = acceptedEvents[acceptedEvents.length - 1];
  if (!latest) {
    throw new Error('TMA state must contain an accepted initialization event.');
  }
  return latest.ownShip.speedKn;
}

export function reduceTmaState(state: TmaState, action: TmaAction): TmaState {
  const mode = inferMode(state.events);

  switch (action.kind) {
    case 'set-initial-heading':
      return { ...state, initialHeading: action.value };
    case 'set-initial-speed':
      return { ...state, initialSpeed: action.value };
    case 'set-course-heading':
      return { ...state, courseHeading: action.value };
    case 'set-odometer':
      return { ...state, odometerNm: action.value };
    case 'set-speed':
      return { ...state, speedKn: action.value };
    case 'set-measurement-precision':
      return { ...state, measurementPrecisionDeg: action.value };
    case 'set-target-label':
      return { ...state, targetLabels: updateAt(state.targetLabels, action.index, action.value) };
    case 'set-observation-input':
      return {
        ...state,
        observationInputs: {
          ...state.observationInputs,
          [action.bearingMode]: updateAt(state.observationInputs[action.bearingMode], action.index, action.value),
        },
      };
    case 'set-visible-target':
      return { ...state, visibleTargets: updateAt(state.visibleTargets, action.index, action.value) };
    case 'reset':
      return { ...state, events: [makeInitEvent(state.initialHeading, state.initialSpeed, action.timestamp)] };
    case 'change-course':
      if (mode === 'speed-changing') {
        throw new TmaActionError('course-action-disabled-during-speed-change');
      }
      if (mode === 'cruise') {
        if (currentSpeedKn(state) !== 0) {
          throw new TmaActionError('course-change-requires-zero-speed');
        }
        return appendEvent(state, { kind: ModelEventKind.CourseChange, timestamp: action.timestamp, headingDeg: state.courseHeading });
      }
      throw new TmaActionError('course-action-disabled-during-speed-change');
    case 'toggle-speed':
      if (mode === 'speed-changing') {
        return appendEvent(state, { kind: ModelEventKind.SpeedChangeEnd, timestamp: action.timestamp, odometerNm: state.odometerNm, speedKn: state.speedKn });
      }
      if (mode === 'cruise') {
        return appendEvent(state, { kind: ModelEventKind.SpeedChangeStart, timestamp: action.timestamp, odometerNm: state.odometerNm });
      }
      throw new TmaActionError('speed-end-requires-speed-change');
    case 'submit-observation': {
      requireObservationMode(mode);
      const value = Number(state.observationInputs[action.bearingMode][action.index]);
      if (!Number.isFinite(value)) {
        throw new TmaActionError('invalid-observation-input');
      }
      return {
        ...state,
        events: [...state.events, { kind: ModelEventKind.Observation, timestamp: action.timestamp, targetId: action.targetId, bearingDeg: value, bearingMode: action.bearingMode }],
        observationInputs: {
          ...state.observationInputs,
          [action.bearingMode]: updateAt(state.observationInputs[action.bearingMode], action.index, ''),
        },
      };
    }
  }
}

export function tmaReducer(state: TmaState, action: TmaAction): TmaState {
  return reduceTmaState(state, action);
}

export function inferStateMode(state: TmaState): ConsoleMode {
  return inferMode(state.events);
}
