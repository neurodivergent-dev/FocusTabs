import React, { memo, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { font, useDesign } from '../../constants/design';

interface CellSize {
  width: number;
  height: number;
}

const Half = ({ char, lower, width, height }: CellSize & { char: string; lower?: boolean }) => {
  const d = useDesign();
  const half = height / 2;
  const corner = Math.max(3, Math.round(height * 0.07));
  return (
    <View
      style={[
        { width, height: half, overflow: 'hidden', backgroundColor: lower ? d.flapLower : d.flap },
        lower
          ? { borderBottomLeftRadius: corner, borderBottomRightRadius: corner }
          : { borderTopLeftRadius: corner, borderTopRightRadius: corner },
      ]}
    >
      <Text
        allowFontScaling={false}
        style={{
          position: 'absolute',
          left: -width / 2,
          width: width * 2,
          top: lower ? -half : 0,
          height,
          lineHeight: height,
          fontSize: Math.min(height * 0.8, width * 1.3),
          fontFamily: font.bold,
          color: d.flapInk,
          textAlign: 'center',
          textAlignVertical: 'center',
          includeFontPadding: false,
        }}
      >
        {char}
      </Text>
    </View>
  );
};

/** One turn of the leaf: the old top half falls, then the new lower half lands. */
const Turn = ({ from, to, width, height }: CellSize & { from: string; to: string }) => {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(1, { duration: 320, easing: Easing.in(Easing.quad) });
  }, [progress]);

  const falling = useAnimatedStyle(() => ({
    opacity: progress.value < 0.5 ? 1 : 0,
    transform: [{ perspective: 900 }, { rotateX: `${interpolate(progress.value, [0, 0.5], [0, -90], 'clamp')}deg` }],
  }));
  const landing = useAnimatedStyle(() => ({
    opacity: progress.value < 0.5 ? 0 : 1,
    transform: [{ perspective: 900 }, { rotateX: `${interpolate(progress.value, [0.5, 1], [90, 0], 'clamp')}deg` }],
  }));
  const shade = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.5], [0, 0.45], 'clamp') }));
  const shadow = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.5, 1], [0, 0.4, 0]) }));

  return (
    <>
      <Half char={to} width={width} height={height} />
      <Half char={from} lower width={width} height={height} />
      <Animated.View style={[styles.black, { top: height / 2, width, height: height / 2 }, shadow]} />
      <Animated.View style={[styles.leaf, { transformOrigin: 'bottom' }, falling]}>
        <Half char={from} width={width} height={height} />
        <Animated.View style={[styles.black, StyleSheet.absoluteFill, shade]} />
      </Animated.View>
      <Animated.View style={[styles.leaf, { top: height / 2, transformOrigin: 'top' }, landing]}>
        <Half char={to} lower width={width} height={height} />
      </Animated.View>
    </>
  );
};

const Cell = memo(({ char, width, height }: CellSize & { char: string }) => {
  const d = useDesign();
  const [turn, setTurn] = useState({ from: char, to: char, count: 0 });
  if (turn.to !== char) setTurn({ from: turn.to, to: char, count: turn.count + 1 });

  const pin = Math.max(4, Math.round(height * 0.12));
  return (
    <View style={{ width, height }}>
      {turn.count === 0 ? (
        <>
          <Half char={char} width={width} height={height} />
          <Half char={char} lower width={width} height={height} />
        </>
      ) : (
        <Turn key={turn.count} from={turn.from} to={turn.to} width={width} height={height} />
      )}
      <View style={[styles.hinge, { top: height / 2 - 1, backgroundColor: d.hinge }]} />
      <View style={[styles.pin, { top: (height - pin) / 2, height: pin, left: 0, backgroundColor: d.body }]} />
      <View style={[styles.pin, { top: (height - pin) / 2, height: pin, right: 0, backgroundColor: d.body }]} />
    </View>
  );
});
Cell.displayName = 'SplitFlapCell';

interface SplitFlapProps {
  value: string;
  height: number;
  /** Width of one leaf. Defaults to a narrow leaf. */
  cellWidth?: number;
  /** What a screen reader says instead of the single characters. */
  label?: string;
  /** Colour of the fixed parts, for use on a coloured background. */
  color?: string;
}

/** Letters and digits sit on leaves; ":", "/" and spaces are fixed parts of the frame. */
export const SplitFlap: React.FC<SplitFlapProps> = ({ value, height, cellWidth = Math.round(height * 0.68), label, color }) => {
  const d = useDesign();
  const gap = Math.max(2, Math.round(height * 0.04));
  const dot = Math.max(4, Math.round(height * 0.08));
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={label ?? value} style={[styles.row, { gap }]}>
      {[...value].map((char, index) => {
        // Counted from the right, so 9:59 → 10:00 keeps the seconds in place
        const key = value.length - index;
        if (char === ' ') return <View key={key} style={{ width: height * 0.16 }} />;
        if (char === ':') {
          return (
            <View key={key} style={{ height, justifyContent: 'center', gap: height * 0.18, paddingHorizontal: gap }}>
              <View style={{ width: dot, height: dot, backgroundColor: color ?? d.ink }} />
              <View style={{ width: dot, height: dot, backgroundColor: color ?? d.ink }} />
            </View>
          );
        }
        if (char === '/') {
          return (
            <Text
              key={key}
              allowFontScaling={false}
              style={{ fontFamily: font.regular, fontSize: height * 0.62, color: color ?? d.sub, paddingHorizontal: gap }}
            >
              /
            </Text>
          );
        }
        return <Cell key={key} char={char} width={cellWidth} height={height} />;
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  leaf: { position: 'absolute', top: 0, left: 0 },
  black: { position: 'absolute', left: 0, backgroundColor: '#000' },
  hinge: { position: 'absolute', left: 0, right: 0, height: 2 },
  pin: { position: 'absolute', width: 3 },
});
