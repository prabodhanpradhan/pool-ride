import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Muted, Screen, Title, Button } from '../../components/ui';
import { FAQ } from '../../content/faq';
import { SUPPORT_EMAIL } from '../../config';
import { colors, font, space } from '../../theme';

export function HelpScreen() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <Screen>
      <Title>Help and FAQs</Title>
      <Muted>Quick answers about booking, publishing and paying for rides.</Muted>

      {FAQ.map((item, index) => {
        const expanded = open === index;
        return (
          <Card key={item.question} style={styles.item}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              onPress={() => setOpen(expanded ? null : index)}
              style={styles.question}
            >
              <Text style={styles.questionText}>{item.question}</Text>
              <Text style={styles.caret}>{expanded ? '−' : '+'}</Text>
            </Pressable>
            {expanded ? <Text style={styles.answer}>{item.answer}</Text> : null}
          </Card>
        );
      })}

      <View style={styles.contact}>
        <Muted>Still stuck? Email us and we will help.</Muted>
        <Button label={`Email ${SUPPORT_EMAIL}`} variant="secondary" onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { gap: space.sm },
  question: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  questionText: { flex: 1, fontSize: font.body, fontWeight: '700', color: colors.ink },
  caret: { fontSize: 22, color: colors.primary, fontWeight: '600' },
  answer: { fontSize: font.body, color: colors.inkSoft, lineHeight: 22 },
  contact: { gap: space.sm, marginTop: space.md },
});
