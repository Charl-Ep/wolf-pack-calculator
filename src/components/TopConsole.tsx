import { useState } from 'react';
import { PostfixTextInput } from './PostfixTextInput';
import type { ConsoleMode } from '../domain/projection';
import { formatNumber } from './consoleSupport';
import {
  type DistanceUnit,
  type SpeedUnit,
  displayOdometer,
  displaySpeed,
  nextDistanceUnit,
  nextSpeedUnit,
  odometerFromDisplay,
  resolveUnitInputCommit,
  speedFromDisplay,
} from './unitInputs';

type TopConsoleModel = {
  labels: {
    initialHeading: string;
    initialSpeed: string;
    reset: string;
    newHeading: string;
    course: string;
    odometer: string;
    speed: string;
    speedChange: string;
    speedChangeEnd: string;
    measurementPrecision: string;
    mode: string;
    elapsed: string;
    heading: string;
    notANumber: string;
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
  changeCourse: () => void;
  toggleSpeed: () => void;
  showError: (message: string) => void;
};

type TopConsoleProps = {
  model: TopConsoleModel;
};

export function TopConsole({ model }: TopConsoleProps) {
  const courseDisabled = model.mode === 'speed-changing';
  const [odometerUnit, setOdometerUnit] = useState<DistanceUnit>('m');
  const [initialSpeedUnit, setInitialSpeedUnit] = useState<SpeedUnit>('kn');
  const [speedUnit, setSpeedUnit] = useState<SpeedUnit>('kn');
  const odometerDisplay = displayOdometer(model.odometerNm, odometerUnit);
  const initialSpeedDisplay = displaySpeed(model.initialSpeed, initialSpeedUnit);
  const speedDisplay = displaySpeed(model.speedKn, speedUnit);

  const commitUnitNumber = (
    text: string,
    currentDisplay: string,
    setValue: (value: number) => void,
    convertValue: (value: number) => number,
    formatValue: (value: number) => string,
  ): string => {
    const result = resolveUnitInputCommit(text, currentDisplay, convertValue, formatValue);
    if (result.kind === 'rejected') {
      model.showError(model.labels.notANumber);
      return result.display;
    }
    setValue(result.value);
    return result.display;
  };

  return (
    <div className="control-row">
      <div className="control-strip">
        <label className="console-input">{model.labels.initialHeading}<input type="number" value={model.initialHeading} onChange={(event) => model.setInitialHeading(Number(event.target.value))} /></label>
        <PostfixTextInput
          label={model.labels.initialSpeed}
          value={initialSpeedDisplay}
          postfix={initialSpeedUnit}
          measureLabel="m/s"
          onCommit={(text) => commitUnitNumber(text, initialSpeedDisplay, model.setInitialSpeed, (value) => speedFromDisplay(value, initialSpeedUnit), (value) => displaySpeed(value, initialSpeedUnit))}
          onPostfixClick={() => setInitialSpeedUnit(nextSpeedUnit(initialSpeedUnit))}
        />
        <button type="button" onClick={model.reset}>{model.labels.reset}</button>
        <span className="control-separator" aria-hidden="true" />
        <label className="console-input">{model.labels.newHeading}<input type="number" value={model.courseHeading} disabled={courseDisabled} onChange={(event) => model.setCourseHeading(Number(event.target.value))} /></label>
        <button type="button" disabled={courseDisabled} onClick={model.changeCourse}>{model.labels.course}</button>
        <span className="control-separator" aria-hidden="true" />
        <PostfixTextInput
          label={model.labels.odometer}
          value={odometerDisplay}
          postfix={odometerUnit}
          measureLabel="nm"
          onCommit={(text) => commitUnitNumber(text, odometerDisplay, model.setOdometer, (value) => odometerFromDisplay(value, odometerUnit), (value) => displayOdometer(value, odometerUnit))}
          onPostfixClick={() => setOdometerUnit(nextDistanceUnit(odometerUnit))}
        />
        <PostfixTextInput
          label={model.labels.speed}
          value={speedDisplay}
          postfix={speedUnit}
          inputDisabled={model.mode === 'cruise'}
          measureLabel="m/s"
          onCommit={(text) => commitUnitNumber(text, speedDisplay, model.setSpeed, (value) => speedFromDisplay(value, speedUnit), (value) => displaySpeed(value, speedUnit))}
          onPostfixClick={() => setSpeedUnit(nextSpeedUnit(speedUnit))}
        />
        <StableToggleButton
          label={model.mode === 'speed-changing' ? model.labels.speedChangeEnd : model.labels.speedChange}
          measureLabels={[model.labels.speedChange, model.labels.speedChangeEnd]}
          onClick={model.toggleSpeed}
        />
        <span className="control-separator" aria-hidden="true" />
        <label className="console-input">{model.labels.measurementPrecision}<input type="number" step="0.01" min="0.001" value={model.measurementPrecisionDeg} onChange={(event) => model.setMeasurementPrecision(Number(event.target.value))} /></label>
      </div>
      <div className="status-module">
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

function StableToggleButton({ label, measureLabels, onClick }: { label: string; measureLabels: [string, string]; onClick: () => void }) {
  return (
    <button type="button" className="stable-toggle-button" onClick={onClick}>
      {measureLabels.map((measureLabel) => <span key={measureLabel} className="stable-toggle-measure" aria-hidden="true">{measureLabel}</span>)}
      <span className="stable-toggle-label">{label}</span>
    </button>
  );
}
