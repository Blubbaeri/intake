import React, { useRef } from 'react';
import {
  Animated,
  Pressable,
  PressableProps,
  StyleProp,
  ViewStyle,
} from 'react-native';

interface TactilePressableProps extends PressableProps {
  scaleTo?: number;
  containerStyle?: StyleProp<ViewStyle>;
  className?: string;
}

export function TactilePressable({
  scaleTo = 0.97,
  containerStyle,
  onPressIn,
  onPressOut,
  children,
  ...rest
}: TactilePressableProps) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn: PressableProps['onPressIn'] = (e) => {
    Animated.timing(scale, {
      toValue: scaleTo,
      duration: 90,
      useNativeDriver: true,
    }).start();
    onPressIn?.(e);
  };

  const handlePressOut: PressableProps['onPressOut'] = (e) => {
    Animated.spring(scale, {
      toValue: 1,
      friction: 6,
      tension: 120,
      useNativeDriver: true,
    }).start();
    onPressOut?.(e);
  };

  return (
    <Animated.View style={[{ transform: [{ scale }] }, containerStyle]}>
      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        {...rest}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
