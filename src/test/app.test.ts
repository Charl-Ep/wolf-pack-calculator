import { describe, expect, it } from 'vitest';
import { translate } from '../app/i18n';
import { messageKeyForTmaActionError, TmaActionError } from '../app/tmaErrors';
import { initialTmaState, reduceTmaState } from '../app/tmaReducer';
import { toast } from '../app/toast';
import { ModelEventKind } from '../domain/types';

describe('tma reducer', () => {
  it('updates draft-only state without creating model events', () => {
    const state = initialTmaState(100000);
    const next = reduceTmaState(state, { kind: 'set-observation-input', index: 0, value: '33.5' });

    expect(next.events).toHaveLength(1);
    expect(next.observationInputs[0]).toBe('33.5');
  });

  it('appends valid model events and clears submitted observation draft', () => {
    const initial = initialTmaState(100000);
    const withInput = reduceTmaState(initial, { kind: 'set-observation-input', index: 0, value: '12' });
    const next = reduceTmaState(withInput, { kind: 'submit-observation', timestamp: 120000, targetId: '1', index: 0 });

    expect(next.events.at(-1)?.kind).toBe(ModelEventKind.Observation);
    expect(next.observationInputs[0]).toBe('');
  });

  it('throws recoverable action error without mutating state for invalid observations', () => {
    const withInput = reduceTmaState(initialTmaState(100000), { kind: 'set-observation-input', index: 0, value: '12' });
    const state = reduceTmaState(withInput, { kind: 'toggle-course', timestamp: 110000 });

    expect(() => reduceTmaState(state, { kind: 'submit-observation', timestamp: 120000, targetId: '1', index: 0 }))
      .toThrow(TmaActionError);
    expect(state.events).toHaveLength(2);
    expect(state.observationInputs[0]).toBe('12');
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
