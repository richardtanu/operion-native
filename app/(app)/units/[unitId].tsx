import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { Button, Callout, Card, Chip, PartPhoto, Screen, Section, Tap, UnitPartInfo, UnitPartsMap } from '../../../components';
import { useAuth } from '../../../auth/AuthContext';
import { listFittedParts, listUnits } from '../../../api/units';
import { ApiError } from '../../../api/httpError';
import type { UnitPartResponse, UnitResponse } from '../../../api/types';
import { buildUnitMap, childrenOf, mostUrgent, nodesInView, type MapNode, type MapView } from '../../../lib/unitParts/buildMap';
import { layoutForUnit, type Layer } from '../../../lib/unitParts/layouts';
import { partStatus, STATUS_LABEL, STATUS_TONE, unitStatusLabel, unitStatusTone, type MapStatus } from '../../../lib/unitParts/status';
import { useTheme } from '../../../theme/ThemeContext';
import { textStyle } from '../../../theme/typeStyle';
import { vocabulary } from '../../../theme/strings';

const LAYERS: { key: Layer; label: string }[] = [
  { key: 'external', label: 'External' },
  { key: 'internal', label: 'Internal' },
];

/** Most attention first: Replace, Due soon, no lifespan, then Good. */
const LIST_ORDER: Record<MapStatus, number> = { bad: 0, soon: 1, none: 2, ok: 3 };

/** "19 days left", "37 days past its life", "No lifespan set". */
function lifeLine(part: UnitPartResponse): string {
  if (part.daysLeft == null) return part.expectedLifespanDays == null ? 'No lifespan set' : '';
  if (part.daysLeft > 0) return `${part.daysLeft} day${part.daysLeft === 1 ? '' : 's'} left`;
  if (part.daysLeft === 0) return 'At the end of its life';
  return `${-part.daysLeft} day${part.daysLeft === -1 ? '' : 's'} past its life`;
}

