import { useEffect, useMemo, useRef, useState } from 'react';
import { estimateTargets } from '../domain/estimation';
import { initialTmaState, reduceTmaState, type TmaAction, type TmaState } from './tmaReducer';
import { inferMode, projectOwnShipNow } from '../domain/projection';
import { reconstructOwnShip } from '../domain/reconstruct';
import { buildOwnShipTrackPoints } from '../domain/track';
import { formatRelativeTime, relativeSecondsFromNow } from '../domain/time';
import { defaultLocale, translate, type MessageKey } from './i18n';
import { messageKeyForTmaActionError, TmaActionError } from './tmaErrors';
import { toast } from './toast';

function headingDisplay(state: ReturnType<typeof projectOwnShipNow>, t: (key: MessageKey) => string): string {
  if (!state) {
    return '--';
  }
  return state.headingState === 'changing' ? t('label.headingChanging') : state.snapshot.headingDeg.toFixed(1);
}

function modeDisplay(mode: ReturnType<typeof inferMode>, t: (key: MessageKey) => string): string {
  if (mode === 'course-changing') {
    return t('mode.courseChanging');
  }
  if (mode === 'speed-changing') {
    return t('mode.speedChanging');
  }
  return t('mode.cruise');
}

export function useTmaCalculator() {
  const [state, setState] = useState<TmaState>(() => initialTmaState());
  const stateRef = useRef(state);
  const [nowMs, setNowMs] = useState(Date.now());
  const locale = useMemo(() => defaultLocale(), []);
  const t = useMemo(() => (key: MessageKey) => translate(locale, key), [locale]);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const applyAction = (action: TmaAction) => {
    try {
      const nextState = reduceTmaState(stateRef.current, action);
      stateRef.current = nextState;
      setState(nextState);
    } catch (error) {
      if (error instanceof TmaActionError) {
        toast.error(t(messageKeyForTmaActionError(error)));
        return;
      }
      throw error;
    }
  };

  const reconstruction = useMemo(() => reconstructOwnShip(state.events), [state.events]);
  const targets = useMemo(
    () => estimateTargets(reconstruction.observations, reconstruction.processedEvents, state.measurementPrecisionDeg),
    [reconstruction, state.measurementPrecisionDeg],
  );
  const current = useMemo(() => projectOwnShipNow(state.events, reconstruction.processedEvents, nowMs), [nowMs, reconstruction.processedEvents, state.events]);
  const mode = current?.mode ?? inferMode(state.events);
  const relativeTimeDisplay = formatRelativeTime(relativeSecondsFromNow(nowMs, state.events[0].timestamp));
  const targetMap = useMemo(() => new Map(targets.map((target) => [target.targetId, target])), [targets]);
  const ownShipTrackPoints = useMemo(
    () => buildOwnShipTrackPoints(state.events, reconstruction.processedEvents, current?.snapshot),
    [current, reconstruction.processedEvents, state.events],
  );

  return {
    controls: {
      labels: {
        initialHeading: t('label.initialHeading'),
        initialSpeed: t('label.initialSpeed'),
        reset: t('label.reset'),
        newHeading: t('label.newHeading'),
        course: t('label.course'),
        courseEnd: t('label.courseEnd'),
        odometer: t('label.odometer'),
        speed: t('label.speed'),
        speedChange: t('label.speedChange'),
        speedChangeEnd: t('label.speedChangeEnd'),
        measurementPrecision: t('label.measurementPrecision'),
        mode: t('label.mode'),
        elapsed: t('label.elapsed'),
        heading: t('label.heading'),
      },
      initialHeading: state.initialHeading,
      initialSpeed: state.initialSpeed,
      courseHeading: state.courseHeading,
      odometerNm: state.odometerNm,
      speedKn: state.speedKn,
      measurementPrecisionDeg: state.measurementPrecisionDeg,
      mode,
      modeDisplay: modeDisplay(mode, t),
      relativeTimeDisplay,
      headingDisplay: headingDisplay(current, t),
      currentSpeedKn: current?.snapshot.speedKn ?? 0,
      setInitialHeading: (value: number) => applyAction({ kind: 'set-initial-heading', value }),
      setInitialSpeed: (value: number) => applyAction({ kind: 'set-initial-speed', value }),
      setCourseHeading: (value: number) => applyAction({ kind: 'set-course-heading', value }),
      setOdometer: (value: number) => applyAction({ kind: 'set-odometer', value }),
      setSpeed: (value: number) => applyAction({ kind: 'set-speed', value }),
      setMeasurementPrecision: (value: number) => applyAction({ kind: 'set-measurement-precision', value }),
      reset: () => applyAction({ kind: 'reset', timestamp: Date.now() }),
      toggleCourse: () => applyAction({ kind: 'toggle-course', timestamp: Date.now() }),
      toggleSpeed: () => applyAction({ kind: 'toggle-speed', timestamp: Date.now() }),
    },
    targets: {
      labels: {
        target: t('label.target'),
        observation: t('label.observation'),
        relativeBearing: t('label.relativeBearing'),
        absoluteBearing: t('label.absoluteBearing'),
        speed: t('label.speed'),
        heading: t('label.heading'),
        aob: t('label.aob'),
        map: t('label.map'),
        show: t('label.show'),
      },
      targetLabels: state.targetLabels,
      observationInputs: state.observationInputs,
      visibleTargets: state.visibleTargets,
      targetMap,
      currentOwnShip: current?.snapshot,
      observationDisabled: mode !== 'cruise',
      setTargetLabel: (index: number, value: string) => applyAction({ kind: 'set-target-label', index, value }),
      setRelativeObservationInput: (index: number, value: string) => applyAction({ kind: 'set-observation-input', bearingMode: 'relative', index, value }),
      setAbsoluteObservationInput: (index: number, value: string) => applyAction({ kind: 'set-observation-input', bearingMode: 'absolute', index, value }),
      submitRelativeObservation: (targetId: string, index: number) => applyAction({ kind: 'submit-observation', timestamp: Date.now(), targetId, bearingMode: 'relative', index }),
      submitAbsoluteObservation: (targetId: string, index: number) => applyAction({ kind: 'submit-observation', timestamp: Date.now(), targetId, bearingMode: 'absolute', index }),
      setVisibleTarget: (index: number, value: boolean) => applyAction({ kind: 'set-visible-target', index, value }),
    },
    events: {
      labels: {
        init: t('event.init'),
        courseChangeStart: t('event.courseChangeStart'),
        courseChangeEnd: t('event.courseChangeEnd'),
        speedChangeStart: t('event.speedChangeStart'),
        speedChangeEnd: t('event.speedChangeEnd'),
        relativeBearing: t('event.relativeBearing'),
        absoluteBearing: t('event.absoluteBearing'),
        headingAbbr: t('event.headingAbbr'),
        odometerAbbr: t('event.odometerAbbr'),
      },
      processedEvents: reconstruction.processedEvents,
      targetLabels: state.targetLabels,
      ariaLabel: t('label.eventList'),
    },
    map: {
      ariaLabel: t('label.map'),
      ownShipTrackPoints,
      observations: reconstruction.observations,
      targets,
      visibleTargets: state.visibleTargets,
      currentOwnShip: current?.snapshot,
    },
  };
}
