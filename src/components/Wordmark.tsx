import React from 'react';
import { View } from 'react-native';
import { SplitFlap } from './device/SplitFlap';

/** The app's name on the split-flap board. */
export const Wordmark: React.FC<{ height?: number }> = ({ height = 56 }) => (
  <View accessible accessibilityLabel="FocusTabs" style={{ gap: 6, alignItems: 'center' }}>
    <SplitFlap value="FOCUS" height={height} label="FocusTabs" />
    <SplitFlap value="TABS" height={height} label="" />
  </View>
);
