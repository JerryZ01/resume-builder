import { View, Text } from '@react-pdf/renderer';
import type { SectionProps } from '../shared/types';
import { createBaseSectionStyles } from '../shared/styles';
import { SECTION_TITLES } from '../shared/types';
import type { AwardItem, CertificateItem, SummaryData, CustomData } from '@/types/resume';

export function CommonSection({ data, theme }: SectionProps) {
  const baseStyles = createBaseSectionStyles(theme);

  if (data.type === 'summary') {
    const summary = data.data as SummaryData;
    return (
      <View style={baseStyles.section}>
        <Text style={baseStyles.sectionTitle}>{SECTION_TITLES.summary}</Text>
        <Text style={baseStyles.bodyText}>{summary.content}</Text>
      </View>
    );
  }

  if (data.type === 'award') {
    const items = data.data as AwardItem[];
    return (
      <View style={baseStyles.section}>
        <Text style={baseStyles.sectionTitle}>{SECTION_TITLES.award}</Text>
        {items.map((item, i) => (
          <View key={i} style={{ marginBottom: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={baseStyles.itemTitle}>{item.title}</Text>
              <Text style={baseStyles.itemDate}>{item.date}</Text>
            </View>
            <Text style={baseStyles.itemSubtitle}>{item.issuer}</Text>
            {item.description && <Text style={baseStyles.itemDescription}>{item.description}</Text>}
          </View>
        ))}
      </View>
    );
  }

  if (data.type === 'certificate') {
    const items = data.data as CertificateItem[];
    return (
      <View style={baseStyles.section}>
        <Text style={baseStyles.sectionTitle}>{SECTION_TITLES.certificate}</Text>
        {items.map((item, i) => (
          <View key={i} style={{ marginBottom: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={baseStyles.itemTitle}>{item.name}</Text>
              <Text style={baseStyles.itemDate}>{item.date}</Text>
            </View>
            <Text style={baseStyles.itemSubtitle}>{item.issuer}</Text>
          </View>
        ))}
      </View>
    );
  }

  if (data.type === 'custom') {
    const customData = data.data as CustomData;
    return (
      <View style={baseStyles.section}>
        <Text style={baseStyles.sectionTitle}>{customData.title || SECTION_TITLES.custom}</Text>
        {customData.items.map((item, i) => (
          <View key={i} style={{ marginBottom: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={baseStyles.itemTitle}>{item.subtitle}</Text>
              <Text style={baseStyles.itemDate}>{item.startDate} - {item.endDate || '至今'}</Text>
            </View>
            {item.descriptions.filter(d => d).map((desc, j) => (
              <Text key={j} style={baseStyles.itemDescription}>• {desc}</Text>
            ))}
          </View>
        ))}
      </View>
    );
  }

  return null;
}
