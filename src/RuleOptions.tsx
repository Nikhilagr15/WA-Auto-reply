import React from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { ChatScope, Rule } from './autoReply';

export const chatScopeLabels: Record<ChatScope, string> = {
  direct: 'Direct chats',
  group: 'Groups',
  all: 'All chats',
};
const chatScopes: ChatScope[] = ['direct', 'group', 'all'];

export function RuleOptions({
  rule,
  disabled,
  onChange,
}: {
  rule: Rule;
  disabled: boolean;
  onChange: (rule: Rule) => void;
}) {
  return (
    <View style={styles.fields}>
      <Text style={styles.label}>Chat type</Text>
      <View style={styles.row}>
        {chatScopes.map(scope => (
          <Pressable
            key={scope}
            accessibilityRole="button"
            accessibilityState={{
              selected: rule.chatScope === scope,
              disabled,
            }}
            disabled={disabled}
            onPress={() => onChange({ ...rule, chatScope: scope })}
            style={[styles.option, rule.chatScope === scope && styles.selected]}
          >
            <Text style={styles.label}>{chatScopeLabels[scope]}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Sender name (optional)</Text>
      <TextInput
        accessibilityLabel="Sender name"
        editable={!disabled}
        maxLength={250}
        value={rule.senderName}
        onChangeText={senderName => onChange({ ...rule, senderName })}
        style={styles.input}
      />
      <Text style={styles.label}>
        Use the exact, case-sensitive name shown in the WhatsApp notification.
        Contacts with the same display name can both match.
      </Text>

      {rule.chatScope === 'group' && (
        <>
          <Text style={styles.label}>Group name (optional)</Text>
          <TextInput
            accessibilityLabel="Group name"
            editable={!disabled}
            maxLength={250}
            value={rule.groupName}
            onChangeText={groupName => onChange({ ...rule, groupName })}
            style={styles.input}
          />
        </>
      )}

      <Text style={styles.label}>Daily reply window (optional)</Text>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel="Start time"
          placeholder="Start HH:mm"
          editable={!disabled}
          maxLength={5}
          value={rule.startTime}
          onChangeText={startTime => onChange({ ...rule, startTime })}
          style={[styles.input, styles.time]}
        />
        <TextInput
          accessibilityLabel="End time"
          placeholder="End HH:mm"
          editable={!disabled}
          maxLength={5}
          value={rule.endTime}
          onChangeText={endTime => onChange({ ...rule, endTime })}
          style={[styles.input, styles.time]}
        />
      </View>
      <Text style={styles.label}>
        Times use your device’s local time. Leave both blank to reply any time.
      </Text>

      <View style={styles.row}>
        <Text style={styles.label}>Use reply variables</Text>
        <Switch
          accessibilityLabel="Use reply variables"
          disabled={disabled}
          value={rule.useVariables}
          onValueChange={useVariables => onChange({ ...rule, useVariables })}
        />
      </View>
      {rule.useVariables && (
        <Text style={styles.label}>
          {'Use {{sender}}, {{group}}, {{date}}, or {{time}} in the reply.'}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fields: { gap: 9 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  label: { color: '#34443e', fontSize: 13 },
  option: {
    backgroundColor: '#e3ece7',
    borderRadius: 8,
    paddingHorizontal: 9,
    minHeight: 44,
    justifyContent: 'center',
  },
  selected: { backgroundColor: '#ccefe0' },
  input: {
    borderColor: '#afc3b9',
    borderWidth: 1,
    borderRadius: 8,
    fontSize: 14,
    minHeight: 44,
    paddingHorizontal: 8,
    paddingVertical: 8,
    color: '#173d32',
  },
  time: { flex: 1, minWidth: 90 },
});
