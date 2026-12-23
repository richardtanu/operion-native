import { useState, type ComponentType } from 'react';
import { Image, Text, View, type ImageSourcePropType, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { lightTheme } from '../theme/themes/light';
import { useTheme } from '../theme/ThemeContext';
import type { MapNode } from '../lib/unitParts/buildMap';
import { STATUS_LABEL, type MapStatus } from '../lib/unitParts/status';
import { PartPhoto } from './PartPhoto';
import { Tap } from './Tap';

type UnitPartsMapProps = {
  /** The parts shown on this view: the unit's outside or inside, or one assembly. */
  nodes: MapNode[];
  /** Width ÷ height of the photo or diagram. */
  aspect: number;
  photo?: ImageSourcePropType;
  Diagram?: ComponentType<{ width: number; height: number }>;
  /** Internal parts: the photo fades so the pins read as inside it. */
  faded?: boolean;
  selectedId: string | null;
  /** A pin or a photo box was tapped; the screen decides (an assembly's pin opens it). */
  onPress: (node: MapNode, from: 'pin' | 'box') => void;
  /** Shown over the photo when the view has no parts. */
  emptyText?: string;
};

// Geometry, in points. Boxes sit in two rows (rails) above and below the
// photo, one column each, ordered by their pin's x so lines don't cross.
const PAD_X = 8;
const PAD_Y = 10;
const GAP = 28;
const LABEL_H = 28;
const LABEL_GAP = 4;
const BOX_H = 48;
const RAIL_H = LABEL_H + LABEL_GAP + BOX_H;
const COL_GAP = 6;
const BOX_MAX = 96;
const ELBOW = 12;
const PIN_HIT = 44;

/**
 * The unit parts map (read-only, brief of 23 Dec 2026): a photo with a pin on
 * each part, a line from each pin to a photo box. The stage is a light plate
 * in every theme, drawn from the light theme's tokens, because a dark gun
 * photo disappears on Tactical Green's dark panels; the rest of the screen
 * keeps the store's theme. Pin colours are the light theme's status tones for
 * the same reason; the info panel's Chip uses the store's.
 */
export function UnitPartsMap({ nodes, aspect, photo, Diagram, faded, selectedId, onPress, emptyText }: UnitPartsMapProps) {
  const { font } = useTheme();
  const plate = lightTheme.color;
  const pinColor: Record<MapStatus, string> = { none: plate.mute, ok: plate.good, soon: plate.warn, bad: plate.danger };
  const [width, setWidth] = useState(0);

  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));

  const inner = Math.max(0, width - 2 * PAD_X);
  const photoH = inner / aspect;
  const byX = (a: MapNode, b: MapNode) => a.x - b.x;
  const top = nodes.filter((n) => n.rail === 'top').sort(byX);
  const bottom = nodes.filter((n) => n.rail === 'bottom').sort(byX);
  const photoY = PAD_Y + (top.length ? RAIL_H + GAP : 0);
  const bottomY = photoY + photoH + (bottom.length ? GAP : 0);
  const height = bottomY + (bottom.length ? RAIL_H : 0) + PAD_Y;

  const columns = (count: number) => {
    const colW = (inner - (count - 1) * COL_GAP) / count;
    return { colW, boxW: Math.min(BOX_MAX, colW), center: (i: number) => PAD_X + i * (colW + COL_GAP) + colW / 2 };
  };
  const pinAt = (n: MapNode) => ({ x: PAD_X + (inner * n.x) / 100, y: photoY + (photoH * n.y) / 100 });

  type Placed = { node: MapNode; cx: number; colW: number; boxW: number; boxY: number; labelY: number; anchorY: number; elbowY: number };
  const place = (rail: MapNode[], isTop: boolean): Placed[] => {
    const { colW, boxW, center } = columns(rail.length);
    return rail.map((node, i) => {
      const boxY = isTop ? PAD_Y + LABEL_H + LABEL_GAP : bottomY;
      const anchorY = isTop ? boxY + BOX_H : boxY;
      return {
        node,
        cx: center(i),
        colW,
        boxW,
        boxY,
        labelY: isTop ? PAD_Y : bottomY + BOX_H + LABEL_GAP,
        anchorY,
        elbowY: isTop ? anchorY + ELBOW : anchorY - ELBOW,
      };
    });
  };
  const placed = width > 0 ? [...place(top, true), ...place(bottom, false)] : [];
  // The selected line goes last, so it's drawn over the others.
  const wires = [...placed].sort((a, b) => Number(a.node.id === selectedId) - Number(b.node.id === selectedId));

  return (
    <View
      onLayout={onLayout}
      style={{ height: width > 0 ? height : 200, backgroundColor: plate.surface, borderRadius: 16, overflow: 'hidden' }}
      accessibilityLabel="Parts on this unit"
    >
      {width > 0 ? (
        <>
          {Diagram ? (
            <View style={{ position: 'absolute', left: PAD_X, top: photoY }}>
              <Diagram width={inner} height={photoH} />
            </View>
          ) : photo ? (
            <Image
              source={photo}
              resizeMode="contain"
              accessibilityIgnoresInvertColors
              style={{ position: 'absolute', left: PAD_X, top: photoY, width: inner, height: photoH, opacity: faded ? 0.3 : 1 }}
            />
          ) : null}

          <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}>
          <Svg width={width} height={height}>
            {wires.map(({ node, cx, anchorY, elbowY }) => {
              const pin = pinAt(node);
              const d = `M${cx} ${anchorY}V${elbowY}L${pin.x} ${pin.y}`;
              const on = node.id === selectedId;
              return on ? (
                <Path key={node.id} d={d} fill="none" stroke={plate.ink} strokeWidth={5} strokeLinejoin="round" />
              ) : (
                <Path key={node.id} d={d} fill="none" stroke={plate.steel} strokeWidth={1.3} />
              );
            })}
            {wires
              .filter(({ node }) => node.id === selectedId)
              .map(({ node, cx, anchorY, elbowY }) => {
                const pin = pinAt(node);
                return <Path key={`${node.id}-hi`} d={`M${cx} ${anchorY}V${elbowY}L${pin.x} ${pin.y}`} fill="none" stroke={plate.tag} strokeWidth={3} strokeLinejoin="round" />;
              })}
          </Svg>
          </View>

          {placed.map(({ node, cx, colW, boxW, boxY, labelY }) => {
            const on = node.id === selectedId;
            return (
              <View key={`box-${node.id}`} pointerEvents="box-none">
                {/* A top label sits on its box, a bottom one hangs under it. */}
                <View
                  pointerEvents="none"
                  style={{ position: 'absolute', left: cx - colW / 2, top: labelY, width: colW, height: LABEL_H, justifyContent: node.rail === 'top' ? 'flex-end' : 'flex-start' }}
                >
                  <Text numberOfLines={2} style={{ textAlign: 'center', fontFamily: on ? font.bodyBold : font.bodyMedium, fontSize: 11, lineHeight: 13, color: plate.ink }}>
                    {node.label}
                  </Text>
                </View>
                <Tap
                  onPress={() => onPress(node, 'box')}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${node.label}, ${STATUS_LABEL[node.status]}`}
                  style={{
                    position: 'absolute',
                    left: cx - boxW / 2,
                    top: boxY,
                    width: boxW,
                    height: BOX_H,
                    borderRadius: 8,
                    borderWidth: on ? 2.5 : 1.5,
                    borderColor: on ? plate.tag : plate.line,
                    backgroundColor: plate.derived,
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                  }}
                  pressedStyle={{ opacity: 0.7 }}
                >
                  <PartPhoto uploadId={node.part?.photoUploadId} label={node.label} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 4, backgroundColor: plate.derived }} />
                  <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: pinColor[node.status] }} />
                  {node.opens ? (
                    <View style={{ position: 'absolute', right: 3, top: 3, width: 16, height: 16, borderRadius: 4, backgroundColor: plate.ink, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, lineHeight: 15, color: plate.panel }}>+</Text>
                    </View>
                  ) : null}
                </Tap>
              </View>
            );
          })}

          {placed.map(({ node }) => {
            const on = node.id === selectedId;
            const pin = pinAt(node);
            const dot = on ? 22 : 16;
            const ring = on ? 4 : 1.5;
            return (
              <Tap
                key={`pin-${node.id}`}
                onPress={() => onPress(node, 'pin')}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${node.label} pin, ${STATUS_LABEL[node.status]}${node.opens ? ', opens it' : ''}`}
                style={{ position: 'absolute', left: pin.x - PIN_HIT / 2, top: pin.y - PIN_HIT / 2, width: PIN_HIT, height: PIN_HIT, alignItems: 'center', justifyContent: 'center' }}
              >
                <View style={{ width: dot + 2 * ring, height: dot + 2 * ring, borderRadius: 99, backgroundColor: on ? plate.tag : plate.ink, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: dot, height: dot, borderRadius: 99, backgroundColor: pinColor[node.status], borderWidth: 3, borderColor: plate.panel }} />
                </View>
              </Tap>
            );
          })}

          {nodes.length === 0 && emptyText ? (
            <View style={{ position: 'absolute', left: PAD_X, right: PAD_X, top: photoY, height: photoH, alignItems: 'center', justifyContent: 'center' }} pointerEvents="none">
              <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, color: plate.ink, backgroundColor: `${plate.surface}E6`, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, textAlign: 'center' }}>
                {emptyText}
              </Text>
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}
