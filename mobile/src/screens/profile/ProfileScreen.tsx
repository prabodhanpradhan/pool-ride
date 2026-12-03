import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { errorMessage } from '../../api/client';
import { usersApi, vehiclesApi, type User } from '../../api/endpoints';
import { useAuth } from '../../auth/AuthProvider';
import { SignInPrompt } from '../../components/SignInPrompt';
import { Avatar, Button, Card, Divider, ErrorBanner, Field, Heading, InfoBanner, Loading, Muted, Section, Title } from '../../components/ui';
import { firstName, formatMonthYear, formatPhone, initials } from '../../lib/format';
import type { RootStackParamList } from '../../navigation/types';
import { colors, font, space } from '../../theme';

const PHONE_PATTERN = /^(?:\+?91)?[6-9]\d{9}$/;

export function ProfileScreen() {
  const { status } = useAuth();
  if (status !== 'signedIn') return <SignInPrompt what="Your profile" />;
  return <ProfileContent />;
}

function ProfileContent() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, setUser, logout } = useAuth();
  const queryClient = useQueryClient();
  const vehiclesQuery = useQuery({ queryKey: ['vehicles'], queryFn: () => vehiclesApi.listMine() });
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  if (!user) return <Loading />;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Card style={styles.header}>
        <Avatar label={initials(user.fullName)} size={72} />
        <Title>{user.fullName}</Title>
        <Muted>{user.email}</Muted>
        <Muted>
          {user.phone ? formatPhone(user.phone) : 'No mobile number yet'} · member since {formatMonthYear(user.createdAt)}
        </Muted>
        {user.role === 'admin' ? <Muted>Admin accounts manage PoolRide from the website.</Muted> : null}
      </Card>

      {saved ? <InfoBanner tone="success" message="Your profile is saved." /> : null}

      <Section
        title="About you"
        action={
          <Pressable accessibilityRole="button" onPress={() => { setSaved(false); setEditing((value) => !value); }}>
            <Text style={styles.link}>{editing ? 'Cancel' : 'Edit'}</Text>
          </Pressable>
        }
      >
        {editing ? (
          <EditProfile
            user={user}
            onSaved={(next) => {
              setUser(next);
              setEditing(false);
              setSaved(true);
            }}
          />
        ) : (
          <Card>
            <Text style={styles.bio}>{user.bio?.trim() ? user.bio : `Tell passengers a little about ${firstName(user.fullName)}.`}</Text>
          </Card>
        )}
      </Section>

      <Section
        title="Your cars"
        action={
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate('VehicleForm')}>
            <Text style={styles.link}>+ Add</Text>
          </Pressable>
        }
      >
        {vehiclesQuery.isPending ? <Loading /> : null}
        {vehiclesQuery.isError ? <ErrorBanner message={errorMessage(vehiclesQuery.error)} /> : null}
        {vehiclesQuery.data && vehiclesQuery.data.vehicles.length === 0 ? (
          <Card>
            <Muted>Add the car you drive so passengers know what to look for.</Muted>
          </Card>
        ) : null}
        {(vehiclesQuery.data?.vehicles ?? []).map((vehicle) => (
          <Pressable
            key={vehicle.id}
            accessibilityRole="button"
            onPress={() => navigation.navigate('VehicleForm', { vehicleId: vehicle.id })}
          >
            <Card>
              <Heading>
                {vehicle.make} {vehicle.model} {vehicle.year}
              </Heading>
              <Muted>
                {vehicle.color} · {vehicle.plateNumber} · {vehicle.seatCapacity} seats
                {vehicle.hasAc ? ' · AC' : ''}
              </Muted>
            </Card>
          </Pressable>
        ))}
      </Section>

      <Section title="Account">
        <Card>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Account')} style={styles.row}>
            <Text style={styles.rowText}>Change password</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
          <Divider />
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Help')} style={styles.row}>
            <Text style={styles.rowText}>Help and FAQs</Text>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        </Card>
      </Section>

      <LogoutButton onLogout={logout} />
    </ScrollView>
  );
}

function LogoutButton({ onLogout }: { onLogout: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      label="Log out"
      variant="secondary"
      loading={busy}
      onPress={async () => {
        setBusy(true);
        await onLogout();
        setBusy(false);
      }}
    />
  );
}

function EditProfile({ user, onSaved }: { user: User; onSaved: (user: User) => void }) {
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone ? formatPhone(user.phone) : '');
  const [bio, setBio] = useState(user.bio ?? '');
  const [errors, setErrors] = useState<{ fullName?: string; phone?: string }>({});
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () =>
      usersApi.updateMe({
        fullName: fullName.trim(),
        phone: phone.trim() ? phone.replace(/[\s\-()]/g, '') : null,
        bio: bio.trim() ? bio.trim() : null,
      }),
    onSuccess: (next) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      onSaved(next);
    },
  });

  function submit() {
    const next: typeof errors = {};
    if (fullName.trim().length < 2) next.fullName = 'Enter your full name.';
    if (phone.trim() && !PHONE_PATTERN.test(phone.replace(/[\s\-()]/g, ''))) {
      next.phone = 'Enter a valid 10-digit Indian mobile number.';
    }
    setErrors(next);
    if (Object.keys(next).length === 0) mutation.mutate();
  }

  return (
    <Card>
      <ErrorBanner message={mutation.isError ? errorMessage(mutation.error) : null} />
      <Field label="Full name" value={fullName} onChangeText={setFullName} autoCapitalize="words" error={errors.fullName} />
      <Field
        label="Mobile number"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        placeholder="+91 98765 43210"
        error={errors.phone}
        hint="Shared only with confirmed passengers and drivers."
      />
      <Field
        label="About you"
        value={bio}
        onChangeText={setBio}
        multiline
        placeholder="Your commute, music taste, how you like to travel…"
        style={styles.bioInput}
      />
      <Button label="Save changes" onPress={submit} loading={mutation.isPending} />
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, paddingBottom: space.xxl, gap: space.lg },
  header: { alignItems: 'center', gap: space.xs, paddingVertical: space.xl },
  link: { color: colors.primary, fontWeight: '700', fontSize: font.body },
  bio: { fontSize: font.body, color: colors.ink, lineHeight: 21 },
  bioInput: { minHeight: 90, paddingTop: space.sm, textAlignVertical: 'top' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.sm },
  rowText: { fontSize: font.body, fontWeight: '600', color: colors.ink },
  chevron: { fontSize: 22, color: colors.inkSoft },
});
