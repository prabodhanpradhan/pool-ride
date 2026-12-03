import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { errorMessage } from '../../api/client';
import { Button, Card, ErrorBanner, Field, Muted, Screen, Title } from '../../components/ui';
import { useAuth } from '../../auth/AuthProvider';
import { leaveAuthScreen } from '../../navigation/helpers';
import type { RootStackParamList } from '../../navigation/types';
import { colors, font, space } from '../../theme';

// Test accounts from the seed script. Only offered in development builds.
const DEMO_ACCOUNTS = [
  { label: 'Passenger', email: 'passenger@poolride.local', password: 'Demo@12345' },
  { label: 'Driver', email: 'driver@poolride.local', password: 'Demo@12345' },
];

export function LoginScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      leaveAuthScreen(navigation);
    } catch (caught) {
      setError(errorMessage(caught, 'We could not sign you in.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen>
      <Title>Log in</Title>
      <Muted>Welcome back. Sign in to book rides, publish your own and see your trips.</Muted>

      {__DEV__ ? (
        <Card style={styles.demo}>
          <Text style={styles.demoTitle}>Demo accounts</Text>
          <View style={styles.demoRow}>
            {DEMO_ACCOUNTS.map((account) => (
              <Pressable
                key={account.email}
                accessibilityRole="button"
                onPress={() => {
                  setEmail(account.email);
                  setPassword(account.password);
                  setError(null);
                }}
                style={styles.demoChip}
              >
                <Text style={styles.demoChipText}>{account.label}</Text>
              </Pressable>
            ))}
          </View>
          <Muted>Tap a demo account to fill in the form, then log in.</Muted>
        </Card>
      ) : null}

      <ErrorBanner message={error} />

      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        placeholder="you@example.com"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        textContentType="password"
        autoComplete="password"
        onSubmitEditing={submit}
      />

      <Button label="Log in" onPress={submit} loading={submitting} />

      <Pressable accessibilityRole="button" onPress={() => navigation.navigate('ForgotPassword')} hitSlop={8}>
        <Text style={styles.link}>Forgot your password?</Text>
      </Pressable>

      <View style={styles.footer}>
        <Muted>New to PoolRide?</Muted>
        <Pressable accessibilityRole="button" onPress={() => navigation.replace('Register')} hitSlop={8}>
          <Text style={styles.link}>Create an account</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  demo: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft, gap: space.sm },
  demoTitle: { fontSize: font.body, fontWeight: '700', color: colors.ink },
  demoRow: { flexDirection: 'row', gap: space.sm },
  demoChip: {
    flex: 1,
    minHeight: 40,
    borderRadius: 999,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoChipText: { fontWeight: '700', color: colors.ink },
  link: { color: colors.primary, fontWeight: '700', fontSize: font.body, textAlign: 'center' },
  footer: { alignItems: 'center', gap: space.xs, marginTop: space.lg },
});
