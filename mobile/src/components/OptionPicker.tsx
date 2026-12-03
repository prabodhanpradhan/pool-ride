import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, font, radius, space } from '../theme';

type Option = { value: string; label: string; hint?: string };

/**
 * A field that opens a full-height list in a modal. Used for catalog makes and models, body types,
 * fuel types and the 15-minute departure times. Long lists get a search box.
 */
export function OptionPicker({
  label,
  value,
  placeholder = 'Select',
  options,
  onChange,
  searchable = false,
  error,
}: {
  label: string;
  value: string;
  placeholder?: string;
  options: Option[];
  onChange: (value: string) => void;
  searchable?: boolean;
  error?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = options.find((option) => option.value === value);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((option) => option.label.toLowerCase().includes(needle));
  }, [options, query]);

  function close() {
    setOpen(false);
    setQuery('');
  }

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? placeholder}`}
        onPress={() => setOpen(true)}
        style={[styles.trigger, error ? styles.triggerError : null]}
      >
        <Text style={[styles.triggerText, !selected && styles.placeholder]}>{selected?.label ?? placeholder}</Text>
        <Text style={styles.caret}>▾</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Modal visible={open} animationType="slide" onRequestClose={close}>
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{label}</Text>
            <Pressable accessibilityRole="button" onPress={close} hitSlop={12}>
              <Text style={styles.done}>Done</Text>
            </Pressable>
          </View>
          {searchable ? (
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search"
              placeholderTextColor={colors.inkFaint}
              autoCorrect={false}
              autoCapitalize="none"
              style={styles.search}
            />
          ) : null}
          <FlatList
            data={visible}
            keyExtractor={(item) => item.value}
            keyboardShouldPersistTaps="handled"
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            ListEmptyComponent={<Text style={styles.empty}>Nothing matches “{query}”.</Text>}
            renderItem={({ item }) => {
              const isSelected = item.value === value;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => {
                    onChange(item.value);
                    close();
                  }}
                  style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
                >
                  <View style={styles.optionText}>
                    <Text style={[styles.optionLabel, isSelected && styles.optionSelected]}>{item.label}</Text>
                    {item.hint ? <Text style={styles.optionHint}>{item.hint}</Text> : null}
                  </View>
                  {isSelected ? <Text style={styles.tick}>✓</Text> : null}
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: space.xs },
  label: { fontSize: font.small, fontWeight: '600', color: colors.ink },
  trigger: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.bg,
  },
  triggerError: { borderColor: colors.danger },
  triggerText: { fontSize: font.body, color: colors.ink, flexShrink: 1 },
  placeholder: { color: colors.inkFaint },
  caret: { color: colors.inkSoft, fontSize: 16 },
  error: { color: colors.danger, fontSize: font.small },
  modal: { flex: 1, backgroundColor: colors.bg, paddingTop: space.xl },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    paddingBottom: space.md,
  },
  modalTitle: { fontSize: font.heading, fontWeight: '700', color: colors.ink },
  done: { fontSize: font.body, fontWeight: '700', color: colors.primary },
  search: {
    marginHorizontal: space.lg,
    marginBottom: space.md,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    minHeight: 44,
    fontSize: font.body,
    color: colors.ink,
  },
  separator: { height: 1, backgroundColor: colors.lineSoft, marginLeft: space.lg },
  option: {
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionPressed: { backgroundColor: colors.bgSoft },
  optionText: { flex: 1, gap: 2 },
  optionLabel: { fontSize: font.body, color: colors.ink },
  optionSelected: { fontWeight: '700', color: colors.primary },
  optionHint: { fontSize: font.small, color: colors.inkSoft },
  tick: { color: colors.primary, fontSize: 18, fontWeight: '700' },
  empty: { padding: space.xl, textAlign: 'center', color: colors.inkSoft },
});
