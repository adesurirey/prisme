/**
 * The jest stand-in for react-native-webview (issue #229): a host View
 * carrying every WebView prop, so tests read the loaded `source` and
 * fire the native side's events (`load`, `error`, `httpError`) and the
 * link decision (`onShouldStartLoadWithRequest`) themselves. Wired in
 * package.json's moduleNameMapper.
 */

import { View, type ViewProps } from 'react-native';

export function WebView(props: ViewProps) {
  return <View testID="webview" {...props} />;
}

export default WebView;
