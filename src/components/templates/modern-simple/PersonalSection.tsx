import { View, Text } from '@react-pdf/renderer';
import { StyleSheet } from '@react-pdf/renderer';
import type { SectionProps } from '../shared/types';
import { createThemeStyles } from '../shared/styles';
import type { PersonalData } from '@/types/resume';

export function PersonalSection({ data, theme }: SectionProps) {
  const { colors, fonts } = createThemeStyles(theme);
  const personal = data.data as PersonalData;
  const styles = StyleSheet.create({
    container: { marginBottom: 12, textAlign: 'center' },
    name: { fontFamily: fonts.heading, fontSize: 22, color: colors.primary, marginBottom: 4 },
    contactRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, flexWrap: 'wrap' },
    contactItem: { fontFamily: fonts.body, fontSize: 9, color: '#4B5563' },
  });

  return (
    <View style={styles.container}>
      <Text style={styles.name}>{personal.name}</Text>
      <View style={styles.contactRow}>
        {personal.phone && <Text style={styles.contactItem}>{personal.phone}</Text>}
        {personal.email && <Text style={styles.contactItem}>{personal.email}</Text>}
        {personal.location && <Text style={styles.contactItem}>{personal.location}</Text>}
        {personal.github && <Text style={styles.contactItem}>GitHub: {personal.github}</Text>}
        {personal.linkedin && <Text style={styles.contactItem}>LinkedIn: {personal.linkedin}</Text>}
      </View>
    </View>
  );
}
