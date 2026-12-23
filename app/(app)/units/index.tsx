import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { Callout, Chip, Screen, Tap } from '../../../components';
import { useAuth } from '../../../auth/AuthContext';
import { listUnits } from '../../../api/units';
import { ApiError } from '../../../api/httpError';
import type { UnitResponse } from '../../../api/types';
import { layoutForUnit } from '../../../lib/unitParts/layouts';
import { unitStatusLabel, unitStatusTone } from '../../../lib/unitParts/status';
import { useTheme } from '../../../theme/ThemeContext';
import { textStyle } from '../../../theme/typeStyle';
import { vocabulary } from '../../../theme/strings';

// UNIT-01 — Units: every unit in your store (HQ: in every store), each
// opening its parts map. Read-only: anyone signed in reads the units of
// their tree (BE-43); fitting and replacing parts wait for the permission
// matrix. Labels come from theme/strings.ts (AirsoftUnit is due to become
// ServiceableUnit).
export default function UnitListScreen() {
  const { color, font, type: typeScale, radius, border } = useTheme();
  const router = useRouter();
  const { token } = useAuth();
  const [units, setUnits] = useState<UnitResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      setError(null);
      listUnits(token)
        .then(setUnits)
        .catch((err) => setError(err instanceof ApiError ? err.message : `Could not load the ${vocabulary.serviceableUnitPlural.toLowerCase()}.`))
        .finally(() => setLoading(false));
    }, [token]),
  );

  const stores = new Set(units.map((u) => u.tenantId));
  const sorted = [...units].sort((a, b) => (a.tenantName ?? '').localeCompare(b.tenantName ?? '') || a.name.localeCompare(b.name));

  return (
    <Screen title={vocabulary.serviceableUnitPlural}>
      {error ? <Callout tone="danger">{error}</Callout> : null}
      {loading && units.length === 0 ? <Text style={{ ...textStyle(typeScale.body), color: color.steel }}>Loading…</Text> : null}
      {!loading && !error && units.length === 0 ? (
        <Text style={{ ...textStyle(typeScale.body), color: color.mute }}>{`No ${vocabulary.serviceableUnitPlural.toLowerCase()} recorded yet.`}</Text>
      ) : null}

      {sorted.map((unit) => {
        const facts = [unit.model, unit.brand, unit.type].filter(Boolean).join(' · ');
        const mapped = !!layoutForUnit(unit);
        return (
          <Tap
            key={unit.id}
            onPress={() => router.push({ pathname: '/(app)/units/[unitId]', params: { unitId: unit.id } })}
            accessibilityRole="button"
            accessibilityLabel={`${unit.name}, ${unitStatusLabel(unit.status)}`}
            style={{ backgroundColor: color.panel, borderRadius: radius.lg, borderWidth: border.hair, borderColor: color.hair, padding: 14, gap: 6 }}
            pressedStyle={{ backgroundColor: color.derived }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text numberOfLines={1} style={{ ...textStyle(typeScale.cardTitle), color: color.ink, flex: 1 }}>
                {unit.name}
              </Text>
              <Chip label={unitStatusLabel(unit.status)} tone={unitStatusTone(unit.status)} />
              <ChevronRight size={18} color={color.steel} />
            </View>
            {facts ? <Text style={{ ...textStyle(typeScale.helper), color: color.steel }}>{facts}</Text> : null}
            <Text style={{ ...textStyle(typeScale.helper), color: color.mute }}>
              {[
                unit.serialNumber ? `Serial ${unit.serialNumber}` : null,
                unit.healthScore != null ? `Health ${unit.healthScore}` : null,
                stores.size > 1 ? unit.tenantName : null,
                mapped ? null : 'Parts as a list',
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </Tap>
        );
      })}
      {units.length > 0 ? (
        <Text style={{ fontFamily: font.body, fontSize: 12, color: color.mute }}>Parts are fitted and replaced by maintenance, outside the app for now.</Text>
      ) : null}
    </Screen>
  );
}
