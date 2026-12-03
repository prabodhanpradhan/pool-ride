import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { errorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { Button, ErrorBanner, Field, Muted, Screen, Title } from '../../components/ui';
import { leaveAuthScreen } from '../../navigation/helpers';
import type { RootStackParamList } from '../../navigation/types';
import { PASSWORD_RULES, isStrongPassword } from '../../lib/password';
import { colors, font, space } from '../../theme';

const PHONE_PATTERN = /^(?:\+?91)?[6-9]\d{9}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Errors = Partial<Record<'fullName' | 'email' | 'phone' | 'password', string>>;

export function RegisterScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function validate(): Errors {
    const next: Errors = {};
    if (fullName.trim().length < 2) next.fullName = 'Enter your full name.';
    if (!EMAIL_PATTERN.test(email.trim())) next.email = 'Enter a valid email address.';
    if (phone.trim() && !PHONE_PATTERN.test(phone.replace(/[\s\-()]/g, ''))) {
      next.phone = 'Enter a valid 10-digit Indian mobile number.';
    }
    if (!isStrongPassword(password)) next.password = 'Use at least 8 characters with a letter and a number.';
    return next;
  }

  async function submit() {
    setFormError(null);
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
      });
      leaveAuthScreen(navigation);
    } catch (caught) {
      setFormError(errorMessage(caught, 'We could not create your account.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen>
      <Title>Create your account</Title>
      <Muted>Join PoolRide to book seats, publish rides and share the cost of travel.</Muted>

      <ErrorBanner message={formError} />

      <Field
        label="Full name"
        value={fullName}
        onChangeText={setFullName}
        autoCapitalize="words"
        textContentType="name"
        error={errors.fullName}
      />
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        textContentType="emailAddress"
        error={errors.email}
      />
      <Field
        label="Mobile number (optional)"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        placeholder="+91 98765 43210"
        error={errors.phone}
        hint="Drivers and passengers see it only after a booking is confirmed."
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        textContentType="newPassword"
        error={errors.password}
      />
      <View style={styles.rules}>
        {PASSWORD_RULES.map((rule) => {
          const met = rule.test(password);
          return (
            <Text key={rule.label} style={[styles.rule, met && styles.ruleMet]}>
              {met ? '✓ ' : '• '}
              {rule.label}
            </Text>
          );
        })}
      </View>

      <Button label="Create account" onPress={submit} loading={submitting} />

      <View style={styles.footer}>
        <Muted>Already have an account?</Muted>
        <Pressable accessibilityRole="button" onPress={() => navigation.replace('Login')} hitSlop={8}>
          <Text style={styles.link}>Log in</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  rules: { gap: 2, marginTop: -space.xs },
  rule: { fontSize: font.small, color: colors.inkSoft },
  ruleMet: { color: colors.success },
  link: { color: colors.primary, fontWeight: '700', fontSize: font.body },
  footer: { alignItems: 'center', gap: space.xs, marginTop: space.lg },
});
