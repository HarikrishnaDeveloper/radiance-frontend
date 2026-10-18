import { createContext, useContext } from 'react';
import { StyleSheet, Text as RNText, type TextProps } from 'react-native';

import { useTextScale } from '@/lib/text-size';

// React Native's default font size, used for text that sets none.
const DEFAULT_FONT_SIZE = 14;

// True inside another Text: nested text without its own size inherits the
// parent's (already scaled) size, so it must not get a default of its own.
const InsideText = createContext(false);

type Props = TextProps & { ref?: React.Ref<React.ComponentRef<typeof RNText>> };

// React Native's Text, scaled to the reader's text-size setting (Profile →
// Settings → Text size). Use it for all app text.
export function Text({ style, ...rest }: Props) {
  const scale = useTextScale();
  const nested = useContext(InsideText);

  let scaled = style;
  if (scale !== 1) {
    const flat = StyleSheet.flatten(style) ?? {};
    const fontSize = flat.fontSize ?? (nested ? undefined : DEFAULT_FONT_SIZE);
    scaled = [
      style,
      {
        ...(fontSize !== undefined && { fontSize: fontSize * scale }),
        ...(flat.lineHeight !== undefined && { lineHeight: flat.lineHeight * scale }),
      },
    ];
  }

  return (
    <InsideText.Provider value>
      <RNText {...rest} style={scaled} />
    </InsideText.Provider>
  );
}
