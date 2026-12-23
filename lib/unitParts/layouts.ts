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
 * assembly (`parent_unit_part_id`, proposed in BE-42).
 *
 * One platform for the February 2027 demo: the AK. Later: M4, Hi-Capa,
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
 * Which layout a unit uses. Units carry free-text brand/model/name and no
 * platform yet (`airsoft_units.model_id` points at an empty, unused
 * `airsoft_models` table), so for the demo an AK is any unit whose name or
 * model says "AK". A unit with no layout lists its parts without a map.
 */
export function layoutForUnit(unit: Pick<UnitResponse, 'name' | 'model'>): PlatformLayout | null {
  const text = `${unit.name ?? ''} ${unit.model ?? ''}`;
  return /\bAK\b|\bAK-?\d/i.test(text) ? AK_LAYOUT : null;
}

export function slotKey(partTypeName: string | null): string {
  return (partTypeName ?? '').trim().toLowerCase();
}
