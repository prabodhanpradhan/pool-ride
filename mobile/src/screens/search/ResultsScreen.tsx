import { useQuery } from '@tanstack/react-query';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { errorMessage } from '../../api/client';
import { ridesApi, type Ride } from '../../api/endpoints';
import { RideCard } from '../../components/RideCard';
import { Button, EmptyState, ErrorBanner, Loading, Muted, Segmented } from '../../components/ui';
import { addDays, formatLongDay, formatShortDay, todayIst } from '../../lib/format';
import type { RootStackParamList } from '../../navigation/types';
import { colors, font, radius, space } from '../../theme';

type Sort = 'earliest' | 'cheapest';

export function ResultsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'Results'>>();
  const { from, to, seats } = route.params;
  const [date, setDate] = useState(route.params.date);
  const [sort, setSort] = useState<Sort>('earliest');

  const query = useQuery({
    queryKey: ['rides', 'search', from.id, to.id, date, seats],
    queryFn: () =>
      ridesApi.search({
        originLat: from.latitude,
        originLon: from.longitude,
        destinationLat: to.latitude,
        destinationLon: to.longitude,
        date,
        seats,
      }),
  });

  const rides = useMemo(() => {
    const list: Ride[] = [...(query.data?.results ?? [])];
    if (sort === 'cheapest') list.sort((a, b) => a.pricePerSeat - b.pricePerSeat);
    else list.sort((a, b) => a.departureAt.localeCompare(b.departureAt));
    return list;
  }, [query.data, sort]);

  const isToday = date === todayIst();

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.route} numberOfLines={1}>
          {from.name} → {to.name}
        </Text>
        <View style={styles.dayRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous day"
            disabled={isToday}
            onPress={() => setDate(addDays(date, -1))}
            style={[styles.dayButton, isToday && styles.disabled]}
          >
            <Text style={styles.dayButtonText}>‹</Text>
          </Pressable>
          <Text style={styles.day}>{formatLongDay(`${date}T12:00:00+05:30`)}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next day"
            onPress={() => setDate(addDays(date, 1))}
            style={styles.dayButton}
          >
            <Text style={styles.dayButtonText}>›</Text>
          </Pressable>
        </View>
        <Segmented<Sort>
          options={[
            { value: 'earliest', label: 'Earliest' },
            { value: 'cheapest', label: 'Cheapest' },
          ]}
          value={sort}
          onChange={setSort}
        />
        <Muted>
          {seats} {seats === 1 ? 'seat' : 'seats'} · {rides.length} {rides.length === 1 ? 'ride' : 'rides'} found
        </Muted>
      </View>

      {query.isPending ? (
        <Loading label="Finding rides…" />
      ) : (
        <FlatList
          data={rides}
          keyExtractor={(ride) => ride.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={query.isRefetching} onRefresh={() => { void query.refetch(); }} tintColor={colors.primary} />
          }
          ListHeaderComponent={query.isError ? <ErrorBanner message={errorMessage(query.error)} /> : undefined}
          ItemSeparatorComponent={() => <View style={styles.gap} />}
          ListEmptyComponent={
            query.isError ? undefined : (
              <EmptyState
                title="No rides on this day"
                body={`Nothing is published for ${from.name} to ${to.name} on ${formatLongDay(`${date}T12:00:00+05:30`)} yet.`}
                action={
                  <>
                    <Button
                      label={`Try ${formatShortDay(`${addDays(date, 1)}T12:00:00+05:30`)}`}
                      onPress={() => setDate(addDays(date, 1))}
                    />
                    <Button label="Change search" variant="secondary" onPress={() => navigation.goBack()} />
                  </>
                }
              />
            )
          }
          renderItem={({ item }) => (
            <RideCard ride={item} onPress={() => navigation.navigate('RideDetails', { rideId: item.id })} />
          )}
          ListFooterComponent={
            rides.length > 0 ? (
              <Text style={styles.footer}>Departure times are shown in India Standard Time (IST).</Text>
            ) : undefined
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { padding: space.lg, gap: space.md, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  route: { fontSize: font.heading, fontWeight: '800', color: colors.ink },
  dayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayButtonText: { fontSize: 22, color: colors.ink },
  disabled: { opacity: 0.35 },
  day: { fontSize: font.body, fontWeight: '700', color: colors.ink },
  list: { padding: space.lg, paddingBottom: space.xxl, flexGrow: 1 },
  gap: { height: space.md },
  footer: { marginTop: space.lg, textAlign: 'center', color: colors.inkSoft, fontSize: font.small },
});
