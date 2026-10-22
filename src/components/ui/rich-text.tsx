import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';

import { Text } from '@/components/ui/text';
import { HEADING_SCALE, parseRichText, TEXT_COLORS, type Block, type Inline } from '@/lib/rich-text';

const BULLETS = ['•', '◦', '▪', '▫'];
const INDENT_PER_LEVEL = 14;

// Renders the Markdown subset from lib/rich-text (headings, nested bullet and
// numbered lists, bold, italic) written in the admin panel. `textStyle` is the
// body style; headings and list markers derive from it. With
// `plainLinesAsBullets`, plain lines render as bullets (review points).
export function RichText({
  text,
  textStyle,
  accentColor,
  plainLinesAsBullets = false,
}: {
  text: string | null | undefined;
  textStyle?: StyleProp<TextStyle>;
  accentColor?: string;
  plainLinesAsBullets?: boolean;
}) {
  const blocks = parseRichText(text, { plainLinesAsBullets });
  if (blocks.length === 0) return null;
  const base = StyleSheet.flatten(textStyle) ?? {};

  return (
    <View style={styles.wrap}>
      {blocks.map((block, i) => (
        <RichBlock key={i} block={block} base={base} accentColor={accentColor} first={i === 0} />
      ))}
    </View>
  );
}

function RichBlock({
  block,
  base,
  accentColor,
  first,
}: {
  block: Block;
  base: TextStyle;
  accentColor?: string;
  first: boolean;
}) {
  switch (block.type) {
    case 'heading': {
      const scale = HEADING_SCALE[block.level];
      const fontSize = (base.fontSize ?? 14) * scale;
      const lineHeight = base.lineHeight ? base.lineHeight * scale : undefined;
      return (
        <Text
          style={[
            base,
            {
              fontSize,
              lineHeight,
              fontWeight: block.level <= 3 ? '800' : '700',
              color: TEXT_COLORS[block.color ?? 'black'],
              marginTop: first ? 0 : 6,
            },
          ]}
        >
          <Inlines inlines={block.inlines} />
        </Text>
      );
    }
    case 'paragraph':
      return (
        <Text style={[base, block.color && { color: TEXT_COLORS[block.color] }]}>
          <Inlines inlines={block.inlines} />
        </Text>
      );
    case 'bullet':
    case 'numbered':
      return (
        <View style={[styles.row, { paddingLeft: block.depth * INDENT_PER_LEVEL }]}>
          <Text style={[base, styles.marker, accentColor ? { color: accentColor } : null]}>
            {block.type === 'bullet' ? BULLETS[block.depth] : block.marker}
          </Text>
          <Text style={[base, styles.rowText, block.color && { color: TEXT_COLORS[block.color] }]}>
            <Inlines inlines={block.inlines} />
          </Text>
        </View>
      );
  }
}

function Inlines({ inlines }: { inlines: Inline[] }) {
  return inlines.map((s, i) =>
    s.bold || s.italic ? (
      <Text key={i} style={[s.bold && styles.bold, s.italic && styles.italic]}>
        {s.text}
      </Text>
    ) : (
      s.text
    ),
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  row: { flexDirection: 'row', gap: 6 },
  marker: { minWidth: 12, fontWeight: '700' },
  rowText: { flex: 1 },
  bold: { fontWeight: '800' },
  italic: { fontStyle: 'italic' },
});
