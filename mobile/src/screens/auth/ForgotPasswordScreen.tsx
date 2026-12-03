import { useState } from 'react';
import { errorMessage } from '../../api/client';
import { authApi } from '../../api/endpoints';
import { Button, ErrorBanner, Field, InfoBanner, Muted, Screen, Title } from '../../components/ui';

export function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    setError(null);
    if (!email.trim()) {
      setError('Enter the email you signed up with.');
      return;
    }
    setSubmitting(true);
    try {
      await authApi.forgotPassword(email.trim());
      setSent(true);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen>
      <Title>Forgot your password?</Title>
      <Muted>
        Enter your email and we will send a reset link. Open the link on your computer or phone's browser to choose a new
        password, then log in here.
      </Muted>

      <ErrorBanner message={error} />

      {sent ? (
        <InfoBanner
          tone="success"
          message="If an account exists for that email, a reset link is on its way. Check your inbox and spam folder."
        />
      ) : (
        <>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            textContentType="emailAddress"
          />
          <Button label="Send reset link" onPress={submit} loading={submitting} />
        </>
      )}
    </Screen>
  );
}
