import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, View, ViewProps } from 'react-native';

/**
 * Keeps its content above the keyboard. Has to start at the top of the screen.
 * Unlike KeyboardAvoidingView it returns to full height on edge-to-edge Android.
 */
export const KeyboardSpace: React.FC<ViewProps> = ({ style, children }) => {
  const height = useRef(0);
  const [covered, setCovered] = useState(0);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const shown = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', ({ endCoordinates }) => {
      setCovered(Math.max(0, height.current - endCoordinates.screenY));
    });
    const hidden = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setCovered(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return (
    <View
      onLayout={({ nativeEvent }) => {
        height.current = nativeEvent.layout.height;
      }}
      style={[style, { paddingBottom: covered }]}
    >
      {children}
    </View>
  );
};
