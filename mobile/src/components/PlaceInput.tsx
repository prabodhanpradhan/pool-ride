import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { placesApi, type Place } from '../api/endpoints';
import { errorMessage } from '../api/client';
import { placeToPoint, type SearchPoint } from '../lib/search';
import { colors, font, radius, space } from '../theme';

/**
 * Text field for choosing a place. Suggestions come from the API after a short pause in typing,
 * and the "Use my location" option is offered when `allowCurrentLocation` is set.
 */
export function PlaceInput({
  label,
  value,
  onChange,
  allowCurrentLocation = false,
  error,
}: {
  label: string;
  value: SearchPoint | null;
  onChange: (point: SearchPoint | null) => void;
  allowCurrentLocation?: boolean;
  error?: string | null;
}) {
  const [text, setText] = useState(value?.name ?? '');
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [focused, setFocused] = useState(false);
  const [locating, setLocating] = useState(false);

  // When the parent sets a place from outside (for example the swap button), show its name.
  // Clearing is not mirrored here, so typing never wipes the text the user is entering.
  useEffect(() => {
    if (value) setText(value.name);
  }, [value?.id, value?.name]);

  useEffect(() => {
    const query = text.trim();
    // Once a suggestion is picked the text equals its name, so there is nothing new to search for.
    if (!focused || query.length < 2 || (value && value.name === query)) {
      setResults([]);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(() => {
      placesApi
        .search(query, controller.signal)
        .then((response) => setResults(response.results.slice(0, 6)))
        .catch(() => undefined)
        .finally(() => setSearching(false));
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text, focused, value]);

  function pick(place: Place) {
    const point = placeToPoint(place);
    setText(point.name);
    setResults([]);
    setFocused(false);
    onChange(point);
  }

  async function useCurrentLocation() {
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert('Location is off', 'Allow location access in Settings, or type your pickup point instead.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const place = await placesApi.reverse(position.coords.latitude, position.coords.longitude);
      pick(place);
    } catch (caught) {
      Alert.alert('Could not find you', errorMessage(caught, 'Try typing your pickup point instead.'));
    } finally {
      setLocating(false);
    }
  }

  const showSuggestions = focused && (results.length > 0 || searching);

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={text}
        onChangeText={(next) => {
          setText(next);
          if (value) onChange(null);
        }}
        onFocus={() => setFocused(true)}
        // Delay hiding the list so a tap on a suggestion still lands before the list disappears.
        onBlur={() => setTimeout(() => setFocused(false), 200)}
        placeholder="Search a city, town or area"
        placeholderTextColor={colors.inkFaint}
        autoCorrect={false}
        autoCapitalize="words"
        style={[styles.input, error ? styles.inputError : null]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {value ? <Text style={styles.selectedHint} numberOfLines={1}>{value.displayName}</Text> : null}

      {showSuggestions ? (
        <View style={styles.suggestions}>
          {searching && results.length === 0 ? (
            <View style={styles.row}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.hint}>Searching…</Text>
            </View>
          ) : null}
          {results.map((place) => (
            <Pressable key={place.id} onPress={() => pick(place)} style={styles.suggestion} accessibilityRole="button">
              <Text style={styles.suggestionName}>{place.name}</Text>
              <Text style={styles.suggestionMeta} numberOfLines={1}>
                {place.displayName}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {allowCurrentLocation && !value ? (
        <Pressable onPress={useCurrentLocation} disabled={locating} accessibilityRole="button" style={styles.locate}>
          {locating ? <ActivityIndicator size="small" color={colors.primary} /> : null}
          <Text style={styles.locateText}>{locating ? 'Finding you…' : 'Use my current location'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: space.xs },
  label: { fontSize: font.small, fontWeight: '600', color: colors.ink },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    fontSize: font.body,
    color: colors.ink,
    backgroundColor: colors.bg,
  },
  inputError: { borderColor: colors.danger },
  error: { color: colors.danger, fontSize: font.small },
  selectedHint: { color: colors.inkSoft, fontSize: font.small },
  suggestions: {
    borderWidth: 1,
    borderColor: colors.lineSoft,
    borderRadius: radius.md,
    backgroundColor: colors.bg,
    overflow: 'hidden',
  },
  suggestion: { paddingVertical: space.sm, paddingHorizontal: space.md, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  suggestionName: { fontSize: font.body, fontWeight: '600', color: colors.ink },
  suggestionMeta: { fontSize: font.small, color: colors.inkSoft },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md },
  hint: { color: colors.inkSoft, fontSize: font.small },
  locate: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.xs },
  locateText: { color: colors.primary, fontWeight: '700', fontSize: font.small },
});
