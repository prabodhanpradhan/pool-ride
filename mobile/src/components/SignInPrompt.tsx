import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { Button, EmptyState, Screen } from './ui';

/** Shown in place of a screen that needs an account (publish, trips, profile). */
export function SignInPrompt({ what }: { what: string }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return (
    <Screen scroll={false}>
      <EmptyState
        title="Sign in to continue"
        body={`${what} needs a PoolRide account. It only takes a minute to sign in or create one.`}
        action={
          <>
            <Button label="Sign in" onPress={() => navigation.navigate('Login')} />
            <Button label="Create an account" variant="secondary" onPress={() => navigation.navigate('Register')} />
          </>
        }
      />
    </Screen>
  );
}
