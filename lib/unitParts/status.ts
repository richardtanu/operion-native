import type { ChipTone } from '../../components/Chip';
import type { PartLifeStatus, UnitPartResponse } from '../../api/types';

/**
 * A part's colour on the unit parts map. The server says how worn it is by
 * age (`lifeStatus`, BE-42's PartLifeRule, with the store's end-of-life
 * warning days); a person may also have recorded it WORN or FAILED. The map
 * shows the worse of the two, so a failed cylinder never shows as Good just
 * because it's young (decided with the plan, 23 Dec 2026).
 */
export type MapStatus = 'none' | 'ok' | 'soon' | 'bad';

const RANK: Record<MapStatus, number> = { none: 0, ok: 1, soon: 2, bad: 3 };

export const STATUS_LABEL: Record<MapStatus, string> = {
  none: 'No lifespan set',
  ok: 'Good',
  soon: 'Due soon',
  bad: 'Replace',
};

export const STATUS_TONE: Record<MapStatus, ChipTone> = {
  none: 'neutral',
  ok: 'success',
  soon: 'warning',
  bad: 'danger',
};

export function worst(...statuses: MapStatus[]): MapStatus {
  return statuses.reduce<MapStatus>((a, b) => (RANK[b] > RANK[a] ? b : a), 'none');
}

/** No lifespan, or no install date, is never shown as Good. */
export function lifeToStatus(life: PartLifeStatus | null): MapStatus {
  switch (life) {
    case 'GOOD':
      return 'ok';
    case 'DUE_SOON':
      return 'soon';
    case 'REPLACE':
      return 'bad';
    default:
      return 'none';
  }
}

/** Only a recorded problem changes the colour; GOOD, NEW or REFURBISHED leave it to age. */
export function conditionToStatus(condition: string | null): MapStatus | null {
  if (condition === 'FAILED') return 'bad';
  if (condition === 'WORN') return 'soon';
  return null;
}

export function partStatus(part: UnitPartResponse): MapStatus {
  const recorded = conditionToStatus(part.condition);
  const byAge = lifeToStatus(part.lifeStatus);
  return recorded ? worst(byAge, recorded) : byAge;
}

/** "Failed", "Worn", "Good"… as people say it. */
export function conditionLabel(condition: string | null): string | null {
  if (!condition) return null;
  return condition.charAt(0) + condition.slice(1).toLowerCase();
}

/** A unit's own status (ACTIVE, MAINTENANCE, BROKEN, UPGRADE, RETIRED). */
export function unitStatusTone(status: string): ChipTone {
  if (status === 'ACTIVE') return 'success';
  if (status === 'BROKEN') return 'danger';
  if (status === 'MAINTENANCE' || status === 'UPGRADE') return 'warning';
  return 'neutral';
}

/** `MAINTENANCE` → `Maintenance`. */
export function unitStatusLabel(status: string): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}
