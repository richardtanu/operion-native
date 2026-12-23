import type { UnitPartResponse } from '../../api/types';
import { slotKey, type Layer, type PlatformLayout, type Rail } from './layouts';
import { partStatus, worst, type MapStatus } from './status';

/** One pin, line and photo box. */
export type MapNode = {
  /** The fitting's id, or `assembly:<key>` for an assembly whose own part isn't recorded. */
  id: string;
  part: UnitPartResponse | null;
  /** Under the photo box. */
  label: string;
  /** In the info panel: the part's own name. */
  title: string;
  x: number;
  y: number;
  rail: Rail;
  layer?: Layer;
  inside?: string;
  opens?: string;
  /** The part's own status. */
  own: MapStatus;
  /** An assembly takes the worst of itself and everything inside it. */
  status: MapStatus;
};

export type UnitMap = {
  layout: PlatformLayout;
  nodes: MapNode[];
  /** Fitted parts whose type has no place on this layout: listed, never hidden. */
  unplaced: UnitPartResponse[];
};

/** What the stage shows: the unit's outside or inside, or one assembly opened. */
export type MapView = { layer: Layer; inside?: undefined } | { inside: string; layer?: undefined };

export function buildUnitMap(parts: UnitPartResponse[], layout: PlatformLayout): UnitMap {
  const nodes: MapNode[] = [];
  const unplaced: UnitPartResponse[] = [];
  const perSlot = new Map<string, number>();

  for (const part of parts) {
    const key = slotKey(part.partTypeName);
    const slot = layout.slots[key];
    if (!slot) {
      unplaced.push(part);
      continue;
    }
    // A unit should hold one part per type, but data can say otherwise (the
    // local AK has two buckings): each gets its own box, the pin nudged over.
    const nth = perSlot.get(key) ?? 0;
    perSlot.set(key, nth + 1);
    const status = partStatus(part);
    nodes.push({
      id: part.airsoftUnitPartId,
      part,
      label: slot.label,
      title: part.partName,
      x: Math.min(98, slot.x + 3 * nth),
      y: slot.y + 2 * nth,
      rail: slot.rail,
      layer: slot.layer,
      inside: slot.inside,
      opens: slot.opens,
      own: status,
      status,
    });
  }

  // Parts recorded inside an assembly whose own part (the shell) isn't: the
  // assembly still gets its pin, so those parts can be reached.
  for (const [key, assembly] of Object.entries(layout.assemblies)) {
    if (!nodes.some((n) => n.inside === key) || nodes.some((n) => n.opens === key)) continue;
    const slot = Object.values(layout.slots).find((s) => s.opens === key);
    if (!slot) continue;
    nodes.push({ id: `assembly:${key}`, part: null, label: slot.label, title: assembly.name, x: slot.x, y: slot.y, rail: slot.rail, layer: slot.layer, opens: key, own: 'none', status: 'none' });
  }

  // Two levels only (unit > assembly > part), so one pass is enough.
  for (const node of nodes) {
    if (node.opens) node.status = worst(node.own, ...childrenOf(nodes, node.opens).map((c) => c.status));
  }

  return { layout, nodes, unplaced };
}

export function childrenOf(nodes: MapNode[], assemblyKey: string): MapNode[] {
  return nodes.filter((n) => n.inside === assemblyKey);
}

export function nodesInView(nodes: MapNode[], view: MapView): MapNode[] {
  return view.inside ? childrenOf(nodes, view.inside) : nodes.filter((n) => !n.inside && n.layer === view.layer);
}

const RANK: Record<MapStatus, number> = { none: 0, ok: 1, soon: 2, bad: 3 };

/** What to show first: the part needing the most attention, leftmost on a tie. */
export function mostUrgent(nodes: MapNode[]): MapNode | null {
  return nodes.reduce<MapNode | null>((best, n) => {
    if (!best) return n;
    if (RANK[n.status] !== RANK[best.status]) return RANK[n.status] > RANK[best.status] ? n : best;
    return n.x < best.x ? n : best;
  }, null);
}
