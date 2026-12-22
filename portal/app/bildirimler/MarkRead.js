'use client';

import { useEffect } from 'react';
import { markNotificationsRead } from '../actions';

// Sayfa görüntülenince bildirimleri okundu işaretler (listede "yeni" vurgusu bu ziyaret boyunca kalır).
export default function MarkRead({ any }) {
  useEffect(() => { if (any) markNotificationsRead(); }, [any]);
  return null;
}
