import { Document, Page, View, Text } from '@react-pdf/renderer';
import { StyleSheet } from '@react-pdf/renderer';
import type { TemplateProps } from '../shared/types';
import { createThemeStyles } from '../shared/styles';
import { SECTION_TITLES } from '../shared/types';
import type { PersonalData, SkillData, SectionData, EducationItem, WorkItem, SummaryData, CustomData, AwardItem, CertificateItem, ProjectItem } from '@/types/resume';

type StyleMap = Record<string, ReturnType<typeof StyleSheet.create>[string]>;

export function CreativeAccentTemplate({ resume, theme }: TemplateProps) {
  const { colors, fonts } = createThemeStyles(theme);
  const personal = resume.sections.find(s => s.type === 'personal')?.data as PersonalData | undefined;
  const sidebarSections = resume.sections.filter(s => s.visible && ['skill', 'award', 'certificate'].includes(s.type));
  const mainSections = resume.sections.filter(s => s.visible && ['education', 'work', 'project', 'summary', 'custom'].includes(s.type));

  const styles = StyleSheet.create({
    page: { flexDirection: 'row', fontFamily: 'NotoSansSC' },
    sidebar: { width: '30%', backgroundColor: colors.light, padding: 20 },
    main: { width: '70%', padding: 30 },
    sidebarName: { fontFamily: fonts.heading, fontSize: 16, color: colors.primary, marginBottom: 12 },
    sidebarSectionTitle: { fontFamily: fonts.heading, fontSize: 10, color: colors.primary, marginBottom: 6, textTransform: 'uppercase' as const },
    mainSectionTitle: { fontFamily: fonts.heading, fontSize: 12, color: colors.primary, marginBottom: 6, borderBottomWidth: 1, borderBottomColor: colors.primary, paddingBottom: 2 },
    bodyText: { fontFamily: fonts.body, fontSize: 9, color: '#374151', lineHeight: 1.5 },
    itemTitle: { fontFamily: fonts.heading, fontSize: 10, color: colors.text },
    itemSubtitle: { fontFamily: fonts.body, fontSize: 9, color: '#4B5563' },
    itemDate: { fontFamily: fonts.body, fontSize: 8, color: '#6B7280' },
    contactItem: { fontFamily: fonts.body, fontSize: 8, color: '#4B5563', marginBottom: 2 },
  });

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.sidebar}>
          {personal && (
            <View style={{ marginBottom: 16 }}>
              <Text style={styles.sidebarName}>{personal.name}</Text>
              {personal.phone && <Text style={styles.contactItem}>{personal.phone}</Text>}
              {personal.email && <Text style={styles.contactItem}>{personal.email}</Text>}
              {personal.location && <Text style={styles.contactItem}>{personal.location}</Text>}
              {personal.github && <Text style={styles.contactItem}>{personal.github}</Text>}
              {personal.linkedin && <Text style={styles.contactItem}>{personal.linkedin}</Text>}
            </View>
          )}
          {sidebarSections.map(section => (
            <View key={section.id} style={{ marginBottom: 12 }}>
              <Text style={styles.sidebarSectionTitle}>{SECTION_TITLES[section.type as keyof typeof SECTION_TITLES]}</Text>
              <SidebarContent section={section} styles={styles} />
            </View>
          ))}
        </View>
        <View style={styles.main}>
          {mainSections.map(section => (
            <View key={section.id} style={{ marginBottom: 12 }}>
              <Text style={styles.mainSectionTitle}>{SECTION_TITLES[section.type as keyof typeof SECTION_TITLES] || (section.data as CustomData).title}</Text>
              <MainContent section={section} styles={styles} />
            </View>
          ))}
        </View>
      </Page>
    </Document>
  );
}

function SidebarContent({ section, styles }: { section: SectionData; styles: StyleMap }) {
  if (section.type === 'skill') {
    const skillData = section.data as SkillData;
    return <>{skillData.categories.map((cat, i) => (
      <View key={i} style={{ marginBottom: 4 }}>
        <Text style={{ fontFamily: 'NotoSansSC', fontSize: 9, color: '#374151' }}>{cat.name}</Text>
        <Text style={styles.bodyText}>{cat.items.join(', ')}</Text>
      </View>
    ))}</>;
  }
  if (section.type === 'award') {
    const items = section.data as AwardItem[];
    return <>{items.map((item, i) => (
      <View key={i} style={{ marginBottom: 3 }}>
        <Text style={styles.itemTitle}>{item.title}</Text>
        <Text style={styles.itemSubtitle}>{item.issuer} {item.date ? `| ${item.date}` : ''}</Text>
      </View>
    ))}</>;
  }
  if (section.type === 'certificate') {
    const items = section.data as CertificateItem[];
    return <>{items.map((item, i) => (
      <View key={i} style={{ marginBottom: 3 }}>
        <Text style={styles.itemTitle}>{item.name}</Text>
        <Text style={styles.itemSubtitle}>{item.issuer} {item.date ? `| ${item.date}` : ''}</Text>
      </View>
    ))}</>;
  }
  return null;
}

function MainContent({ section, styles }: { section: SectionData; styles: StyleMap }) {
  if (section.type === 'education') {
    const items = section.data as EducationItem[];
    return <>{items.map((item, i) => (
      <View key={i} style={{ marginBottom: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={styles.itemTitle}>{item.school}</Text><Text style={styles.itemDate}>{item.startDate} - {item.endDate || '至今'}</Text></View>
        <Text style={styles.itemSubtitle}>{item.major}{item.degree ? `, ${item.degree}` : ''}</Text>
        {item.description && <Text style={styles.bodyText}>{item.description}</Text>}
      </View>
    ))}</>;
  }
  if (section.type === 'work') {
    const items = section.data as WorkItem[];
    return <>{items.map((item, i) => (
      <View key={i} style={{ marginBottom: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={styles.itemTitle}>{item.company}</Text><Text style={styles.itemDate}>{item.startDate} - {item.endDate || '至今'}</Text></View>
        <Text style={styles.itemSubtitle}>{item.position}</Text>
        {item.descriptions.filter(d => d).map((desc, j) => <Text key={j} style={styles.bodyText}>• {desc}</Text>)}
      </View>
    ))}</>;
  }
  if (section.type === 'project') {
    const items = section.data as ProjectItem[];
    return <>{items.map((item, i) => (
      <View key={i} style={{ marginBottom: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={styles.itemTitle}>{item.name}</Text><Text style={styles.itemDate}>{item.startDate} - {item.endDate || '至今'}</Text></View>
        <Text style={styles.itemSubtitle}>{item.role}{item.link ? ` | ${item.link}` : ''}</Text>
        {item.descriptions.filter(d => d).map((desc, j) => <Text key={j} style={styles.bodyText}>• {desc}</Text>)}
      </View>
    ))}</>;
  }
  if (section.type === 'summary') {
    const summary = section.data as SummaryData;
    return <Text style={styles.bodyText}>{summary.content}</Text>;
  }
  if (section.type === 'custom') {
    const customData = section.data as CustomData;
    return <>{customData.items.map((item, i) => (
      <View key={i} style={{ marginBottom: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={styles.itemTitle}>{item.subtitle}</Text><Text style={styles.itemDate}>{item.startDate} - {item.endDate || '至今'}</Text></View>
        {item.descriptions.filter(d => d).map((desc, j) => <Text key={j} style={styles.bodyText}>• {desc}</Text>)}
      </View>
    ))}</>;
  }
  return null;
}
