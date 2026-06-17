import { describe, expect, it } from 'vitest';
import { translate } from '../app/i18n';
import { messageKeyForTmaActionError, TmaActionError } from '../app/tmaErrors';
import { initialTmaState, reduceTmaState } from '../app/tmaReducer';
import { toast } from '../app/toast';
import { ModelEventKind } from '../domain/types';
import {
  displayOdometer,
  displaySpeed,
  odometerFromDisplay,
  parseCommittedNumber,
  resolveUnitInputCommit,
  speedFromDisplay,
} from '../components/unitInputs';

describe('tma reducer', () => {
  it('updates draft-only state without creating model events', () => {
    const state = initialTmaState(100000);
    const next = reduceTmaState(state, { kind: 'set-observation-input', bearingMode: 'relative', index: 0, value: '33.5' });

    expect(next.events).toHaveLength(1);
    expect(next.observationInputs.relative[0]).toBe('33.5');
  });

  it('appends relative observation events and clears the relative draft', () => {
    const initial = initialTmaState(100000);
    const withInput = reduceTmaState(initial, { kind: 'set-observation-input', bearingMode: 'relative', index: 0, value: '12' });
    const next = reduceTmaState(withInput, { kind: 'submit-observation', timestamp: 120000, targetId: '1', bearingMode: 'relative', index: 0 });

    const event = next.events.at(-1);
    expect(event?.kind).toBe(ModelEventKind.Observation);
    expect(event?.kind === ModelEventKind.Observation ? event.bearingMode : undefined).toBe('relative');
    expect(next.observationInputs.relative[0]).toBe('');
  });

  it('appends absolute observation events and clears only the absolute draft', () => {
    const initial = initialTmaState(100000);
    const withRelative = reduceTmaState(initial, { kind: 'set-observation-input', bearingMode: 'relative', index: 0, value: '12' });
    const withAbsolute = reduceTmaState(withRelative, { kind: 'set-observation-input', bearingMode: 'absolute', index: 0, value: '45' });
    const next = reduceTmaState(withAbsolute, { kind: 'submit-observation', timestamp: 120000, targetId: '1', bearingMode: 'absolute', index: 0 });

    const event = next.events.at(-1);
    expect(event?.kind).toBe(ModelEventKind.Observation);
    expect(event?.kind === ModelEventKind.Observation ? event.bearingMode : undefined).toBe('absolute');
    expect(next.observationInputs.relative[0]).toBe('12');
    expect(next.observationInputs.absolute[0]).toBe('');
  });

  it('throws recoverable action error without mutating state for invalid observations', () => {
    const withInput = reduceTmaState(initialTmaState(100000), { kind: 'set-observation-input', bearingMode: 'relative', index: 0, value: '12' });
    const state = reduceTmaState(withInput, { kind: 'toggle-speed', timestamp: 110000 });

    expect(() => reduceTmaState(state, { kind: 'submit-observation', timestamp: 120000, targetId: '1', bearingMode: 'relative', index: 0 }))
      .toThrow(TmaActionError);
    expect(state.events).toHaveLength(2);
    expect(state.observationInputs.relative[0]).toBe('12');
  });

  it('appends stopped course-change events without entering a transient mode', () => {
    const state = reduceTmaState(initialTmaState(100000), { kind: 'change-course', timestamp: 110000 });

    expect(state.events.map((event) => event.kind)).toEqual([
      ModelEventKind.Init,
      ModelEventKind.CourseChange,
    ]);
    expect(state.events[1].kind === ModelEventKind.CourseChange ? state.events[1].headingDeg : undefined).toBe(0);
  });

  it('throws recoverable action error for course changes while moving', () => {
    const state = reduceTmaState(initialTmaState(100000), { kind: 'set-initial-speed', value: 8 });
    const resetMoving = reduceTmaState(state, { kind: 'reset', timestamp: 110000 });

    expect(() => reduceTmaState(resetMoving, { kind: 'change-course', timestamp: 120000 }))
      .toThrow(TmaActionError);
    expect(resetMoving.events).toHaveLength(1);
  });
});

describe('i18n and toast', () => {
  it('localizes recoverable action errors in Chinese and English', () => {
    const error = new TmaActionError('course-change-requires-zero-speed');
    const key = messageKeyForTmaActionError(error);

    expect(translate('zh-CN', key)).toContain('航速');
    expect(translate('en-US', key)).toContain('0 kn');
  });

  it('notifies toast subscribers and supports dismissal', () => {
    toast.clear();
    const snapshots: number[] = [];
    const unsubscribe = toast.subscribe((messages) => snapshots.push(messages.length));
    const id = toast.error('boom');
    toast.dismiss(id);
    unsubscribe();

    expect(snapshots).toEqual([0, 1, 0]);
  });
});

describe('unit postfix input helpers', () => {
  it('converts and formats odometer display units', () => {
    expect(displayOdometer(1, 'm')).toBe('1852.0');
    expect(displayOdometer(1, 'nm')).toBe('1.0000');
    expect(odometerFromDisplay(1852, 'm')).toBeCloseTo(1, 8);
  });

  it('converts and formats speed display units', () => {
    expect(displaySpeed(10, 'kn')).toBe('10.0');
    expect(displaySpeed(10, 'm/s')).toBe('5.1');
    expect(speedFromDisplay(5.144444444444445, 'm/s')).toBeCloseTo(10, 8);
  });

  it('parses empty text as zero and rejects non-numeric text', () => {
    expect(parseCommittedNumber('')).toBe(0);
    expect(parseCommittedNumber('   ')).toBe(0);
    expect(parseCommittedNumber('12.5')).toBe(12.5);
    expect(parseCommittedNumber('abc')).toBeUndefined();
  });

  it('resolves invalid commits to the previous display value', () => {
    const rejected = resolveUnitInputCommit('abc', '12.0', (value) => value, (value) => value.toFixed(1));
    const accepted = resolveUnitInputCommit('', '12.0', (value) => value, (value) => value.toFixed(1));

    expect(rejected).toEqual({ kind: 'rejected', display: '12.0' });
    expect(accepted).toEqual({ kind: 'accepted', value: 0, display: '0.0' });
  });
});
