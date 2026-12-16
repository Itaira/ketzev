import { reloadAppAsync } from 'expo';
import { I18nManager } from 'react-native';

import type { Lang } from '@/domain/types';
import { actions } from '@/state/store';

/**
 * Switches the app language. Text changes at once. When the writing direction
 * changes too (English ↔ Hebrew) the app reloads itself so the whole layout
 * mirrors straight away, with no manual restart.
 */
export async function applyLanguage(lang: Lang) {
  const wantRTL = lang === 'he';
  actions.setProfile({ lang });
  I18nManager.allowRTL(wantRTL);
  I18nManager.forceRTL(wantRTL);
  if (I18nManager.isRTL !== wantRTL) {
    try {
      await reloadAppAsync('Language changed');
    } catch {
      // The new direction applies on the next launch.
    }
  }
}
