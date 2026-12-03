import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { colors } from '../theme';
import { AccountScreen } from '../screens/profile/AccountScreen';
import { HelpScreen } from '../screens/profile/HelpScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { VehicleFormScreen } from '../screens/profile/VehicleFormScreen';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { PublishScreen } from '../screens/publish/PublishScreen';
import { PublicProfileScreen } from '../screens/rides/PublicProfileScreen';
import { RideDetailsScreen } from '../screens/rides/RideDetailsScreen';
import { ResultsScreen } from '../screens/search/ResultsScreen';
import { SearchScreen } from '../screens/search/SearchScreen';
import { TripsScreen } from '../screens/trips/TripsScreen';
import type { RootStackParamList, TabParamList } from './types';

const Tabs = createBottomTabNavigator<TabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function MainTabs() {
  return (
    <Tabs.Navigator
      screenOptions={{
        headerTitleStyle: { fontWeight: '800', color: colors.ink },
        headerShadowVisible: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.inkSoft,
        tabBarLabelStyle: { fontWeight: '700', fontSize: 12 },
      }}
    >
      <Tabs.Screen name="Search" component={SearchScreen} options={{ title: 'PoolRide', tabBarLabel: 'Search' }} />
      <Tabs.Screen name="Publish" component={PublishScreen} options={{ title: 'Publish a ride', tabBarLabel: 'Publish' }} />
      <Tabs.Screen name="Trips" component={TripsScreen} options={{ title: 'Your trips', tabBarLabel: 'Trips' }} />
      <Tabs.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile', tabBarLabel: 'Profile' }} />
    </Tabs.Navigator>
  );
}

export function RootNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShadowVisible: false,
        headerTintColor: colors.ink,
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="Tabs" component={MainTabs} options={{ headerShown: false }} />
      <Stack.Screen name="Results" component={ResultsScreen} options={{ title: 'Rides' }} />
      <Stack.Screen name="RideDetails" component={RideDetailsScreen} options={{ title: 'Ride' }} />
      <Stack.Screen name="PublicProfile" component={PublicProfileScreen} options={{ title: 'Driver' }} />
      <Stack.Screen
        name="VehicleForm"
        component={VehicleFormScreen}
        options={({ route }) => ({ title: route.params?.vehicleId ? 'Edit car' : 'Add a car' })}
      />
      <Stack.Screen name="Account" component={AccountScreen} options={{ title: 'Password' }} />
      <Stack.Screen name="Help" component={HelpScreen} options={{ title: 'Help' }} />
      <Stack.Screen name="Login" component={LoginScreen} options={{ title: 'Log in', presentation: 'modal' }} />
      <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'Create account', presentation: 'modal' }} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ title: 'Reset password' }} />
    </Stack.Navigator>
  );
}
