import { Document, Page, View, Text } from '@react-pdf/renderer';
import type { TemplateProps } from '../shared/types';
import { createBaseSectionStyles, createThemeStyles } from '../shared/styles';
import { SECTION_TITLES } from '../shared/types';
import { StyleSheet } from '@react-pdf/renderer';
import type { SectionData, PersonalData, EducationItem, WorkItem, SkillData, SummaryData } from '@/types/resume';

export function ClassicBusinessTemplate({ resume, theme }: TemplateProps) {
  const { colors } = createThemeStyles(theme);
  const pageStyles = StyleSheet.create({
    page: { padding: 50, fontFamily: 'NotoSansSC' },
    header: { borderBottomWidth: 2, borderBottomColor: colors.primary, paddingBottom: 10, marginBottom: 16 },
    name: { fontFamily: 'Times-Bold', fontSize: 24, color: colors.text, marginBottom: 2 },
    contactRow: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
    contactItem: { fontSize: 9, color: '#4B5563' },
    sectionTitle: { fontFamily: 'Times-Bold', fontSize: 12, color: colors.primary, marginTop: 12, marginBottom: 6, textTransform: 'uppercase' as const, letterSpacing: 1 },
  });

  const personal = resume.sections.find(s => s.type === 'personal')?.data as PersonalData | undefined;

  return (
    <Document>
      <Page size="A4" style={pageStyles.page}>
        {personal && (
          <View style={pageStyles.header}>
            <Text style={pageStyles.name}>{personal.name}</Text>
            <View style={pageStyles.contactRow}>
              {personal.phone && <Text style={pageStyles.contactItem}>{personal.phone}</Text>}
              {personal.email && <Text style={pageStyles.contactItem}>{personal.email}</Text>}
              {personal.location && <Text style={pageStyles.contactItem}>{personal.location}</Text>}
            </View>
          </View>
        )}
        {resume.sections.filter(s => s.visible && s.type !== 'personal').map(section => (
          <View key={section.id} style={{ marginBottom: 10 }}>
            <Text style={pageStyles.sectionTitle}>{SECTION_TITLES[section.type as keyof typeof SECTION_TITLES] || section.type}</Text>
            <SectionContent section={section} theme={theme} />
          </View>
        ))}
      </Page>
    </Document>
  );
}

function SectionContent({ section, theme }: { section: SectionData; theme: import('@/types/resume').ThemeConfig }) {
  const baseStyles = createBaseSectionStyles(theme);
  switch (section.type) {
    case 'education': {
      const items = section.data as EducationItem[];
      return <>{items.map((item, i) => (
        <View key={i} style={{ marginBottom: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={baseStyles.itemTitle}>{item.school}</Text><Text style={baseStyles.itemDate}>{item.startDate} - {item.endDate || '至今'}</Text></View>
          <Text style={baseStyles.itemSubtitle}>{item.major}{item.degree ? `, ${item.degree}` : ''}{item.gpa ? ` | GPA: ${item.gpa}` : ''}</Text>
          {item.description && <Text style={baseStyles.itemDescription}>{item.description}</Text>}
        </View>
      ))}</>;
    }
    case 'work': {
      const items = section.data as WorkItem[];
      return <>{items.map((item, i) => (
        <View key={i} style={{ marginBottom: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={baseStyles.itemTitle}>{item.company}</Text><Text style={baseStyles.itemDate}>{item.startDate} - {item.endDate || '至今'}</Text></View>
          <Text style={baseStyles.itemSubtitle}>{item.position}</Text>
          {item.descriptions.filter(d => d).map((desc, j) => <Text key={j} style={baseStyles.itemDescription}>• {desc}</Text>)}
        </View>
      ))}</>;
    }
    case 'skill': {
      const skillData = section.data as SkillData;
      return <>{skillData.categories.map((cat, i) => (
        <View key={i} style={{ flexDirection: 'row', marginBottom: 2 }}><Text style={baseStyles.itemTitle}>{cat.name}: </Text><Text style={baseStyles.bodyText}>{cat.items.join(' | ')}</Text></View>
      ))}</>;
    }
    case 'summary': {
      const summary = section.data as SummaryData;
      return <Text style={baseStyles.bodyText}>{summary.content}</Text>;
    }
    default: return null;
  }
}
