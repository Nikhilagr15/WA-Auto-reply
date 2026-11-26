import { Icon } from './Icon';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Props = {
  visible: boolean;
  onDismiss: () => void;
  onOpenSettings: () => void;
};

export function NotificationAccessSheet({
  visible,
  onDismiss,
  onOpenSettings,
}: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onDismiss}
    >
      <SafeAreaView
        style={styles.backdrop}
        edges={['top', 'bottom', 'left', 'right']}
      >
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.permissionIcon}>
            <Icon name="bell" color="#09634d" size={24} />
          </View>
          <Text style={styles.title} accessibilityRole="header">
            Enable notification access
          </Text>
          <Text style={styles.body}>
            WA Auto Reply needs access to WhatsApp notifications to check for
            matching rules and send replies. Your messages stay on this device.
          </Text>
          <View style={styles.steps}>
            <Text style={styles.stepsLabel}>In Android Settings</Text>
            <Text style={styles.body}>
              Select WA Auto Reply and turn on notification access.
            </Text>
          </View>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={onOpenSettings}
              style={({ pressed }) => [
                styles.button,
                styles.primary,
                pressed && styles.primaryPressed,
              ]}
            >
              <Text style={styles.primaryText}>Open settings</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onDismiss}
              style={({ pressed }) => [
                styles.button,
                pressed && styles.secondaryPressed,
              ]}
            >
              <Text style={styles.secondaryText}>Later</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    backgroundColor: 'rgba(9, 31, 27, 0.64)',
  },
  sheet: {
    width: '100%',
    maxWidth: 520,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    backgroundColor: '#ffffff',
    padding: 16,
    gap: 10,
  },
  permissionIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#e8f5ee',
  },
  title: {
    color: '#102b28',
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  body: { color: '#304941', fontSize: 14, lineHeight: 20 },
  steps: { borderRadius: 8, backgroundColor: '#e8f5ee', padding: 8, gap: 3 },
  stepsLabel: {
    color: '#075a44',
    fontSize: 14,
    fontWeight: '700',
  },
  actions: { marginTop: 4, gap: 4 },
  button: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    padding: 10,
  },
  primary: { backgroundColor: '#09634d' },
  primaryPressed: { backgroundColor: '#07513f' },
  primaryText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryPressed: { backgroundColor: '#e3ece7' },
  secondaryText: {
    color: '#123b30',
    fontSize: 14,
    fontWeight: '700',
  },
});
