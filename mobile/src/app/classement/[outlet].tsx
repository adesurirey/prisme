/**
 * An Outlet's route (issue #229): `/classement/<outlet id>`, pushed from
 * its row in the Classement directory; the native edge-swipe and the
 * Android back pop it.
 */

import { useLocalSearchParams } from 'expo-router';

import { OutletPage } from '@/screens/classement/OutletPage';

export default function OutletRoute() {
  const { outlet } = useLocalSearchParams<{ outlet: string }>();
  return <OutletPage outletId={outlet} />;
}
