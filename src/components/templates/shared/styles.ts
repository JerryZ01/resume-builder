import { StyleSheet } from '@react-pdf/renderer';
import { COLOR_MAP, SPACING_MAP, FONT_MAP } from './types';
import type { ThemeConfig } from '@/types/resume';

export function createThemeStyles(theme: ThemeConfig) {
  const colors = COLOR_MAP[theme.colorScheme];
  const spacing = SPACING_MAP[theme.spacing];
  const fonts = FONT_MAP[theme.font];
  return { colors, spacing, fonts };
}

export function createBaseSectionStyles(theme: ThemeConfig) {
  const { colors, spacing, fonts } = createThemeStyles(theme);
  return StyleSheet.create({
    section: { marginBottom: spacing.sectionGap },
    sectionTitle: {
      fontFamily: fonts.heading,
      fontSize: 13,
      color: colors.primary,
      marginBottom: spacing.itemGap,
      paddingBottom: 3,
      borderBottomWidth: 1,
      borderBottomColor: colors.primary,
    },
    itemTitle: { fontFamily: fonts.heading, fontSize: 11, color: colors.text },
    itemSubtitle: { fontFamily: fonts.body, fontSize: 10, color: '#4B5563' },
    itemDate: { fontFamily: fonts.body, fontSize: 9, color: '#6B7280' },
    itemDescription: { fontFamily: fonts.body, fontSize: 9, color: '#374151', lineHeight: spacing.lineHeight },
    bodyText: { fontFamily: fonts.body, fontSize: 10, color: '#374151', lineHeight: spacing.lineHeight },
  });
}
