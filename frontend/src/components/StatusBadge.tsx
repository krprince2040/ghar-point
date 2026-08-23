import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { COLORS, FONTS, FONT_SIZES, RADIUS, SPACING, STATUS_STYLE } from "@/src/theme/theme";
import { PropertyStatus } from "@/src/types";

export function StatusBadge({ status, testID }: { status: PropertyStatus; testID?: string }) {
  const s = STATUS_STYLE[status] || STATUS_STYLE.INACTIVE;
  return (
    <View style={[styles.badge, { backgroundColor: s.bg }]} testID={testID}>
      <Text style={[styles.text, { color: s.fg }]}>{s.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    alignSelf: "flex-start",
  },
  text: {
    fontFamily: FONTS.bold,
    fontSize: FONT_SIZES.sm,
    letterSpacing: 0.3,
  },
});
