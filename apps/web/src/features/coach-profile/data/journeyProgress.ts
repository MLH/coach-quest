const KEY = "coach-quest:journey-progress:v1";

type Progress = Record<string, string[]>;

function read(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Progress) : {};
  } catch {
    return {};
  }
}

/**
 * Tick-off state for one journey. Local until Core records an allocation's
 * checklist; the map only needs to know which tasks are done to move the sprite.
 */
export function readJourneyProgress(journeyKey: string): string[] {
  return read()[journeyKey] ?? [];
}

export function setJourneyProgress(journeyKey: string, done: string[]): void {
  const all = read();
  all[journeyKey] = done;
  localStorage.setItem(KEY, JSON.stringify(all));
}
