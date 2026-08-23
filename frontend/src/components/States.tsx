import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, FONTS, FONT_SIZES, RADIUS, SPACING } from "@/src/theme/theme";

export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <View style={styles.center} testID="loading-state">
      <ActivityIndicator size="large" color={COLORS.brandPrimary} />
      <Text style={styles.dim}>{label}</Text>
    </View>
  );
}

export function EmptyState({
  title,
  message,
  icon = "home-outline",
  actionLabel,
  onAction,
}: {
  title: string;
  message?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.center} testID="empty-state">
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={40} color={COLORS.brandPrimary} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.dim}>{message}</Text> : null}
      {actionLabel && onAction ? (
        <Pressable style={styles.action} onPress={onAction} testID="empty-action-button">
          <Text style={styles.actionText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <View style={styles.center} testID="error-state">
      <View style={[styles.iconWrap, { backgroundColor: "#FDECEC" }]}>
        <Ionicons name="cloud-offline-outline" size={40} color={COLORS.error} />
      </View>
      <Text style={styles.title}>Something went wrong</Text>
      <Text style={styles.dim}>{message || "Please try again."}</Text>
      {onRetry ? (
        <Pressable style={styles.action} onPress={onRetry} testID="retry-button">
          <Ionicons name="refresh" size={18} color={COLORS.onBrandPrimary} />
          <Text style={styles.actionText}>Retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: SPACING.xl,
    gap: SPACING.sm,
  },
  iconWrap: {
    width: 84,
    height: 84,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.brandSecondary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: SPACING.sm,
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: FONT_SIZES.xl,
    color: COLORS.onSurface,
    textAlign: "center",
  },
  dim: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZES.base,
    color: COLORS.muted,
    textAlign: "center",
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
    marginTop: SPACING.md,
    backgroundColor: COLORS.brandPrimary,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.pill,
  },
  actionText: {
    color: COLORS.onBrandPrimary,
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZES.base,
  },
});
