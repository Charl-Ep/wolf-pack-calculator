export type TmaActionErrorCode =
  | 'course-action-disabled-during-speed-change'
  | 'speed-action-disabled-during-course-change'
  | 'observation-disabled-during-course-change'
  | 'observation-disabled-during-speed-change'
  | 'course-end-requires-course-change'
  | 'speed-end-requires-speed-change'
  | 'invalid-observation-input';

export type TmaMessageKey =
  | 'error.courseActionDisabledDuringSpeedChange'
  | 'error.speedActionDisabledDuringCourseChange'
  | 'error.observationDisabledDuringCourseChange'
  | 'error.observationDisabledDuringSpeedChange'
  | 'error.courseEndRequiresCourseChange'
  | 'error.speedEndRequiresSpeedChange'
  | 'error.invalidObservationInput';

const actionErrorMessageKeys: Record<TmaActionErrorCode, TmaMessageKey> = {
  'course-action-disabled-during-speed-change': 'error.courseActionDisabledDuringSpeedChange',
  'speed-action-disabled-during-course-change': 'error.speedActionDisabledDuringCourseChange',
  'observation-disabled-during-course-change': 'error.observationDisabledDuringCourseChange',
  'observation-disabled-during-speed-change': 'error.observationDisabledDuringSpeedChange',
  'course-end-requires-course-change': 'error.courseEndRequiresCourseChange',
  'speed-end-requires-speed-change': 'error.speedEndRequiresSpeedChange',
  'invalid-observation-input': 'error.invalidObservationInput',
};

export class TmaActionError extends Error {
  readonly code: TmaActionErrorCode;

  constructor(code: TmaActionErrorCode) {
    super(code);
    this.name = 'TmaActionError';
    this.code = code;
  }
}

export function messageKeyForTmaActionError(error: TmaActionError): TmaMessageKey {
  return actionErrorMessageKeys[error.code];
}
