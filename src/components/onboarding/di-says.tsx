import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { COLORS } from '@/components/login/colors';
import { BlinkingMascot } from '@/components/mascot/blinking-mascot';
import { Text } from '@/components/ui/text';

type Props = {
  text: string;
  /** "row": small Di beside the bubble (questions). "stack": bubble above a big Di. */
  layout?: 'row' | 'stack';
  size: number;
  scale?: number;
};

const TAIL = 14;

// Di saying something: the bubble types the text out letter by letter while
// Di's mouth moves. Give it a new `key` to replay for a new line.
export function DiSays({ text, layout = 'row', size, scale = 1 }: Props) {
  const [typed, setTyped] = useState(0);
  useEffect(() => {
    if (typed >= text.length) return;
    const id = setTimeout(() => setTyped((n) => n + 1), typed === 0 ? 350 : 28);
    return () => clearTimeout(id);
  }, [typed, text.length]);
  const talking = typed < text.length;

  const fontSize = 16 * scale;
  const pad = { paddingVertical: 12 * scale, paddingHorizontal: 16 * scale };
  const bubble = (
    <View style={[styles.bubble, pad]}>
      {/* Full text reserves the bubble's final size; the typed part draws on top. */}
      <Text style={[styles.text, styles.hidden, { fontSize, lineHeight: fontSize * 1.4 }]}>{text}</Text>
      <Text
        style={[styles.text, styles.typed, { fontSize, lineHeight: fontSize * 1.4, top: pad.paddingVertical, left: pad.paddingHorizontal, right: pad.paddingHorizontal }]}
        accessibilityLabel={text}>
        {text.slice(0, typed)}
      </Text>
    </View>
  );

  if (layout === 'stack') {
    return (
      <View style={styles.stack}>
        <Animated.View entering={FadeIn.delay(150).duration(250)} style={styles.stackBubble}>
          {bubble}
          <View style={[styles.tail, styles.tailDown]} />
        </Animated.View>
        <Animated.View entering={FadeIn.duration(400)} style={{ marginTop: 6 }}>
          <BlinkingMascot size={size} talking={talking} />
        </Animated.View>
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <Animated.View entering={FadeIn.duration(300)}>
        <BlinkingMascot size={size} talking={talking} />
      </Animated.View>
      <Animated.View entering={FadeIn.delay(100).duration(250)} style={styles.rowBubble}>
        <View style={[styles.tail, styles.tailLeft]} />
        {bubble}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rowBubble: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  stack: { alignItems: 'center' },
  stackBubble: { alignItems: 'center', maxWidth: 340 },
  bubble: {
    flexShrink: 1,
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: COLORS.grayBorder,
    borderRadius: 16,
  },
  text: { color: COLORS.navy, fontWeight: '300' },
  hidden: { opacity: 0 },
  typed: { position: 'absolute' },
  // A bordered square turned 45° and tucked under the bubble's edge.
  tail: {
    width: TAIL,
    height: TAIL,
    backgroundColor: COLORS.white,
    borderColor: COLORS.grayBorder,
    transform: [{ rotate: '45deg' }],
    zIndex: 1,
  },
  tailDown: { marginTop: -TAIL / 2 - 1, borderRightWidth: 1.5, borderBottomWidth: 1.5 },
  tailLeft: { marginRight: -TAIL / 2 - 1, borderLeftWidth: 1.5, borderBottomWidth: 1.5 },
});
