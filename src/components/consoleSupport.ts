import type { TargetEstimate, TargetResult } from '../domain/types';
export { INITIAL_HEADING, INITIAL_PRECISION, INITIAL_SPEED, TARGET_COLORS, TARGET_COUNT, TARGET_IDS } from '../app/tmaDefaults';

export function formatNumber(value: number, digits = 1): string {
  return Number.isFinite(value) ? value.toFixed(digits) : '--';
}

export function isCalculated(result: TargetResult | undefined): result is TargetEstimate {
  return result?.status === 'calculated';
}

export function targetLabel(labels: string[], targetId: string): string {
  return labels[Number(targetId) - 1] || targetId;
}
