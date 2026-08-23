import React from "react";
import { StyleSheet, View } from "react-native";
import { COLORS, RADIUS, SPACING, SHADOW } from "@/src/theme/theme";

export function SkeletonCard() {
  return (
    <View style={styles.card} testID="skeleton-card">
      <View style={styles.image} />
      <View style={styles.body}>
        <View style={[styles.line, { width: "40%", height: 20 }]} />
        <View style={[styles.line, { width: "75%" }]} />
        <View style={[styles.line, { width: "55%" }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW.soft,
  },
  image: { width: "100%", height: 190, backgroundColor: COLORS.surfaceTertiary },
  body: { padding: SPACING.lg, gap: SPACING.sm },
  line: { height: 14, borderRadius: RADIUS.sm, backgroundColor: COLORS.surfaceTertiary },
});
