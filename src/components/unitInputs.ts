export type DistanceUnit = 'm' | 'nm';
export type SpeedUnit = 'kn' | 'm/s';
export type UnitInputCommitResult =
  | { kind: 'accepted'; value: number; display: string }
  | { kind: 'rejected'; display: string };

const METERS_PER_NAUTICAL_MILE = 1852;
const SECONDS_PER_HOUR = 3600;
const METERS_PER_SECOND_PER_KNOT = METERS_PER_NAUTICAL_MILE / SECONDS_PER_HOUR;

export function metersFromNauticalMiles(valueNm: number): number {
  return valueNm * METERS_PER_NAUTICAL_MILE;
}

export function nauticalMilesFromMeters(valueM: number): number {
  return valueM / METERS_PER_NAUTICAL_MILE;
}

export function metersPerSecondFromKnots(valueKn: number): number {
  return valueKn * METERS_PER_SECOND_PER_KNOT;
}

export function knotsFromMetersPerSecond(valueMetersPerSecond: number): number {
  return valueMetersPerSecond / METERS_PER_SECOND_PER_KNOT;
}

export function displayOdometer(valueNm: number, unit: DistanceUnit): string {
  return (unit === 'm' ? metersFromNauticalMiles(valueNm) : valueNm).toFixed(unit === 'm' ? 1 : 4);
}

export function odometerFromDisplay(value: number, unit: DistanceUnit): number {
  return unit === 'm' ? nauticalMilesFromMeters(value) : value;
}

export function displaySpeed(valueKn: number, unit: SpeedUnit): string {
  return (unit === 'm/s' ? metersPerSecondFromKnots(valueKn) : valueKn).toFixed(1);
}

export function speedFromDisplay(value: number, unit: SpeedUnit): number {
  return unit === 'm/s' ? knotsFromMetersPerSecond(value) : value;
}

export function nextDistanceUnit(unit: DistanceUnit): DistanceUnit {
  return unit === 'm' ? 'nm' : 'm';
}

export function nextSpeedUnit(unit: SpeedUnit): SpeedUnit {
  return unit === 'kn' ? 'm/s' : 'kn';
}

export function parseCommittedNumber(text: string): number | undefined {
  const trimmed = text.trim();
  if (trimmed === '') {
    return 0;
  }

  const value = Number(trimmed);
  return Number.isFinite(value) ? value : undefined;
}

export function resolveUnitInputCommit(
  text: string,
  currentDisplay: string,
  convertValue: (value: number) => number,
  formatValue: (value: number) => string,
): UnitInputCommitResult {
  const parsed = parseCommittedNumber(text);
  if (parsed === undefined) {
    return { kind: 'rejected', display: currentDisplay };
  }

  const value = convertValue(parsed);
  return { kind: 'accepted', value, display: formatValue(value) };
}
