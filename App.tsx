import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  BackHandler,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  ToastAndroid,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  autoReply,
  type AdConsent,
  type Dashboard,
  type Mode,
  type Rule,
} from './src/autoReply';
import { AdBanner } from './src/AdBanner';
import { Icon, type IconName } from './src/Icon';
import { NotificationAccessSheet } from './src/NotificationAccessSheet';
import { supportPaymentUrl } from './src/support';
import { RuleOptions, chatScopeLabels } from './src/RuleOptions';

const exitBackWindowMs = 2000;
const sections = ['Rules', 'History', 'Settings'] as const;
const sectionIcons = {
  Rules: 'rules',
  History: 'history',
  Settings: 'settings',
} as const;
const modes: { value: Mode; label: string }[] = [
  { value: 'exact', label: 'Exact' },
  { value: 'contains', label: 'Contains' },
  { value: 'regex', label: 'Regex' },
];
const newRule: Rule = {
  id: '',
  mode: 'exact',
  trigger: '',
  reply: '',
  enabled: true,
  chatScope: 'direct',
  senderName: '',
  groupName: '',
  startTime: '',
  endTime: '',
  useVariables: false,
};

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.page}>
        <StatusBar barStyle="light-content" />
        <DashboardScreen />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function DashboardScreen() {
  const [section, setSection] = useState<(typeof sections)[number]>('Rules');
  const [data, setData] = useState<Dashboard>();
  const [draft, setDraft] = useState<Rule>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showAccessSheet, setShowAccessSheet] = useState<boolean>();
  const [adConsent, setAdConsent] = useState<AdConsent>();
  const [openingAdPrivacy, setOpeningAdPrivacy] = useState(false);

  const checkedStartupAccess = useRef(false);
  const lastExitPress = useRef<number | undefined>(undefined);
  const canGoBack = draft !== undefined || section !== 'Rules';
  const goBack = useCallback(() => {
    if (!canGoBack) return false;
    if (busy) return true;

    setDraft(undefined);
    setSection('Rules');
    return true;
  }, [busy, canGoBack]);

  useEffect(() => {
    lastExitPress.current = undefined;
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (goBack()) return true;

        const now = Date.now();
        const lastPress = lastExitPress.current;
        if (lastPress !== undefined && now - lastPress < exitBackWindowMs) {
          lastExitPress.current = undefined;
          BackHandler.exitApp();
        } else {
          lastExitPress.current = now;
          ToastAndroid.show('Press back again to exit', ToastAndroid.SHORT);
        }
        return true;
      },
    );
    return () => subscription.remove();
  }, [goBack]);

  const refresh = useCallback(async () => {
    if (!autoReply) {
      setError('Open this project in the Android app.');
      return;
    }
    if (typeof autoReply.saveRuleV3 !== 'function') {
      setError('Install the latest Android build to edit Phase 3 rules.');
      return;
    }
    try {
      setData(await autoReply.dashboard());
      setError('');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load the dashboard.',
      );
    }
  }, []);

  useEffect(() => {
    refresh();
    const subscription = AppState.addEventListener('change', state => {
      lastExitPress.current = undefined;
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  async function changeRule(operation: () => Promise<void>) {
    setBusy(true);
    try {
      await operation();
      setDraft(undefined);
      await refresh();
    } catch (err) {
      Alert.alert(
        'Rule could not be saved',
        err instanceof Error ? err.message : 'Try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function openSupportPayment() {
    if (!supportPaymentUrl) return;
    try {
      await Linking.openURL(supportPaymentUrl);
    } catch {
      Alert.alert('Could not open UPI', 'Try again with a UPI app installed.');
    }
  }

  const openSettings = useCallback(async () => {
    try {
      await Linking.sendIntent(
        'android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS',
      );
    } catch {
      Alert.alert(
        'Notification access',
        'Open Android Settings and search for Notification access.',
      );
    }
  }, []);

  const notificationAccess = data?.notificationAccess;
  useEffect(() => {
    if (
      Platform.OS !== 'android' ||
      checkedStartupAccess.current ||
      notificationAccess === undefined
    ) {
      return;
    }

    checkedStartupAccess.current = true;
    setShowAccessSheet(!notificationAccess);
  }, [notificationAccess]);

  useEffect(() => {
    if (showAccessSheet !== false || !autoReply?.prepareAds) return;
    const request = autoReply.prepareAds();
    let cancelled = false;
    request.then(
      consent => {
        if (!cancelled) setAdConsent(consent);
      },
      () => {
        if (!cancelled) setAdConsent(undefined);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [showAccessSheet]);

  async function openAdPrivacy() {
    if (!autoReply?.showAdPrivacyOptions || openingAdPrivacy) return;
    setOpeningAdPrivacy(true);
    try {
      setAdConsent(await autoReply.showAdPrivacyOptions());
    } catch {
      Alert.alert(
        'Ad privacy',
        'Could not open ad privacy options. Try again.',
      );
    } finally {
      setOpeningAdPrivacy(false);
    }
  }

  return (
    <View style={styles.screen}>
      <View style={styles.hero}>
        {canGoBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back to rules"
            accessibilityState={{ disabled: busy }}
            disabled={busy}
            onPress={goBack}
            style={({ pressed }) => [
              styles.backSlot,
              styles.back,
              (busy || pressed) && styles.disabled,
            ]}
          >
            <Icon name="back" color="#ffffff" size={20} />
          </Pressable>
        ) : (
          <View style={[styles.backSlot, styles.brandIcon]}>
            <Icon name="chat" color="#b6f0db" size={20} />
          </View>
        )}
        <View style={styles.heroCopy}>
          <Text style={styles.title} accessibilityRole="header">
            WA Auto Reply
          </Text>
          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusDot,
                data?.notificationAccess ? styles.online : styles.offline,
              ]}
            />
            <Text style={styles.heroDetail}>
              {!data
                ? 'WhatsApp & WhatsApp Business'
                : data.notificationAccess
                  ? 'Notification access enabled'
                  : 'Notification access needed'}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.tabs} accessibilityRole="tablist">
        {sections.map(item => (
          <Button
            key={item}
            label={item}
            icon={sectionIcons[item]}
            selected={section === item}
            tab
            disabled={busy}
            onPress={() => {
              setSection(item);
              setDraft(undefined);
              refresh();
            }}
          />
        ))}
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : null}
        {!data && !error ? (
          <Text style={styles.body}>Loading rules…</Text>
        ) : null}
        {data && section === 'Rules' && (
          <>
            {!data.notificationAccess && (
              <Button
                label="Enable notification access"
                icon="bell"
                onPress={openSettings}
              />
            )}
            {draft ? (
              <View style={styles.card}>
                <Text style={styles.heading}>
                  {draft.id ? 'Edit rule' : 'New rule'}
                </Text>
                <View style={styles.row}>
                  {modes.map(mode => (
                    <Button
                      key={mode.value}
                      label={mode.label}
                      selected={draft.mode === mode.value}
                      disabled={busy}
                      onPress={() => setDraft({ ...draft, mode: mode.value })}
                    />
                  ))}
                </View>
                <Text style={styles.body}>Incoming message</Text>
                <TextInput
                  accessibilityLabel="Incoming message"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!busy}
                  onChangeText={trigger => setDraft({ ...draft, trigger })}
                  value={draft.trigger}
                  maxLength={500}
                  style={styles.input}
                />
                {draft.mode === 'regex' && (
                  <Text style={styles.body}>
                    Use RE2 syntax. Add ^ and $ to match the whole message.
                  </Text>
                )}
                <Text style={styles.body}>Reply</Text>
                <TextInput
                  accessibilityLabel="Reply"
                  editable={!busy}
                  multiline
                  onChangeText={reply => setDraft({ ...draft, reply })}
                  value={draft.reply}
                  maxLength={2000}
                  style={styles.input}
                />
                <RuleOptions rule={draft} disabled={busy} onChange={setDraft} />
                <View style={styles.row}>
                  <Text style={styles.body}>Enabled</Text>
                  <Switch
                    accessibilityLabel="Rule enabled"
                    disabled={busy}
                    onValueChange={enabled => setDraft({ ...draft, enabled })}
                    value={draft.enabled}
                  />
                </View>
                <View style={styles.row}>
                  <Button
                    label="Save rule"
                    icon="save"
                    selected
                    disabled={
                      busy || !draft.trigger.trim() || !draft.reply.trim()
                    }
                    onPress={() => {
                      if (autoReply) {
                        const native = autoReply;
                        changeRule(() => native.saveRuleV3(draft));
                      }
                    }}
                  />
                  <Button
                    label="Cancel"
                    disabled={busy}
                    onPress={() => setDraft(undefined)}
                  />
                </View>
              </View>
            ) : (
              <>
                <View style={styles.sectionBar}>
                  <View style={styles.sectionText}>
                    <Text
                      style={styles.sectionTitle}
                      accessibilityRole="header"
                    >
                      Reply rules
                    </Text>
                    <Text style={styles.muted}>
                      {data.rules.filter(rule => rule.enabled).length} enabled
                    </Text>
                  </View>
                  <Button
                    label="Add rule"
                    icon="add"
                    selected
                    onPress={() => setDraft({ ...newRule })}
                  />
                </View>
                {data.rules.length === 0 && (
                  <View style={styles.card}>
                    <Text style={styles.heading}>No rules yet</Text>
                    <Text style={styles.body}>
                      Add a rule to choose which messages get a reply.
                    </Text>
                  </View>
                )}
                {data.rules.length > 0 && (
                  <View style={styles.ruleList}>
                    {data.rules.map((rule, index) => (
                      <View
                        key={rule.id}
                        style={[
                          styles.ruleRow,
                          index > 0 && styles.ruleDivider,
                        ]}
                      >
                        <View style={styles.sectionBar}>
                          <Text style={[styles.heading, styles.sectionText]}>
                            {rule.trigger}
                          </Text>
                          <Text
                            style={[
                              styles.pill,
                              rule.enabled && styles.pillActive,
                            ]}
                          >
                            {rule.enabled ? 'Enabled' : 'Paused'}
                          </Text>
                        </View>
                        <View style={styles.replyPreview}>
                          <Text style={styles.body}>{rule.reply}</Text>
                        </View>
                        <Text style={styles.muted}>
                          #{rule.id} ·{' '}
                          {modes.find(mode => mode.value === rule.mode)?.label}{' '}
                          · {chatScopeLabels[rule.chatScope]}
                          {rule.groupName ? ` · ${rule.groupName}` : ''}
                          {rule.senderName ? ` · From ${rule.senderName}` : ''}
                          {rule.startTime
                            ? ` · ${rule.startTime}–${rule.endTime} daily`
                            : ''}
                        </Text>
                        <View style={styles.ruleActions}>
                          <Button
                            label="Edit"
                            plain
                            icon="edit"
                            disabled={busy}
                            onPress={() => setDraft(rule)}
                          />
                          <Button
                            label="Delete"
                            icon="delete"
                            destructive
                            plain
                            disabled={busy}
                            onPress={() =>
                              Alert.alert('Delete rule?', rule.trigger, [
                                { text: 'Cancel', style: 'cancel' },
                                {
                                  text: 'Delete',
                                  style: 'destructive',
                                  onPress: () => {
                                    if (autoReply) {
                                      const native = autoReply;
                                      changeRule(() =>
                                        native.deleteRule(rule.id),
                                      );
                                    }
                                  },
                                },
                              ])
                            }
                          />
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </>
            )}
          </>
        )}
        {data && section === 'History' && (
          <>
            <View style={styles.sectionBar}>
              <Text style={styles.sectionTitle} accessibilityRole="header">
                Reply history
              </Text>
              <Button label="Refresh" icon="refresh" onPress={refresh} />
            </View>
            {data.history.length === 0 && (
              <View style={styles.card}>
                <Text style={styles.heading}>No replies yet</Text>
                <Text style={styles.body}>
                  Dispatched replies will appear here.
                </Text>
              </View>
            )}
            {data.history.map(record => (
              <View key={record.id} style={styles.card}>
                <Text style={styles.heading}>
                  {record.packageName === 'com.whatsapp.w4b'
                    ? 'WhatsApp Business'
                    : 'WhatsApp'}
                </Text>
                <Text style={styles.body}>
                  Rule #{record.ruleId} · Reply dispatched
                </Text>
                <Text style={styles.body}>
                  {new Date(record.timestamp).toLocaleString()}
                </Text>
              </View>
            ))}
          </>
        )}
        {data && section === 'Settings' && (
          <View style={styles.card}>
            <Text style={styles.heading}>
              Notification access{' '}
              {data.notificationAccess ? 'enabled' : 'disabled'}
            </Text>
            <Button
              label="Open Android settings"
              icon="settings"
              onPress={openSettings}
            />
            {adConsent?.needsPrivacyOptions && (
              <Button
                label="Ad privacy options"
                icon="privacy"
                onPress={openAdPrivacy}
                disabled={openingAdPrivacy}
              />
            )}
            <Text style={styles.body}>
              Rules and reply history are stored on this device.
            </Text>
            {data.telemetryAvailable && (
              <Text style={styles.muted}>
                Firebase collects usage analytics, approximate city, and crash
                reports. WhatsApp message content stays on this device.
              </Text>
            )}
          </View>
        )}
        {/* {section === 'Settings' &&
          Platform.OS === 'android' &&
          supportPaymentUrl && (
            <View style={styles.card}>
              <Text style={styles.heading}>Support development</Text>
              <Text style={styles.body}>
                Optional tip. All app features remain free. Your UPI app opens
                so you can choose the amount and confirm the payment.
              </Text>
              <Button
                label="Buy me a coffee"
                icon="coffee"
                selected
                onPress={openSupportPayment}
              />
            </View>
          )} */}
      </ScrollView>
      {/* {data && !draft && section === 'Rules' && adConsent?.canRequestAds && (
        <AdBanner />
      )} */}
      <NotificationAccessSheet
        visible={showAccessSheet === true && notificationAccess === false}
        onDismiss={() => setShowAccessSheet(false)}
        onOpenSettings={() => {
          setShowAccessSheet(false);
          openSettings();
        }}
      />
    </View>
  );
}

function Button({
  label,
  onPress,
  selected,
  disabled,
  tab,
  destructive,
  plain,
  icon,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  tab?: boolean;
  destructive?: boolean;
  plain?: boolean;
  icon?: IconName;
}) {
  const foreground = destructive
    ? '#842e27'
    : selected && !tab
      ? '#ffffff'
      : '#123b30';
  return (
    <Pressable
      accessibilityRole={tab ? 'tab' : 'button'}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        tab && styles.tab,
        selected && (tab ? styles.tabSelected : styles.selected),
        destructive && styles.destructive,
        plain && styles.plainButton,
        (disabled || pressed) && styles.disabled,
      ]}
    >
      {icon && <Icon name={icon} color={foreground} size={16} />}
      <Text style={[styles.buttonText, { color: foreground }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#123b32' },
  screen: { flex: 1, backgroundColor: '#e8efeb' },
  hero: {
    backgroundColor: '#123b32',
    paddingHorizontal: 16,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  heroCopy: { flexShrink: 1, minWidth: 0, gap: 2 },
  backSlot: { width: 44, height: 44 },
  back: { alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  brandIcon: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#205346',
    borderRadius: 8,
  },
  title: { fontSize: 19, fontWeight: '700', color: '#ffffff' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  online: { backgroundColor: '#74e5b4' },
  offline: { backgroundColor: '#ffc784' },
  heroDetail: { flexShrink: 1, color: '#c1dcd2', fontSize: 12 },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#cad9d2',
  },
  tab: {
    flex: 1,
    paddingHorizontal: 4,
    gap: 4,
    backgroundColor: 'transparent',
    borderRadius: 0,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabSelected: { borderBottomColor: '#09634d' },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 22,
    gap: 12,
  },
  sectionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionText: { flex: 1, minWidth: 0 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: '#102b28' },
  heading: { fontSize: 15, fontWeight: '700', color: '#102b28' },
  body: { fontSize: 14, lineHeight: 20, color: '#304941' },
  muted: { fontSize: 12, lineHeight: 18, color: '#48605a' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  card: {
    backgroundColor: '#ffffff',
    padding: 14,
    borderRadius: 12,
    borderColor: '#d3e1da',
    borderWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  ruleList: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderColor: '#d3e1da',
    borderWidth: StyleSheet.hairlineWidth,
  },
  ruleRow: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4, gap: 7 },
  ruleDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#d3e1da',
  },
  ruleActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 6,
  },
  replyPreview: {
    backgroundColor: '#f1f7f4',
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  pill: {
    backgroundColor: '#eef1ef',
    color: '#4a5d56',
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 2,
    fontSize: 11,
    fontWeight: '600',
  },
  pillActive: { color: '#075a44', backgroundColor: '#d8f0e4' },
  button: {
    backgroundColor: '#e6efe9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  buttonText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    flexShrink: 1,
  },
  selected: { backgroundColor: '#09634d' },
  destructive: { backgroundColor: '#fbefec' },
  plainButton: { backgroundColor: 'transparent' },
  disabled: { opacity: 0.55 },
  input: {
    fontSize: 14,
    minHeight: 44,
    borderColor: '#afc3b9',
    borderWidth: 1,
    borderRadius: 8,
    backgroundColor: '#f7faf8',
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: '#102b28',
  },
  error: { color: '#842e27', fontSize: 13 },
});
