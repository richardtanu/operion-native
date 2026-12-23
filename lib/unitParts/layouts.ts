import type { ComponentType } from 'react';
import type { ImageSourcePropType } from 'react-native';
import type { UnitResponse } from '../../api/types';
import { AkGearboxDiagram } from '../../components/diagrams/AkGearbox';

/**
 * Where each part sits on a platform's photo (the unit parts map, read-only,
 * brief of 23 Dec 2026). The backend has no position column: a unit holds one
 * fitted part per part type, so the part type is the position, and a layout
 * is keyed by part type name. Pins are in % of the image, so they hold their
 * place at any size. Which parts sit inside an assembly (the gearbox) is
 * decided here too, by part type, until the backend links a part to its
 * assembly (`parent_unit_part_id`, proposed in BE-43).
 *
 * Two platforms so far: the AK and the Hi-Capa (GBB pistol). Later: M4,
 * VSR-10, a per-unit adjustment, and layouts stored on the server.
 */

export type Layer = 'external' | 'internal';
export type Rail = 'top' | 'bottom';

export type Slot = {
  /** Under the box; the info panel shows the part's full name. */
  label: string;
  /** Pin position in % of the image. */
  x: number;
  y: number;
  /** Which row of photo boxes: above the image or below it. */
  rail: Rail;
  /** On the unit, outside or inside. Absent for a part inside an assembly. */
  layer?: Layer;
  /** The assembly this part is fitted in (its key in `assemblies`). */
  inside?: string;
  /** This part is an assembly: tapping its pin opens that view. */
  opens?: string;
};

export type Assembly = {
  name: string;
  /** Drawn in the same image frame as the unit photo, so pins use the same %. */
  Diagram: ComponentType<{ width: number; height: number }>;
  note: string;
};

export type PlatformLayout = {
  key: string;
  name: string;
  photo: ImageSourcePropType;
  /** Width ÷ height of the photo (and of each assembly's diagram). */
  aspect: number;
  assemblies: Record<string, Assembly>;
  /** Keyed by part type name, lower case. */
  slots: Record<string, Slot>;
};

const out = (label: string, x: number, y: number, rail: Rail): Slot => ({ label, x, y, rail, layer: 'external' });
const inn = (label: string, x: number, y: number, rail: Rail): Slot => ({ label, x, y, rail, layer: 'internal' });
const box = (label: string, x: number, y: number, rail: Rail): Slot => ({ label, x, y, rail, inside: 'gearbox' });

/** The AK photo and gearbox diagram are 1600 × 620. Part types are HQ's list (BE-29). */
export const AK_LAYOUT: PlatformLayout = {
  key: 'ak',
  name: 'AK',
  photo: require('../../assets/units/ak/unit.webp'),
  aspect: 1600 / 620,
  assemblies: {
    gearbox: { name: 'Gearbox', Diagram: AkGearboxDiagram, note: 'Diagram until the photo of an opened gearbox arrives' },
  },
  slots: {
    // Outside
    'receiver (upper)': out('Upper receiver', 34, 30, 'top'),
    'red dot sight': out('Red dot', 53, 11, 'top'),
    'magnified scope': out('Scope', 55, 11, 'top'),
    'rail system': out('Rail', 52, 22, 'top'),
    'outer barrel': out('Outer barrel', 86, 35.5, 'top'),
    sling: out('Sling', 5, 40, 'bottom'),
    stock: out('Stock', 12, 46, 'bottom'),
    grip: out('Grip', 27.5, 57, 'bottom'),
    'receiver (lower)': out('Lower receiver', 38, 46, 'bottom'),
    'hi-cap magazine': out('Magazine', 46, 70, 'bottom'),
    'mid-cap magazine': out('Magazine', 46, 70, 'bottom'),
    'low-cap magazine': out('Magazine', 46, 70, 'bottom'),
    'drum magazine': out('Drum', 46, 70, 'bottom'),
    foregrip: out('Foregrip', 68, 46, 'bottom'),
    flashlight: out('Flashlight', 76, 44, 'bottom'),
    // Inside the unit
    'gearbox shell': { ...inn('Gearbox', 35, 35, 'top'), opens: 'gearbox' },
    'wiring harness': inn('Wiring', 46, 27, 'top'),
    'hop-up unit': inn('Hop-up unit', 54, 33, 'top'),
    'hop-up bucking': inn('Bucking', 57, 37, 'top'),
    'inner barrel': inn('Inner barrel', 78, 35.5, 'top'),
    'battery (lipo)': inn('Battery', 10, 46, 'bottom'),
    'battery (nimh)': inn('Battery', 10, 46, 'bottom'),
    mosfet: inn('MOSFET', 18, 40, 'bottom'),
    'motor cage': inn('Motor cage', 25, 66, 'bottom'),
    motor: inn('Motor', 27.5, 57, 'bottom'),
    'pinion gear': inn('Pinion', 30, 48, 'bottom'),
    // Inside the gearbox (positions on the diagram)
    'spring guide': box('Spring guide', 19.5, 38.5, 'top'),
    spring: box('Spring', 30, 38.5, 'top'),
    piston: box('Piston', 44, 38.5, 'top'),
    'piston head': box('Piston head', 53, 38.5, 'top'),
    cylinder: box('Cylinder', 62, 38.5, 'top'),
    nozzle: box('Nozzle', 78, 38.5, 'top'),
    'anti-reversal latch': box('AR latch', 31.25, 71, 'bottom'),
    'gear set': box('Gear set', 39.4, 69, 'bottom'),
    bushing: box('Bushing', 49, 69.4, 'bottom'),
    'trigger switch': box('Trigger switch', 59, 60, 'bottom'),
    'trigger assembly': box('Trigger', 63, 68, 'bottom'),
    'tappet plate': box('Tappet plate', 67, 49, 'bottom'),
    'cylinder head': box('Cylinder head', 73, 38.5, 'bottom'),
  },
};

