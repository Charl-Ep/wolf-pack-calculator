export type BearingMode = 'absolute' | 'relative';

export enum ModelEventKind {
  Init = 'init',
  SpeedChangeStart = 'speed-change-start',
  SpeedChangeEnd = 'speed-change-end',
  CourseChangeStart = 'course-change-start',
  CourseChangeEnd = 'course-change-end',
  Observation = 'observation',
}

export type Point = {
  x: number;
  y: number;
};

export type OwnShipSnapshot = {
  timeSeconds: number;
  position: Point;
  headingDeg: number;
  speedKn: number;
  velocity: Point;
};

export type InitEvent = {
  kind: ModelEventKind.Init;
  timestamp: number;
  headingDeg: number;
  speedKn: number;
};

export type SpeedChangeStartEvent = {
  kind: ModelEventKind.SpeedChangeStart;
  timestamp: number;
  odometerNm: number;
};

export type SpeedChangeEndEvent = {
  kind: ModelEventKind.SpeedChangeEnd;
  timestamp: number;
  odometerNm: number;
  speedKn: number;
};

export type CourseChangeStartEvent = {
  kind: ModelEventKind.CourseChangeStart;
  timestamp: number;
};

export type CourseChangeEndEvent = {
  kind: ModelEventKind.CourseChangeEnd;
  timestamp: number;
  headingDeg: number;
};

export type ObservationEvent = {
  kind: ModelEventKind.Observation;
  timestamp: number;
  targetId: string;
  bearingDeg: number;
  bearingMode: BearingMode;
};

export type ModelEvent =
  | InitEvent
  | SpeedChangeStartEvent
  | SpeedChangeEndEvent
  | CourseChangeStartEvent
  | CourseChangeEndEvent
  | ObservationEvent;

export type ObservationSnapshot = {
  targetId: string;
  timeSeconds: number;
  timeHours: number;
  ownShip: OwnShipSnapshot;
  absoluteBearingDeg: number;
};

export type ProcessedEvent = {
  event: ModelEvent;
  relativeSeconds: number;
  ownShip: OwnShipSnapshot;
  status: 'accepted' | 'invalid';
  message: string;
};

export type ReconstructionResult = {
  processedEvents: ProcessedEvent[];
  observations: ObservationSnapshot[];
  errors: string[];
};

export type TargetEstimate = {
  targetId: string;
  status: 'calculated';
  initialPosition: Point;
  velocity: Point;
  speedKn: number;
  headingDeg: number;
  residualRmsDeg: number;
  residualMaxDeg: number;
  conditionNumber: number;
  confidence: ConfidenceInterval;
};

export type TargetBlocked = {
  targetId: string;
  status: 'blocked';
  reason: string;
};

export type ConfidenceInterval = {
  samples: number;
  speedMeanKn: number;
  speedStdKn: number;
  speedLow95Kn: number;
  speedHigh95Kn: number;
  headingMeanDeg: number;
  headingStdDeg: number;
  headingLow95Deg: number;
  headingHigh95Deg: number;
};

export type TargetResult = TargetEstimate | TargetBlocked;
