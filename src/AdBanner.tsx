import React from 'react';
import {
  Platform,
  requireNativeComponent,
  StyleSheet,
  Text,
  UIManager,
  useWindowDimensions,
  View,
  type ViewProps,
} from 'react-native';

const manager = 'WAAdBanner';
const NativeBanner =
  Platform.OS === 'android' && UIManager.getViewManagerConfig(manager)
    ? requireNativeComponent<ViewProps>(manager)
    : null;

export function AdBanner() {
  const { width } = useWindowDimensions();
  if (!NativeBanner || width < 320) return null;

  return (
    <View style={styles.slot}>
      <Text style={styles.label}>{__DEV__ ? 'Test ad' : 'Advertisement'}</Text>
      <NativeBanner style={styles.banner} />
    </View>
  );
}

const styles = StyleSheet.create({
  slot: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#cad7d4',
    paddingVertical: 5,
  },
  label: {
    color: '#566763',
    fontSize: 11,
    marginBottom: 2,
  },
  banner: { width: 320, height: 50 },
});
