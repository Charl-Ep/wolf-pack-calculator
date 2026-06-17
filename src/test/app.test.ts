import { describe, expect, it } from 'vitest';
import { translate } from '../app/i18n';
import { messageKeyForTmaActionError, TmaActionError } from '../app/tmaErrors';
import { initialTmaState, reduceTmaState } from '../app/tmaReducer';
import { toast } from '../app/toast';
import { ModelEventKind } from '../domain/types';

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
    const state = reduceTmaState(withInput, { kind: 'toggle-course', timestamp: 110000 });

    expect(() => reduceTmaState(state, { kind: 'submit-observation', timestamp: 120000, targetId: '1', bearingMode: 'relative', index: 0 }))
      .toThrow(TmaActionError);
    expect(state.events).toHaveLength(2);
    expect(state.observationInputs.relative[0]).toBe('12');
  });

  it('derives mode from latest state instead of stale caller data', () => {
    const started = reduceTmaState(initialTmaState(100000), { kind: 'toggle-course', timestamp: 110000 });
    const ended = reduceTmaState(started, { kind: 'toggle-course', timestamp: 120000 });

    expect(ended.events.map((event) => event.kind)).toEqual([
      ModelEventKind.Init,
      ModelEventKind.CourseChangeStart,
      ModelEventKind.CourseChangeEnd,
    ]);
  });
});

describe('i18n and toast', () => {
  it('localizes recoverable action errors in Chinese and English', () => {
    const error = new TmaActionError('observation-disabled-during-course-change');
    const key = messageKeyForTmaActionError(error);

    expect(translate('zh-CN', key)).toContain('变向中');
    expect(translate('en-US', key)).toContain('course changes');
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
