import { type RefObject, useEffect, useRef } from 'react';
import { headingVector } from '../domain/geometry';
import { projectTargetAt } from '../domain/projection';
import { type ObservationSnapshot, type OwnShipSnapshot, type Point, type TargetResult } from '../domain/types';
import { isCalculated, TARGET_COLORS } from './consoleSupport';

type Bounds = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};

type TacticalMapProps = {
  model: {
    ariaLabel: string;
    ownShipTrackPoints: Point[];
    observations: ObservationSnapshot[];
    targets: TargetResult[];
    visibleTargets: boolean[];
    currentOwnShip: OwnShipSnapshot | undefined;
  };
};

function expandBounds(bounds: Bounds, point: Point): Bounds {
  return {
    minX: Math.min(bounds.minX, point.x),
    maxX: Math.max(bounds.maxX, point.x),
    minY: Math.min(bounds.minY, point.y),
    maxY: Math.max(bounds.maxY, point.y),
  };
}

function visibleTargetIndex(targetId: string): number {
  return Number(targetId) - 1;
}

function drawMap(
  canvas: HTMLCanvasElement,
  ownShipTrackPoints: Point[],
  observations: ObservationSnapshot[],
  targets: TargetResult[],
  visibleTargets: boolean[],
  currentOwnShip: OwnShipSnapshot | undefined,
): void {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(1, Math.floor(rect.width * dpr));
  const height = Math.max(1, Math.floor(rect.height * dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);
  ctx.fillStyle = '#071016';
  ctx.fillRect(0, 0, rect.width, rect.height);

  const calculatedTargets = targets.filter(isCalculated);
  const visibleCalculatedTargets = calculatedTargets.filter((target) => visibleTargets[visibleTargetIndex(target.targetId)]);
  const targetNowPoints = visibleCalculatedTargets.map((target) => projectTargetAt(target, currentOwnShip?.timeSeconds ?? 0).position);
  const targetPathPoints = visibleCalculatedTargets.flatMap((target) => [projectTargetAt(target, 0).position, projectTargetAt(target, currentOwnShip?.timeSeconds ?? 0).position]);

  let bounds: Bounds = { minX: -1, maxX: 1, minY: -1, maxY: 1 };
  for (const point of ownShipTrackPoints) {
    bounds = expandBounds(bounds, point);
  }
  for (const point of targetNowPoints) {
    bounds = expandBounds(bounds, point);
  }
  for (const point of targetPathPoints) {
    bounds = expandBounds(bounds, point);
  }
  if (currentOwnShip) {
    bounds = expandBounds(bounds, currentOwnShip.position);
  }

  const spanX = Math.max(1, bounds.maxX - bounds.minX);
  const spanY = Math.max(1, bounds.maxY - bounds.minY);
  const padding = 34;
  const scale = Math.min((rect.width - padding * 2) / spanX, (rect.height - padding * 2) / spanY);
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;
  const toScreen = (point: Point): Point => ({
    x: rect.width / 2 + (point.x - centerX) * scale,
    y: rect.height / 2 - (point.y - centerY) * scale,
  });

  ctx.strokeStyle = '#18303a';
  ctx.lineWidth = 1;
  const gridStep = Math.max(1, Math.pow(2, Math.floor(Math.log2(Math.max(spanX, spanY) / 8))));
  for (let x = Math.floor(bounds.minX / gridStep) * gridStep; x <= bounds.maxX; x += gridStep) {
    const a = toScreen({ x, y: bounds.minY - gridStep });
    const b = toScreen({ x, y: bounds.maxY + gridStep });
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (let y = Math.floor(bounds.minY / gridStep) * gridStep; y <= bounds.maxY; y += gridStep) {
    const a = toScreen({ x: bounds.minX - gridStep, y });
    const b = toScreen({ x: bounds.maxX + gridStep, y });
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  if (ownShipTrackPoints.length > 0) {
    ctx.strokeStyle = '#72d7e8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ownShipTrackPoints.forEach((point, index) => {
      const screen = toScreen(point);
      if (index === 0) ctx.moveTo(screen.x, screen.y);
      else ctx.lineTo(screen.x, screen.y);
    });
    ctx.stroke();
  }

  const rayLengthNm = Math.max(spanX, spanY) * 1.2;
  for (const observation of observations) {
    const index = visibleTargetIndex(observation.targetId);
    if (!visibleTargets[index]) continue;
    const start = observation.ownShip.position;
    const vector = headingVector(observation.absoluteBearingDeg);
    const end = { x: start.x + vector.x * rayLengthNm, y: start.y + vector.y * rayLengthNm };
    const a = toScreen(start);
    const b = toScreen(end);
    ctx.strokeStyle = `${TARGET_COLORS[index]}55`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  for (const target of calculatedTargets) {
    const index = visibleTargetIndex(target.targetId);
    if (!visibleTargets[index]) continue;
    const start = toScreen(projectTargetAt(target, 0).position);
    const end = toScreen(projectTargetAt(target, currentOwnShip?.timeSeconds ?? 0).position);
    ctx.strokeStyle = TARGET_COLORS[index];
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = TARGET_COLORS[index];
    ctx.beginPath();
    ctx.rect(end.x - 4, end.y - 4, 8, 8);
    ctx.fill();
  }

  if (currentOwnShip) {
    const screen = toScreen(currentOwnShip.position);
    const heading = headingVector(currentOwnShip.headingDeg);
    ctx.fillStyle = '#b8f3ff';
    ctx.beginPath();
    ctx.moveTo(screen.x + heading.x * 10, screen.y - heading.y * 10);
    ctx.lineTo(screen.x - heading.y * 6, screen.y - heading.x * 6);
    ctx.lineTo(screen.x + heading.y * 6, screen.y + heading.x * 6);
    ctx.closePath();
    ctx.fill();
  }
}

function useResizeRedraw(canvasRef: RefObject<HTMLCanvasElement | null>, redraw: () => void): void {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(redraw);
    observer.observe(canvas);
    redraw();
    return () => observer.disconnect();
  }, [canvasRef, redraw]);
}

export function TacticalMap({ model }: TacticalMapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const redraw = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      drawMap(canvas, model.ownShipTrackPoints, model.observations, model.targets, model.visibleTargets, model.currentOwnShip);
    }
  };

  useResizeRedraw(canvasRef, redraw);
  useEffect(redraw, [model]);

  return (
    <section className="map-panel">
      <canvas ref={canvasRef} aria-label={model.ariaLabel} />
    </section>
  );
}
