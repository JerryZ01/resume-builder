import { View, Text } from '@react-pdf/renderer';
import type { SectionProps } from '../shared/types';
import { createBaseSectionStyles } from '../shared/styles';
import { SECTION_TITLES } from '../shared/types';
import type { EducationItem } from '@/types/resume';

export function EducationSection({ data, theme }: SectionProps) {
  const baseStyles = createBaseSectionStyles(theme);
  const items = data.data as EducationItem[];

  return (
    <View style={baseStyles.section}>
      <Text style={baseStyles.sectionTitle}>{SECTION_TITLES.education}</Text>
      {items.map((item, i) => (
        <View key={i} style={{ marginBottom: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={baseStyles.itemTitle}>{item.school}</Text>
            <Text style={baseStyles.itemDate}>{item.startDate} - {item.endDate || '至今'}</Text>
          </View>
          <Text style={baseStyles.itemSubtitle}>{item.major} {item.degree ? `| ${item.degree}` : ''}</Text>
          {item.gpa && <Text style={baseStyles.itemSubtitle}>GPA: {item.gpa}</Text>}
          {item.description && <Text style={baseStyles.itemDescription}>{item.description}</Text>}
        </View>
      ))}
    </View>
  );
}
