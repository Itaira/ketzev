import { router } from 'expo-router';
import { Alert, Linking } from 'react-native';

import { makeT } from '@/i18n';
import { getState, resolveLang } from '@/state/store';

import { locationPermission, requestLocation } from './tracker';

/**
 * Called from every Start control. Location is asked for here, at the first tap on
 * Start, and only "While Using the App". A session id starts that planned session
 * as a guided run; no id starts a free run.
 */
export async function beginRun(sessionId?: string) {
  const t = makeT(resolveLang(getState().profile));
  let status = await locationPermission();
  if (status === 'undetermined') status = (await requestLocation()) ? 'granted' : 'denied';
  if (status !== 'granted') {
    Alert.alert(t('appName'), t('gpsDenied'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('openSettings'), onPress: () => Linking.openSettings() },
    ]);
    return;
  }
  router.push(sessionId ? { pathname: '/live', params: { sessionId } } : '/live');
}
