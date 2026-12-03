import type { NavigationProp, ParamListBase } from '@react-navigation/native';

/** After signing in, return to the screen that opened the sign-in form, or to the main tabs. */
export function leaveAuthScreen(navigation: NavigationProp<ParamListBase>) {
  if (navigation.canGoBack()) {
    navigation.goBack();
  } else {
    navigation.navigate('Tabs');
  }
}
