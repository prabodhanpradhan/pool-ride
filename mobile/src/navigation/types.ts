import type { NavigatorScreenParams } from '@react-navigation/native';
import type { SearchPoint } from '../lib/search';

export type TabParamList = {
  Search: undefined;
  Publish: undefined;
  Trips: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  Results: { from: SearchPoint; to: SearchPoint; date: string; seats: number };
  RideDetails: { rideId: string };
  PublicProfile: { userId: string; name?: string };
  VehicleForm: { vehicleId?: string } | undefined;
  Account: undefined;
  Help: undefined;
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
