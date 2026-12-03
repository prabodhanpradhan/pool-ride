import { useState } from 'react';
import { errorMessage } from '../../api/client';
import { authApi } from '../../api/endpoints';
import { useAuth } from '../../auth/AuthProvider';
import { Button, ErrorBanner, Field, InfoBanner, Muted, Screen, Title } from '../../components/ui';
import { PASSWORD_RULES, isStrongPassword } from '../../lib/password';
import { StyleSheet, Text } from 'react-native';
import { colors, font, space } from '../../theme';
import { View } from 'react-native';

export function AccountScreen() {
  const { acceptSession } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ currentPassword?: string; newPassword?: string; confirm?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setFormError(null);
    setDone(false);
    const next: typeof errors = {};
    if (!currentPassword) next.currentPassword = 'Enter your current password.';
    if (!isStrongPassword(newPassword)) next.newPassword = 'Use at least 8 characters with a letter and a number.';
    if (newPassword !== confirm) next.confirm = 'The new passwords do not match.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      // The server signs out every other device and returns a fresh session for this one.
      const auth = await authApi.changePassword(currentPassword, newPassword);
      await acceptSession(auth);
      setCurrentPassword('');
      setNewPassword('');
      setConfirm('');
      setDone(true);
    } catch (caught) {
      setFormError(errorMessage(caught, 'We could not change your password.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen>
      <Title>Change password</Title>
      <Muted>Changing your password signs you out of your other devices.</Muted>

      <ErrorBanner message={formError} />
      {done ? <InfoBanner tone="success" message="Your password is changed." /> : null}

      <Field
        label="Current password"
        value={currentPassword}
        onChangeText={setCurrentPassword}
        secureTextEntry
        textContentType="password"
        error={errors.currentPassword}
      />
      <Field
        label="New password"
        value={newPassword}
        onChangeText={setNewPassword}
        secureTextEntry
        textContentType="newPassword"
        error={errors.newPassword}
      />
      <View style={styles.rules}>
        {PASSWORD_RULES.map((rule) => (
          <Text key={rule.label} style={[styles.rule, rule.test(newPassword) && styles.ruleMet]}>
            {rule.test(newPassword) ? '✓ ' : '• '}
            {rule.label}
          </Text>
        ))}
      </View>
      <Field
        label="Confirm new password"
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        textContentType="newPassword"
        error={errors.confirm}
      />

      <Button label="Change password" onPress={submit} loading={submitting} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  rules: { gap: 2, marginTop: -space.xs },
  rule: { fontSize: font.small, color: colors.inkSoft },
  ruleMet: { color: colors.success },
});
