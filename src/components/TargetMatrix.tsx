import type { KeyboardEvent } from 'react';
import { angleOnBow, projectTargetAt } from '../domain/projection';
import type { OwnShipSnapshot, TargetResult } from '../domain/types';
import { formatNumber, isCalculated, TARGET_IDS } from './consoleSupport';

type TargetMatrixProps = {
  model: {
    labels: {
      target: string;
      observation: string;
      relativeBearing: string;
      absoluteBearing: string;
      speed: string;
      heading: string;
      aob: string;
      map: string;
      show: string;
    };
    targetLabels: string[];
    observationInputs: {
      relative: string[];
      absolute: string[];
    };
    visibleTargets: boolean[];
    targetMap: Map<string, TargetResult>;
    currentOwnShip: OwnShipSnapshot | undefined;
    observationDisabled: boolean;
    setTargetLabel: (index: number, value: string) => void;
    setRelativeObservationInput: (index: number, value: string) => void;
    setAbsoluteObservationInput: (index: number, value: string) => void;
    submitRelativeObservation: (targetId: string, index: number) => void;
    submitAbsoluteObservation: (targetId: string, index: number) => void;
    setVisibleTarget: (index: number, value: boolean) => void;
  };
};

export function TargetMatrix({ model }: TargetMatrixProps) {
  return (
    <div className="target-matrix">
      <div className="row-label">{model.labels.target}</div>
      {TARGET_IDS.map((targetId, index) => (
        <input key={targetId} className="target-label-input" value={model.targetLabels[index]} onChange={(event) => model.setTargetLabel(index, event.target.value)} />
      ))}

      <div className="row-label">{model.labels.observation}</div>
      {TARGET_IDS.map((targetId, index) => (
        <div key={targetId} className="bearing-split">
          <input
            className="bearing-input"
            disabled={model.observationDisabled}
            placeholder={model.labels.relativeBearing}
            title={model.labels.relativeBearing}
            value={model.observationInputs.relative[index]}
            onChange={(event) => model.setRelativeObservationInput(index, event.target.value)}
            onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                model.submitRelativeObservation(targetId, index);
              }
            }}
          />
          <input
            className="bearing-input"
            disabled={model.observationDisabled}
            placeholder={model.labels.absoluteBearing}
            title={model.labels.absoluteBearing}
            value={model.observationInputs.absolute[index]}
            onChange={(event) => model.setAbsoluteObservationInput(index, event.target.value)}
            onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                model.submitAbsoluteObservation(targetId, index);
              }
            }}
          />
        </div>
      ))}

      <div className="row-label">{model.labels.speed}</div>
      {TARGET_IDS.map((targetId) => {
        const target = model.targetMap.get(targetId);
        return <div key={targetId} className="result-cell">{isCalculated(target) ? `${formatNumber(target.speedKn, 2)} (${formatNumber(target.confidence.speedLow95Kn, 1)}-${formatNumber(target.confidence.speedHigh95Kn, 1)})` : '--'}</div>;
      })}

      <div className="row-label">{model.labels.heading}</div>
      {TARGET_IDS.map((targetId) => {
        const target = model.targetMap.get(targetId);
        return <div key={targetId} className="result-cell">{isCalculated(target) ? `${formatNumber(target.headingDeg, 1)} (${formatNumber(target.confidence.headingLow95Deg, 0)}-${formatNumber(target.confidence.headingHigh95Deg, 0)})` : '--'}</div>;
      })}

      <div className="row-label">{model.labels.aob}</div>
      {TARGET_IDS.map((targetId) => {
        const target = model.targetMap.get(targetId);
        if (!isCalculated(target) || !model.currentOwnShip) return <div key={targetId} className="result-cell">--</div>;
        const targetPosition = projectTargetAt(target, model.currentOwnShip.timeSeconds).position;
        const aob = angleOnBow(target, model.currentOwnShip.position, targetPosition);
        return <div key={targetId} className={`result-cell aob-${aob.side}`}>{aob.side === 'left' ? 'Left' : 'Right'} {formatNumber(aob.angleDeg, 0)}</div>;
      })}

      <div className="row-label">{model.labels.map}</div>
      {TARGET_IDS.map((targetId, index) => (
        <label key={targetId} className="map-toggle"><input type="checkbox" checked={model.visibleTargets[index]} onChange={(event) => model.setVisibleTarget(index, event.target.checked)} />{model.labels.show}</label>
      ))}
    </div>
  );
}
