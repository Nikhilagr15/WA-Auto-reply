import { NativeModules } from 'react-native';

export type Mode = 'exact' | 'contains' | 'regex';

export type Rule = {
  id: string;
  mode: Mode;
  trigger: string;
  reply: string;
  enabled: boolean;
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
      saveRule(
        id: string | null,
        mode: Mode,
        trigger: string,
        reply: string,
        enabled: boolean,
      ): Promise<void>;
      deleteRule(id: string): Promise<void>;
    }
  | undefined = NativeModules.AutoReply;
