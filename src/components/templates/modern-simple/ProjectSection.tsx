import { View, Text } from '@react-pdf/renderer';
import type { SectionProps } from '../shared/types';
import { createBaseSectionStyles } from '../shared/styles';
import { SECTION_TITLES } from '../shared/types';
import type { ProjectItem } from '@/types/resume';

export function ProjectSection({ data, theme }: SectionProps) {
  const baseStyles = createBaseSectionStyles(theme);
  const items = data.data as ProjectItem[];

  return (
    <View style={baseStyles.section}>
      <Text style={baseStyles.sectionTitle}>{SECTION_TITLES.project}</Text>
      {items.map((item, i) => (
        <View key={i} style={{ marginBottom: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={baseStyles.itemTitle}>{item.name}</Text>
            <Text style={baseStyles.itemDate}>{item.startDate} - {item.endDate || '至今'}</Text>
          </View>
          <Text style={baseStyles.itemSubtitle}>{item.role}{item.link ? ` | ${item.link}` : ''}</Text>
          {item.descriptions.filter(d => d).map((desc, j) => (
            <Text key={j} style={baseStyles.itemDescription}>• {desc}</Text>
          ))}
        </View>
      ))}
    </View>
  );
}
