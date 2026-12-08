/**
 * The Classement route (issue #195): pushed from the drawer tile, the
 * native edge-swipe and the Android back pop it. The page is the live
 * web page in a WebView under the app's chrome (issue #229).
 */

import { StaticPage } from '@/screens/static-page';

export default function ClassementRoute() {
  return <StaticPage route="/classement" />;
}
