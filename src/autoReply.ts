import { NativeModules } from 'react-native';

export type Mode = 'exact' | 'contains' | 'regex';

export type ChatScope = 'direct' | 'group' | 'all';

export type Rule = {
  id: string;
  mode: Mode;
  trigger: string;
  reply: string;
  enabled: boolean;
  chatScope: ChatScope;
  senderName: string;
  groupName: string;
  startTime: string;
  endTime: string;
  useVariables: boolean;
};

export type Dashboard = {
  notificationAccess: boolean;
  rules: Rule[];
  history: {
    id: string;
    packageName: string;
    ruleId: string;
    timestamp: number;
  }[];
};

export const autoReply:
  | {
      dashboard(): Promise<Dashboard>;
      saveRuleV3(rule: Rule): Promise<void>;
      deleteRule(id: string): Promise<void>;
    }
  | undefined = NativeModules.AutoReply;
