export function parseTimestampSeconds(timestamp: string | number): number {
  if (typeof timestamp === 'number') {
    return timestamp / 1000;
  }

  const parts = timestamp.trim().split(':').map((part) => Number(part));

  if (parts.length === 3) {
    const [hours, minutes, seconds] = parts;
    return hours * 3600 + minutes * 60 + seconds;
  }

  if (parts.length === 2) {
    const [minutes, seconds] = parts;
    return minutes * 60 + seconds;
  }

  if (parts.length === 1) {
    return parts[0];
  }

  throw new Error(`Invalid timestamp: ${timestamp}`);
}

export function relativeSeconds(timestamp: number, originTimestamp: number): number {
  return timestamp / 1000 - originTimestamp / 1000;
}

export function relativeSecondsFromNow(nowMs: number, originTimestamp: number): number {
  return nowMs / 1000 - originTimestamp / 1000;
}

export function secondsToHours(seconds: number): number {
  return seconds / 3600;
}

export function formatRelativeTime(seconds: number): string {
  const sign = seconds < 0 ? '-' : '';
  const absoluteSeconds = Math.round(Math.abs(seconds));
  const hours = Math.floor(absoluteSeconds / 3600);
  const minutes = Math.floor((absoluteSeconds % 3600) / 60);
  const remainingSeconds = absoluteSeconds % 60;
  return `${sign}${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
}
