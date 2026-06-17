export type TmaActionErrorCode =
  | 'course-action-disabled-during-speed-change'
  | 'observation-disabled-during-speed-change'
  | 'course-change-requires-zero-speed'
  | 'speed-end-requires-speed-change'
  | 'invalid-observation-input';

export type TmaMessageKey =
  | 'error.courseActionDisabledDuringSpeedChange'
  | 'error.observationDisabledDuringSpeedChange'
  | 'error.courseChangeRequiresZeroSpeed'
  | 'error.speedEndRequiresSpeedChange'
  | 'error.invalidObservationInput';

const actionErrorMessageKeys: Record<TmaActionErrorCode, TmaMessageKey> = {
  'course-action-disabled-during-speed-change': 'error.courseActionDisabledDuringSpeedChange',
  'observation-disabled-during-speed-change': 'error.observationDisabledDuringSpeedChange',
  'course-change-requires-zero-speed': 'error.courseChangeRequiresZeroSpeed',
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
