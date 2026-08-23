import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Platform } from "react-native";
import { COLORS, FONTS, FONT_SIZES, RADIUS, SPACING } from "@/src/theme/theme";

interface Props {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "whatsapp" | "outline";
  icon?: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle;
  testID?: string;
}

export function PrimaryButton({
  label,
  onPress,
  loading,
  disabled,
  variant = "primary",
  icon,
  style,
  testID,
}: Props) {
  const bg =
    variant === "primary"
      ? COLORS.brandPrimary
      : variant === "whatsapp"
      ? COLORS.whatsapp
      : variant === "secondary"
      ? COLORS.brandSecondary
      : "transparent";
  const fg =
    variant === "secondary"
      ? COLORS.onBrandSecondary
      : variant === "outline"
      ? COLORS.brandPrimary
      : "#FFFFFF";

  const handle = () => {
    if (loading || disabled) return;
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress();
  };

  return (
    <Pressable
      testID={testID}
      onPress={handle}
      disabled={loading || disabled}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg },
        variant === "outline" && styles.outline,
        (disabled || loading) && { opacity: 0.55 },
        pressed && !disabled && { opacity: 0.85 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.inner}>
          {icon ? <Ionicons name={icon} size={19} color={fg} /> : null}
          <Text style={[styles.label, { color: fg }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    height: 52,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SPACING.lg,
  },
  outline: {
    borderWidth: 1.5,
    borderColor: COLORS.brandPrimary,
  },
  inner: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
  },
  label: {
    fontFamily: FONTS.bold,
    fontSize: FONT_SIZES.lg,
  },
});
