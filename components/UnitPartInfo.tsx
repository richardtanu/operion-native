import { Text, View } from 'react-native';
import type { UnitPartResponse } from '../api/types';
import { formatDayLabel } from '../lib/dates';
import { conditionLabel, conditionToStatus, lifeToStatus, STATUS_LABEL, STATUS_TONE, worst, type MapStatus } from '../lib/unitParts/status';
import { useTheme } from '../theme/ThemeContext';
import { textStyle } from '../theme/typeStyle';
import { Button } from './Button';
import { Card } from './Card';
import { Chip } from './Chip';
import { KV } from './KV';
import { PartPhoto } from './PartPhoto';

type UnitPartInfoProps = {
  /** The part's own name, or the assembly's when its own part isn't recorded. */
  title: string;
  /** Null for an assembly whose own part (the gearbox shell) isn't recorded. */
  part: UnitPartResponse | null;
  /** On the map: for an assembly, the worst of itself and everything inside. */
  status: MapStatus;
  assembly?: { name: string; inside: number; toReplace: number; onOpen: () => void };
};

const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

/** `2026-05-16` → `16 May 2026`. */
function installedLabel(date: string | null): string {
  if (!date) return 'Not recorded';
  const [y, m, d] = date.split('-').map(Number);
  return formatDayLabel(new Date(y, m - 1, d));
}

/**
 * The selected part on the unit parts map: its item's photo (BE-44),
 * name and status, code, install date, time on the unit and the life left.
 * The status is the map's (the worse of age and the recorded condition); the
 * life bar is age alone, so when a recorded condition is the reason, it says so.
 */
export function UnitPartInfo({ title, part, status, assembly }: UnitPartInfoProps) {
  const { color, tone, radius, type: typeScale, font } = useTheme();
  const life = part?.expectedLifespanDays ?? null;
  const onUnit = part?.daysOnUnit ?? null;
  const left = part?.daysLeft ?? null;
  const byAge = lifeToStatus(part?.lifeStatus ?? null);
  const recorded = conditionToStatus(part?.condition ?? null);
  const recordedIsWhy = !!recorded && worst(byAge, recorded) !== byAge;
  const ownStatus = part ? worst(byAge, recorded ?? 'none') : 'none';
  const meta = part ? [part.partTypeName, part.brand].filter(Boolean).join(' · ') : null;
  const note = [part?.technicianAssessment, part?.notes].filter(Boolean).join(' · ');

  return (
    <Card>
      <View style={{ gap: 12 }}>
        {part?.photoUploadId ? (
          <PartPhoto uploadId={part.photoUploadId} label={title} style={{ height: 180, borderRadius: radius.md }} />
        ) : (
          <View style={{ height: 64, borderRadius: radius.md, backgroundColor: color.derived, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ ...textStyle(typeScale.helper), color: color.steel }}>No photo of this part yet</Text>
          </View>
        )}

        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
            <Text style={{ ...textStyle(typeScale.cardTitle), color: color.ink, flex: 1 }}>{title}</Text>
            <Chip label={STATUS_LABEL[status]} tone={STATUS_TONE[status]} solid={status === 'bad'} />
          </View>
          {meta ? <Text style={{ ...textStyle(typeScale.helper), color: color.steel }}>{meta}</Text> : null}
        </View>

        {assembly ? (
          <View style={{ gap: 10 }}>
            <Text style={{ ...textStyle(typeScale.body), color: color.ink }}>
              {`${assembly.inside} part${assembly.inside === 1 ? '' : 's'} inside, ${assembly.toReplace} to replace`}
            </Text>
            {!part ? (
              <Text style={{ ...textStyle(typeScale.helper), color: color.steel }}>{`The ${assembly.name.toLowerCase()} itself isn't recorded on this unit.`}</Text>
            ) : assembly && ownStatus !== status ? (
              <Text style={{ ...textStyle(typeScale.helper), color: color.steel }}>{`Its own status is ${STATUS_LABEL[ownStatus].toLowerCase()}; it shows the worst of the parts inside.`}</Text>
            ) : null}
            <Button label={`Open ${assembly.name.toLowerCase()}`} onPress={assembly.onOpen} />
          </View>
        ) : null}

        {part ? (
          <View>
            <KV k="Part code" v={part.barcode ?? 'Not scanned'} />
            <KV k="Installed" v={installedLabel(part.installedDate)} />
            {onUnit != null ? <KV k="Time on unit" v={days(onUnit)} /> : null}
            {part.condition ? <KV k="Recorded condition" v={conditionLabel(part.condition) ?? ''} /> : null}
          </View>
        ) : null}

        {part && life != null && onUnit != null && left != null ? (
          <View style={{ gap: 6 }}>
            <View style={{ height: 10, borderRadius: radius.pill, backgroundColor: color.hair, overflow: 'hidden' }}>
              <View style={{ width: `${Math.min(100, Math.max(0, (onUnit / life) * 100))}%`, height: '100%', backgroundColor: tone[STATUS_TONE[byAge]] }} />
            </View>
            <Text style={{ ...textStyle(typeScale.helper), color: color.steel }}>
              {left > 0 ? `About ${days(left)} left of ${life}` : left === 0 ? `At the end of its ${life}-day life` : `${days(-left)} past its ${life}-day life`}
            </Text>
          </View>
        ) : part && life == null ? (
          <Text style={{ ...textStyle(typeScale.helper), color: color.steel }}>No expected lifespan is set for this item, so its age can't be judged.</Text>
        ) : null}

        {part && recordedIsWhy ? (
          <Text style={{ ...textStyle(typeScale.helper), fontFamily: font.bodyMedium, color: tone[STATUS_TONE[recorded!]] }}>
            {`Shown as ${STATUS_LABEL[recorded!].toLowerCase()}: it was recorded as ${(conditionLabel(part.condition) ?? '').toLowerCase()}.`}
          </Text>
        ) : null}

        {note ? <Text style={{ ...textStyle(typeScale.helper), color: color.steel }}>{note}</Text> : null}
      </View>
    </Card>
  );
}
