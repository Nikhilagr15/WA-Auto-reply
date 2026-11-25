import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  AppState,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  autoReply,
  type Dashboard,
  type Mode,
  type Rule,
} from './src/autoReply';
import { RuleOptions, chatScopeLabels } from './src/RuleOptions';

const sections = ['Rules', 'History', 'Settings'] as const;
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

  async function openSettings() {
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
  }

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>WA Auto Reply</Text>
      <View style={styles.row}>
        {sections.map(item => (
          <Button
            key={item}
            label={item}
            selected={section === item}
            disabled={busy}
            onPress={() => {
              setSection(item);
              setDraft(undefined);
              refresh();
            }}
          />
        ))}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {!data && !error ? <Text style={styles.body}>Loading rules…</Text> : null}
      {data && section === 'Rules' && (
        <>
          {!data.notificationAccess && (
            <Button label="Enable notification access" onPress={openSettings} />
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
              <Button
                label="Add rule"
                selected
                onPress={() => setDraft({ ...newRule })}
              />
              <Text style={styles.body}>
                The first enabled matching rule sends the reply.
              </Text>
              {data.rules.length === 0 && (
                <Text style={styles.body}>No rules yet.</Text>
              )}
              {data.rules.map(rule => (
                <View key={rule.id} style={styles.card}>
                  <Text style={styles.heading}>{rule.trigger}</Text>
                  <Text style={styles.body}>
                    #{rule.id} · {rule.mode} ·{' '}
                    {rule.enabled ? 'Enabled' : 'Disabled'}
                  </Text>
                  <Text style={styles.body}>{rule.reply}</Text>
                  <Text style={styles.body}>
                    {chatScopeLabels[rule.chatScope]}
                    {rule.groupName ? ` · ${rule.groupName}` : ''}
                    {rule.senderName ? ` · From ${rule.senderName}` : ''}
                    {rule.startTime
                      ? ` · ${rule.startTime}–${rule.endTime} daily`
                      : ''}
                  </Text>
                  <View style={styles.row}>
                    <Button
                      label="Edit"
                      disabled={busy}
                      onPress={() => setDraft(rule)}
                    />
                    <Button
                      label="Delete"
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
                                changeRule(() => native.deleteRule(rule.id));
                              }
                            },
                          },
                        ])
                      }
                    />
                  </View>
                </View>
              ))}
            </>
          )}
        </>
      )}
      {data && section === 'History' && (
        <>
          <Button label="Refresh history" onPress={refresh} />
          {data.history.length === 0 && (
            <Text style={styles.body}>No replies dispatched yet.</Text>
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
          <Button label="Open Android settings" onPress={openSettings} />
          <Text style={styles.body}>
            Rules and reply history are stored on this device.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

function Button({
  label,
  onPress,
  selected,
  disabled,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        selected && styles.selected,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.buttonText, selected && styles.selectedText]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f4f6f3' },
  content: { padding: 20, paddingBottom: 40, gap: 16 },
  title: { fontSize: 32, fontWeight: '700', color: '#173d32' },
  heading: { fontSize: 18, fontWeight: '700', color: '#173d32' },
  body: { fontSize: 15, lineHeight: 22, color: '#34443e' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  card: { backgroundColor: '#fff', padding: 16, borderRadius: 12, gap: 10 },
  button: {
    backgroundColor: '#e1ebe5',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
  },
  buttonText: { fontWeight: '600', color: '#173d32', textAlign: 'center' },
  selected: { backgroundColor: '#176b50' },
  selectedText: { color: '#fff' },
  disabled: { opacity: 0.5 },
  input: {
    borderColor: '#a6b8ad',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    color: '#173d32',
  },
  error: { color: '#9b2525' },
});
