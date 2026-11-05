import { StyleSheet, Text, type TextProps } from 'react-native';

import { Accent, ThemeColor, Type } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'link';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return <Text style={[{ color: theme[themeColor ?? 'text'] }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  default: {
    ...Type.body,
  },
  title: {
    ...Type.heading,
  },
  // A tappable title or name: the accent colour, whatever `themeColor` says.
  link: {
    ...Type.label,
    lineHeight: 30,
    color: Accent,
  },
});