/**
 * The Hi-Capa photo is Blitz's KJW KP-05 (MKM00227), 1000 × 688, muzzle to
 * the left, cut out of its mat. No assemblies yet: the slide's insides sit on
 * the Internal view. The hammer shows outside on a Hi-Capa; its spring, the
 * sear and the valve knocker don't. Part types are HQ's list (BE-29), with
 * the GBB pistol types added for this unit; the blowback housing is filed
 * under "Piston", the recoil spring under "Spring".
 */
export const HICAPA_LAYOUT: PlatformLayout = {
  key: 'hicapa',
  name: 'Hi-Capa',
  photo: require('../../assets/units/hicapa/unit.png'),
  aspect: 1000 / 688,
  assemblies: {},
  slots: {
    // Outside
    'outer barrel': out('Outer barrel', 3, 17, 'top'),
    'front sight': out('Front sight', 7, 10, 'top'),
    'receiver (upper)': out('Slide', 38, 14, 'top'),
    'rear sight': out('Rear sight', 77, 6, 'top'),
    hammer: out('Hammer', 85.5, 21, 'top'),
    'receiver (lower)': out('Frame', 40, 26, 'bottom'),
    'trigger assembly': out('Trigger', 56, 40, 'bottom'),
    grip: out('Grip', 76, 70, 'bottom'),
    'gbb pistol magazine': out('Magazine', 84, 93, 'bottom'),
    // Inside the slide, along the barrel
    'inner barrel': inn('Inner barrel', 22, 16, 'top'),
    'hop-up bucking': inn('Bucking', 46, 16, 'top'),
    'hop-up unit': inn('Hop-up', 52, 14, 'top'),
    nozzle: inn('Nozzle', 62, 15, 'top'),
    'nozzle return spring': inn('Nozzle spring', 67, 11, 'top'),
    piston: inn('Blowback housing', 74, 14, 'top'),
    // Under the barrel and inside the frame
    'spring guide': inn('Guide rod', 12, 24, 'bottom'),
    spring: inn('Recoil spring', 30, 24, 'bottom'),
    'hop-up arm': inn('Hop-up arm', 56, 21, 'bottom'),
    'valve knocker': inn('Valve knocker', 74, 26, 'bottom'),
    sear: inn('Sear', 80, 31, 'bottom'),
    'hammer spring': inn('Hammer spring', 86, 58, 'bottom'),
  },
};

/**
 * Which layout a unit uses. Units carry free-text brand/model/name and no
 * platform yet (`airsoft_units.model_id` points at an empty, unused
 * `airsoft_models` table), so an AK is any unit whose name or model says
 * "AK", and a Hi-Capa one that says "Hi-Capa" (or "HiCapa"). A unit with no
 * layout lists its parts without a map.
 */
export function layoutForUnit(unit: Pick<UnitResponse, 'name' | 'model'>): PlatformLayout | null {
  const text = `${unit.name ?? ''} ${unit.model ?? ''}`;
  if (/\bAK\b|\bAK-?\d/i.test(text)) return AK_LAYOUT;
  if (/hi-?\s?capa/i.test(text)) return HICAPA_LAYOUT;
  return null;
}

export function slotKey(partTypeName: string | null): string {
  return (partTypeName ?? '').trim().toLowerCase();
}
