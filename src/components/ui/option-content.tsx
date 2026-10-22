import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';

import { Text } from '@/components/ui/text';

// The body of an answer option: its text, its picture (a map, chart or
// diagram uploaded in radiance-admin), or both. Takes the place of the
// option's text inside its row, so `textStyle` is that screen's option text style.
export function OptionContent({
  text,
  imageUrl,
  textStyle,
}: {
  text: string;
  imageUrl?: string | null;
  textStyle?: StyleProp<TextStyle>;
}) {
  if (!imageUrl) return <Text style={textStyle}>{text}</Text>;

  return (
    <View style={styles.wrap}>
      {/* The row gives the wrapper flex: 1; inside it the text sizes to its content. */}
      {!!text && <Text style={[textStyle, styles.text]}>{text}</Text>}
      <Image
        source={{ uri: `${process.env.EXPO_PUBLIC_API_URL}${imageUrl}` }}
        style={styles.image}
        contentFit="contain"
        contentPosition="left"
        accessibilityLabel={text || 'Option image'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, gap: 6 },
  text: { flex: 0 },
  image: { width: '100%', height: 120, borderRadius: 6 },
});