// UNIT-02 — one unit's parts map (read-only, brief of 23 Dec 2026, BE-43).
// The unit photo with a pin on each fitted part and a line to its photo box;
// External / Internal switches which parts show (Internal fades the photo).
// Tapping a pin or box selects the part; tapping an assembly's pin (the
// gearbox) opens it as a second view, and "Back to unit" returns with it
// selected. Colours: the worse of the part's age (the server's rule, with the
// store's warning days) and its recorded condition; an assembly takes the
// worst of itself and everything inside. Parts whose type has no place on
// the layout are listed under the map, never hidden. A model with no layout
// yet (the Hi-Capa) lists every part, most urgent first; tapping a row opens
// its details under it, the most urgent one open to start with. Each part
// shows its item's photo (BE-44) in its box, its row and its details.
export default function UnitPartsMapScreen() {
  const { color, font, type: typeScale, radius, border } = useTheme();
  const { unitId } = useLocalSearchParams<{ unitId: string }>();
  const { token } = useAuth();
  const [unit, setUnit] = useState<UnitResponse | null>(null);
  const [parts, setParts] = useState<UnitPartResponse[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [layer, setLayer] = useState<Layer | null>(null);
  const [inside, setInside] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // The first part is opened once; closing it afterwards leaves the list closed.
  const listOpened = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (!token || !unitId) return;
      setError(null);
      Promise.all([listUnits(token), listFittedParts(unitId, token)])
        .then(([units, fitted]) => {
          setUnit(units.find((u) => u.id === unitId) ?? null);
          setParts(fitted);
        })
        .catch((err) => setError(err instanceof ApiError ? err.message : `Could not load this ${vocabulary.serviceableUnit.toLowerCase()}.`));
    }, [token, unitId]),
  );

  const layout = unit ? layoutForUnit(unit) : null;
  const map = useMemo(() => (layout && parts ? buildUnitMap(parts, layout) : null), [layout, parts]);

  // First look: the outside if anything is recorded there, else the inside,
  // with the part needing the most attention selected. Without a map, the
  // most urgent part in the list opens.
  useEffect(() => {
    if (unit && parts && !layout) {
      if (listOpened.current) return;
      listOpened.current = true;
      const first = [...parts].sort((a, b) => LIST_ORDER[partStatus(a)] - LIST_ORDER[partStatus(b)])[0];
      if (first) setSelectedId(first.airsoftUnitPartId);
      return;
    }
    if (!map || layer) return;
    const first: Layer = nodesInView(map.nodes, { layer: 'external' }).length ? 'external' : 'internal';
    setLayer(first);
    setSelectedId(mostUrgent(nodesInView(map.nodes, { layer: first }))?.id ?? null);
  }, [map, layer, unit, parts, layout]);

  if (!unit || !parts) {
    return (
      <Screen title={vocabulary.serviceableUnit}>
        {error ? <Callout tone="danger">{error}</Callout> : <Text style={{ ...textStyle(typeScale.body), color: color.steel }}>Loading…</Text>}
      </Screen>
    );
  }

  const view: MapView = inside ? { inside } : { layer: layer ?? 'external' };
  const shown = map ? nodesInView(map.nodes, view) : [];
  const selected: MapNode | null = map?.nodes.find((n) => n.id === selectedId) ?? null;
  const assembly = map && inside ? map.layout.assemblies[inside] : null;

  const open = (key: string) => {
    if (!map) return;
    setInside(key);
    setSelectedId(mostUrgent(childrenOf(map.nodes, key))?.id ?? null);
  };
  const backToUnit = () => {
    const shell = map?.nodes.find((n) => n.opens === inside);
    setInside(null);
    setLayer(shell?.layer ?? 'internal');
    setSelectedId(shell?.id ?? null);
  };
  const switchLayer = (next: Layer) => {
    if (!map) return;
    setLayer(next);
    setSelectedId(mostUrgent(nodesInView(map.nodes, { layer: next }))?.id ?? null);
  };
  const onPress = (node: MapNode, from: 'pin' | 'box') => {
    if (from === 'pin' && node.opens) open(node.opens);
    else setSelectedId(node.id);
  };

  const statuses = parts.map(partStatus);
  const toReplace = statuses.filter((s) => s === 'bad').length;
  const dueSoon = statuses.filter((s) => s === 'soon').length;
  const facts = [unit.model, unit.brand, unit.serialNumber ? `Serial ${unit.serialNumber}` : null].filter(Boolean).join(' · ');
  const listed = [...(map ? map.unplaced : parts)].sort((a, b) => LIST_ORDER[partStatus(a)] - LIST_ORDER[partStatus(b)]);

  return (
    <Screen title={unit.name}>
      <Card>
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Text style={{ ...textStyle(typeScale.helper), color: color.steel, flex: 1 }}>{facts || unit.type || ''}</Text>
            <Chip label={unitStatusLabel(unit.status)} tone={unitStatusTone(unit.status)} />
          </View>
          <Text style={{ ...textStyle(typeScale.body), color: color.ink }}>
            {`${parts.length} part${parts.length === 1 ? '' : 's'} fitted · ${toReplace} to replace · ${dueSoon} due soon`}
          </Text>
          <Text style={{ ...textStyle(typeScale.helper), color: color.mute }}>
            {[unit.tenantName, unit.healthScore != null ? `Health ${unit.healthScore}` : null].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </Card>

      {error ? <Callout tone="danger">{error}</Callout> : null}

      {map ? (
        <>
          {assembly ? (
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Button label="Back to unit" variant="secondary" compact onPress={backToUnit} />
                <Text style={{ ...textStyle(typeScale.cardTitle), color: color.ink, flex: 1 }}>{assembly.name}</Text>
              </View>
              <Text style={{ ...textStyle(typeScale.helper), color: color.steel }}>{`${assembly.note}.`}</Text>
            </View>
          ) : (
            <View
              accessibilityRole="tablist"
              style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: radius.md, backgroundColor: color.panel, borderWidth: border.hair, borderColor: color.hair }}
            >
              {LAYERS.map(({ key, label }) => {
                const on = (layer ?? 'external') === key;
                const count = nodesInView(map.nodes, { layer: key }).length;
                return (
                  <Pressable
                    key={key}
                    onPress={() => switchLayer(key)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={`${label} parts, ${count}`}
                    style={{ flex: 1, minHeight: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? color.ink : 'transparent' }}
                  >
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: on ? color.panel : color.ink }}>{`${label} · ${count}`}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          <UnitPartsMap
            nodes={shown}
            aspect={map.layout.aspect}
            photo={assembly ? undefined : map.layout.photo}
            Diagram={assembly?.Diagram}
            faded={!assembly && layer === 'internal'}
            selectedId={selectedId}
            onPress={onPress}
            emptyText={layer === 'external' ? 'No outside parts recorded on this unit.' : 'No inside parts recorded on this unit.'}
          />

          {selected ? (
            <UnitPartInfo
              title={selected.title}
              part={selected.part}
              status={selected.status}
              assembly={
                selected.opens && !inside
                  ? {
                      name: map.layout.assemblies[selected.opens]?.name ?? selected.label,
                      inside: childrenOf(map.nodes, selected.opens).length,
                      toReplace: childrenOf(map.nodes, selected.opens).filter((c) => c.status === 'bad').length,
                      onOpen: () => open(selected.opens!),
                    }
                  : undefined
              }
            />
          ) : null}
        </>
      ) : (
        <Callout>{`There's no picture of this model to show its parts on yet, so they're listed below.`}</Callout>
      )}

      {listed.length > 0 ? (
        <>
          <Section>{map ? `Not shown on the picture (${listed.length})` : `Parts fitted (${listed.length})`}</Section>
          <View style={{ backgroundColor: color.panel, borderRadius: radius.lg, borderWidth: border.hair, borderColor: color.hair, overflow: 'hidden' }}>
            {listed.map((part, i) => {
              const status = partStatus(part);
              const open = part.airsoftUnitPartId === selectedId;
              return (
                <View key={part.airsoftUnitPartId} style={{ borderTopWidth: i ? border.hair : 0, borderTopColor: color.hair }}>
                  <Tap
                    onPress={() => setSelectedId(open ? null : part.airsoftUnitPartId)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    accessibilityLabel={`${part.partName}, ${STATUS_LABEL[status]}`}
                    accessibilityHint={open ? 'Hides its details' : 'Shows its photo and details'}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: open ? color.derived : 'transparent' }}
                    pressedStyle={{ opacity: 0.7 }}
                  >
                    <PartPhoto uploadId={part.photoUploadId} label={part.partName} style={{ width: 48, height: 48, borderRadius: radius.sm }} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ ...textStyle(typeScale.body), fontFamily: font.bodyMedium, color: color.ink }}>{part.partName}</Text>
                      <Text style={{ ...textStyle(typeScale.helper), color: color.steel }}>{[part.partTypeName, lifeLine(part)].filter(Boolean).join(' · ')}</Text>
                    </View>
                    <Chip label={STATUS_LABEL[status]} tone={STATUS_TONE[status]} solid={status === 'bad'} />
                  </Tap>
                  {open ? (
                    <View style={{ padding: 8, paddingTop: 0, backgroundColor: color.derived }}>
                      <UnitPartInfo title={part.partName} part={part} status={status} />
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        </>
      ) : null}
    </Screen>
  );
}
