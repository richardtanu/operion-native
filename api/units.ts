import { apiRequest } from './client';
import type { UnitPartResponse, UnitResponse } from './types';

/**
 * Units and the parts fitted on them (the unit parts map, read-only). Reads
 * walk the caller's tree: HQ reads a store's units, a store reads its own.
 * Fitting and replacing parts stay out of the app until the permission matrix.
 */

export function listUnits(token: string): Promise<UnitResponse[]> {
  return apiRequest<UnitResponse[]>('/airsoft-units', { token });
}

/** The parts fitted now, each with its age against its lifespan (BE-43). */
export function listFittedParts(unitId: string, token: string): Promise<UnitPartResponse[]> {
  return apiRequest<UnitPartResponse[]>(`/unit-parts/${unitId}`, { token });
}
