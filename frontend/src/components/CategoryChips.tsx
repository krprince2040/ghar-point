import React from "react";
import { ScrollView, StyleSheet, Text, Pressable, Platform } from "react-native";
import * as Haptics from "expo-haptics";
import { COLORS, FONTS, FONT_SIZES, RADIUS, SPACING } from "@/src/theme/theme";
import { PropertyType } from "@/src/types";

export interface CategoryOption {
  key: PropertyType | "ALL";
  label: string;
}

const CATEGORIES: CategoryOption[] = [
  { key: "ALL", label: "All" },
  { key: "PG", label: "PG" },
  { key: "FLAT", label: "Flat" },
  { key: "LAND", label: "Land" },
  { key: "LAND_HOUSE", label: "Land + House" },
];

export function CategoryChips({
  selected,
  onSelect,
}: {
  selected: PropertyType | "ALL";
  onSelect: (key: PropertyType | "ALL") => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      style={styles.scroller}
    >
      {CATEGORIES.map((c) => {
        const active = selected === c.key;
        return (
          <Pressable
            key={c.key}
            testID={`category-chip-${c.key}`}
            onPress={() => {
              if (Platform.OS !== "web") Haptics.selectionAsync().catch(() => {});
              onSelect(c.key);
            }}
            style={[styles.chip, active ? styles.chipActive : styles.chipIdle]}
          >
            <Text style={[styles.chipText, active ? styles.chipTextActive : styles.chipTextIdle]}>
              {c.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroller: { flexGrow: 0 },
  row: {
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    height: 56,
    alignItems: "center",
  },
  chip: {
    height: 38,
    flexShrink: 0,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  chipActive: { backgroundColor: COLORS.brandPrimary, borderColor: COLORS.brandPrimary },
  chipIdle: { backgroundColor: COLORS.surface, borderColor: COLORS.border },
  chipText: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.base },
  chipTextActive: { color: COLORS.onBrandPrimary },
  chipTextIdle: { color: COLORS.onSurfaceSecondary },
});
