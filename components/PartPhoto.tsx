import { useState } from 'react';
import { Image, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { lightTheme } from '../theme/themes/light';
import { useTheme } from '../theme/ThemeContext';
import { useUploadUrl } from '../lib/useUploadUrl';

type PartPhotoProps = {
  /** The item's photo (BE-44), or null when none is set. */
  uploadId: string | null | undefined;
  style?: StyleProp<ViewStyle>;
  /** Shown when there's no photo; empty for none (small thumbnails). */
  emptyText?: string;
  /** For screen readers: what the photo shows. */
  label?: string;
};

/**
 * An item's photo, shown whole on a light plate: part photos are taken on a
 * white table, and a dark part disappears on Tactical Green's dark panels
 * (the same reason the unit map's stage is light). Without a photo the plate
 * shows `emptyText`; while the link loads it stays blank.
 */
export function PartPhoto({ uploadId, style, emptyText = 'No photo', label }: PartPhotoProps) {
  const { font } = useTheme();
  const plate = lightTheme.color;
  const url = useUploadUrl(uploadId);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showing = url && url !== failedUrl ? url : null;
  const text = !uploadId ? emptyText : url === undefined ? '' : showing ? '' : 'Photo unavailable';

  return (
    <View style={[{ backgroundColor: plate.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, style]}>
      {showing ? (
        <Image
          source={{ uri: showing }}
          resizeMode="contain"
          accessibilityLabel={label ? `Photo of ${label}` : 'Part photo'}
          onError={() => setFailedUrl(showing)}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        />
      ) : text ? (
        <Text style={{ fontFamily: font.body, fontSize: 11, color: plate.steel, textAlign: 'center' }}>{text}</Text>
      ) : null}
    </View>
  );
}
