import { View, Text } from '@react-pdf/renderer';
import type { SectionProps } from '../shared/types';
import { createBaseSectionStyles } from '../shared/styles';
import { SECTION_TITLES } from '../shared/types';
import type { SkillData } from '@/types/resume';

export function SkillSection({ data, theme }: SectionProps) {
  const baseStyles = createBaseSectionStyles(theme);
  const skillData = data.data as SkillData;

  return (
    <View style={baseStyles.section}>
      <Text style={baseStyles.sectionTitle}>{SECTION_TITLES.skill}</Text>
      {skillData.categories.map((cat, i) => (
        <View key={i} style={{ marginBottom: 4, flexDirection: 'row' }}>
          <Text style={baseStyles.itemTitle}>{cat.name}: </Text>
          <Text style={baseStyles.bodyText}>{cat.items.join(' | ')}</Text>
        </View>
      ))}
    </View>
  );
}
