import type { ConsoleMode } from '../domain/projection';
import { formatNumber } from './consoleSupport';

type TopConsoleModel = {
  labels: {
    initialHeading: string;
    initialSpeed: string;
    reset: string;
    newHeading: string;
    course: string;
    courseEnd: string;
    odometer: string;
    speed: string;
    speedChange: string;
    speedChangeEnd: string;
    measurementPrecision: string;
    mode: string;
    elapsed: string;
    heading: string;
  };
  initialHeading: number;
  initialSpeed: number;
  courseHeading: number;
  odometerNm: number;
  speedKn: number;
  measurementPrecisionDeg: number;
  mode: ConsoleMode;
  modeDisplay: string;
  relativeTimeDisplay: string;
  headingDisplay: string;
  currentSpeedKn: number;
  setInitialHeading: (value: number) => void;
  setInitialSpeed: (value: number) => void;
  setCourseHeading: (value: number) => void;
  setOdometer: (value: number) => void;
  setSpeed: (value: number) => void;
  setMeasurementPrecision: (value: number) => void;
  reset: () => void;
  toggleCourse: () => void;
  toggleSpeed: () => void;
};

type TopConsoleProps = {
  model: TopConsoleModel;
};

export function TopConsole({ model }: TopConsoleProps) {
  const courseDisabled = model.mode === 'speed-changing';
  const speedDisabled = model.mode === 'course-changing';

  return (
    <div className="control-row">
      <div className="control-module grouped-module">
        <label>{model.labels.initialHeading}<input type="number" value={model.initialHeading} onChange={(event) => model.setInitialHeading(Number(event.target.value))} /></label>
        <label>{model.labels.initialSpeed}<input type="number" value={model.initialSpeed} onChange={(event) => model.setInitialSpeed(Number(event.target.value))} /></label>
        <button type="button" onClick={model.reset}>{model.labels.reset}</button>
      </div>
      <div className="control-module grouped-module">
        <label>{model.labels.newHeading}<input type="number" value={model.courseHeading} disabled={model.mode === 'cruise' || courseDisabled} onChange={(event) => model.setCourseHeading(Number(event.target.value))} /></label>
        <button type="button" disabled={courseDisabled} onClick={model.toggleCourse}>{model.mode === 'course-changing' ? model.labels.courseEnd : model.labels.course}</button>
      </div>
      <div className="control-module grouped-module">
        <label>{model.labels.odometer}<input type="number" value={model.odometerNm} disabled={speedDisabled} onChange={(event) => model.setOdometer(Number(event.target.value))} /></label>
        <label>{model.labels.speed}<input type="number" value={model.speedKn} disabled={model.mode === 'cruise' || speedDisabled} onChange={(event) => model.setSpeed(Number(event.target.value))} /></label>
        <button type="button" disabled={speedDisabled} onClick={model.toggleSpeed}>{model.mode === 'speed-changing' ? model.labels.speedChangeEnd : model.labels.speedChange}</button>
      </div>
      <div className="control-module status-module">
        <label>{model.labels.measurementPrecision}<input type="number" step="0.01" min="0.001" value={model.measurementPrecisionDeg} onChange={(event) => model.setMeasurementPrecision(Number(event.target.value))} /></label>
        <div className="status-grid">
          <span>{model.labels.mode}</span><strong>{model.modeDisplay}</strong>
          <span>{model.labels.elapsed}</span><strong>{model.relativeTimeDisplay}</strong>
          <span>{model.labels.heading}</span><strong>{model.headingDisplay}</strong>
          <span>{model.labels.speed}</span><strong>{formatNumber(model.currentSpeedKn, 1)} kn</strong>
        </div>
      </div>
    </div>
  );
}
