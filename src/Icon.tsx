import React from 'react';
import { Image } from 'react-native';

const icons = {
  chat: require('./icons/chat.png'),
  back: require('./icons/back.png'),
  rules: require('./icons/rules.png'),
  history: require('./icons/history.png'),
  settings: require('./icons/settings.png'),
  bell: require('./icons/bell.png'),
  add: require('./icons/add.png'),
  edit: require('./icons/edit.png'),
  delete: require('./icons/delete.png'),
  save: require('./icons/save.png'),
  refresh: require('./icons/refresh.png'),
  privacy: require('./icons/privacy.png'),
  coffee: require('./icons/coffee.png'),
};

export type IconName = keyof typeof icons;

export function Icon({
  name,
  color,
  size = 18,
}: {
  name: IconName;
  color: string;
  size?: number;
}) {
  return (
    <Image
      source={icons[name]}
      accessible={false}
      fadeDuration={0}
      style={{ width: size, height: size, tintColor: color }}
    />
  );
}
