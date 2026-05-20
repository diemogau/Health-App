import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, Radius, Typography } from '../../constants/theme';

interface BadgeProps {
  label: string;
  color?: string;
  variant?: 'solid' | 'soft' | 'outline';
  size?: 'sm' | 'md';
}

export function Badge({ label, color = Colors.accent, variant = 'soft', size = 'md' }: BadgeProps) {
  const bgColor = variant === 'solid' ? color : color + '20';
  const textColor = variant === 'solid' ? '#FFF' : color;
  const borderColor = variant === 'outline' ? color : 'transparent';

  return (
    <View style={[
      styles.badge,
      styles[size],
      { backgroundColor: bgColor, borderColor },
      variant === 'outline' && styles.outline,
    ]}>
      <Text style={[styles.text, styles[`text_${size}`], { color: textColor }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: Radius.full,
    alignSelf: 'flex-start',
  },
  outline: {
    borderWidth: 1.5,
  },
  sm: {
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  md: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  text: {
    fontWeight: Typography.weights.semibold,
  },
  text_sm: {
    fontSize: 10,
  },
  text_md: {
    fontSize: Typography.sizes.xs,
  },
});
