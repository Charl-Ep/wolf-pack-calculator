import { formatRelativeTime } from '../domain/time';
import { ModelEventKind, type ModelEvent, type ProcessedEvent } from '../domain/types';
import { formatNumber, targetLabel } from './consoleSupport';

type EventListLabels = {
  init: string;
  courseChangeStart: string;
  courseChangeEnd: string;
  speedChangeStart: string;
  speedChangeEnd: string;
  relativeBearing: string;
  absoluteBearing: string;
  headingAbbr: string;
  odometerAbbr: string;
};

function describeEvent(event: ModelEvent, targetLabels: string[], labels: EventListLabels): string {
  switch (event.kind) {
    case ModelEventKind.Init:
      return `${labels.init} ${labels.headingAbbr} ${formatNumber(event.headingDeg, 1)} / ${formatNumber(event.speedKn, 1)} kn`;
    case ModelEventKind.CourseChangeStart:
      return labels.courseChangeStart;
    case ModelEventKind.CourseChangeEnd:
      return `${labels.courseChangeEnd} ${labels.headingAbbr} ${formatNumber(event.headingDeg, 1)}`;
    case ModelEventKind.SpeedChangeStart:
      return `${labels.speedChangeStart} ${labels.odometerAbbr} ${formatNumber(event.odometerNm, 2)} nm`;
    case ModelEventKind.SpeedChangeEnd:
      return `${labels.speedChangeEnd} ${labels.odometerAbbr} ${formatNumber(event.odometerNm, 2)} nm / ${formatNumber(event.speedKn, 1)} kn`;
    case ModelEventKind.Observation: {
      const bearingLabel = event.bearingMode === 'absolute' ? labels.absoluteBearing : labels.relativeBearing;
      return `${targetLabel(targetLabels, event.targetId)} ${bearingLabel} ${formatNumber(event.bearingDeg, 1)}`;
    }
  }
}

function eventDetail(event: ModelEvent, labels: string[]): string {
  if (event.kind === ModelEventKind.Observation) {
    return JSON.stringify({ ...event, label: targetLabel(labels, event.targetId) }, null, 2);
  }
  return JSON.stringify(event, null, 2);
}

type EventListProps = {
  model: {
    labels: EventListLabels;
    processedEvents: ProcessedEvent[];
    targetLabels: string[];
    ariaLabel: string;
  };
};

export function EventList({ model }: EventListProps) {
  return (
    <aside className="event-list" aria-label={model.ariaLabel}>
      {model.processedEvents.map((entry, index) => (
        <div className="event-row" tabIndex={0} key={`${entry.event.kind}-${index}`}>
          <span className="event-time">{formatRelativeTime(entry.relativeSeconds)}</span>
          <span className="event-text">{describeEvent(entry.event, model.targetLabels, model.labels)}</span>
          <pre className="event-detail">{eventDetail(entry.event, model.targetLabels)}</pre>
        </div>
      ))}
    </aside>
  );
}
