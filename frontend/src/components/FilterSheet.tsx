import React, { forwardRef, useMemo, useState, useEffect } from "react";
import { StyleSheet, Text, View, Pressable, Platform } from "react-native";
import {
  BottomSheetModal,
  BottomSheetBackdrop,
  BottomSheetScrollView,
  BottomSheetTextInput,
} from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS, FONTS, FONT_SIZES, RADIUS, SPACING } from "@/src/theme/theme";
import { PropertyFilters, PropertyType, Furnishing, PropertyStatus } from "@/src/types";
import { PrimaryButton } from "./PrimaryButton";

const TYPES: { k: PropertyType; l: string }[] = [
  { k: "PG", l: "PG" },
  { k: "FLAT", l: "Flat" },
  { k: "LAND", l: "Land" },
  { k: "LAND_HOUSE", l: "Land + House" },
];
const BHKS = [1, 2, 3, 4];
const FURN: { k: Furnishing; l: string }[] = [
  { k: "FURNISHED", l: "Furnished" },
  { k: "SEMI_FURNISHED", l: "Semi" },
  { k: "UNFURNISHED", l: "Unfurnished" },
];
const STATUSES: { k: PropertyStatus; l: string }[] = [
  { k: "AVAILABLE", l: "Available" },
  { k: "SOLD", l: "Sold" },
  { k: "RENTED", l: "Rented" },
];

function Chip({ label, active, onPress, testID }: any) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={[styles.chip, active ? styles.chipActive : styles.chipIdle]}
    >
      <Text style={[styles.chipText, { color: active ? COLORS.onBrandPrimary : COLORS.onSurfaceSecondary }]}>
        {label}
      </Text>
    </Pressable>
  );
}

interface Props {
  initial: PropertyFilters;
  onApply: (f: PropertyFilters) => void;
}

export const FilterSheet = forwardRef<BottomSheetModal, Props>(({ initial, onApply }, ref) => {
  const insets = useSafeAreaInsets();
  const snapPoints = useMemo(() => ["85%"], []);
  const [type, setType] = useState<PropertyType | undefined>(initial.type);
  const [bhk, setBhk] = useState<number | undefined>(initial.bhk);
  const [furnishing, setFurnishing] = useState<Furnishing | undefined>(initial.furnishing);
  const [status, setStatus] = useState<PropertyStatus | undefined>(initial.status);
  const [city, setCity] = useState(initial.city || "");
  const [locality, setLocality] = useState(initial.locality || "");
  const [minPrice, setMinPrice] = useState(initial.min_price ? String(initial.min_price) : "");
  const [maxPrice, setMaxPrice] = useState(initial.max_price ? String(initial.max_price) : "");
  const [minArea, setMinArea] = useState(initial.min_area ? String(initial.min_area) : "");

  useEffect(() => {
    setType(initial.type);
    setBhk(initial.bhk);
    setFurnishing(initial.furnishing);
    setStatus(initial.status);
    setCity(initial.city || "");
    setLocality(initial.locality || "");
    setMinPrice(initial.min_price ? String(initial.min_price) : "");
    setMaxPrice(initial.max_price ? String(initial.max_price) : "");
    setMinArea(initial.min_area ? String(initial.min_area) : "");
  }, [initial]);

  const clearAll = () => {
    setType(undefined);
    setBhk(undefined);
    setFurnishing(undefined);
    setStatus(undefined);
    setCity("");
    setLocality("");
    setMinPrice("");
    setMaxPrice("");
    setMinArea("");
  };

  const apply = () => {
    onApply({
      type,
      bhk,
      furnishing,
      status,
      city: city.trim() || undefined,
      locality: locality.trim() || undefined,
      min_price: minPrice ? Number(minPrice) : undefined,
      max_price: maxPrice ? Number(maxPrice) : undefined,
      min_area: minArea ? Number(minArea) : undefined,
    });
    (ref as any)?.current?.dismiss();
  };

  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={snapPoints}
      backgroundStyle={styles.sheetBg}
      handleIndicatorStyle={{ backgroundColor: COLORS.borderStrong }}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      backdropComponent={(props) => (
        <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} pressBehavior="close" />
      )}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Filters</Text>
        <Pressable onPress={clearAll} testID="filter-clear-button" hitSlop={10}>
          <Text style={styles.clear}>Clear all</Text>
        </Pressable>
      </View>
      <BottomSheetScrollView
        contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 120 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.section}>Property type</Text>
        <View style={styles.wrap}>
          {TYPES.map((t) => (
            <Chip
              key={t.k}
              testID={`filter-type-${t.k}`}
              label={t.l}
              active={type === t.k}
              onPress={() => setType(type === t.k ? undefined : t.k)}
            />
          ))}
        </View>

        <Text style={styles.section}>Price range (₹)</Text>
        <View style={styles.inputRow}>
          <BottomSheetTextInput
            testID="filter-min-price"
            style={styles.input}
            placeholder="Min"
            placeholderTextColor={COLORS.muted}
            keyboardType="number-pad"
            value={minPrice}
            onChangeText={setMinPrice}
          />
          <BottomSheetTextInput
            testID="filter-max-price"
            style={styles.input}
            placeholder="Max"
            placeholderTextColor={COLORS.muted}
            keyboardType="number-pad"
            value={maxPrice}
            onChangeText={setMaxPrice}
          />
        </View>

        <Text style={styles.section}>City</Text>
        <BottomSheetTextInput
          testID="filter-city"
          style={styles.input}
          placeholder="e.g. Hyderabad"
          placeholderTextColor={COLORS.muted}
          value={city}
          onChangeText={setCity}
        />
        <Text style={styles.section}>Locality</Text>
        <BottomSheetTextInput
          testID="filter-locality"
          style={styles.input}
          placeholder="e.g. Gachibowli"
          placeholderTextColor={COLORS.muted}
          value={locality}
          onChangeText={setLocality}
        />

        <Text style={styles.section}>BHK</Text>
        <View style={styles.wrap}>
          {BHKS.map((b) => (
            <Chip
              key={b}
              testID={`filter-bhk-${b}`}
              label={`${b} BHK`}
              active={bhk === b}
              onPress={() => setBhk(bhk === b ? undefined : b)}
            />
          ))}
        </View>

        <Text style={styles.section}>Furnishing</Text>
        <View style={styles.wrap}>
          {FURN.map((f) => (
            <Chip
              key={f.k}
              testID={`filter-furnishing-${f.k}`}
              label={f.l}
              active={furnishing === f.k}
              onPress={() => setFurnishing(furnishing === f.k ? undefined : f.k)}
            />
          ))}
        </View>

        <Text style={styles.section}>Min area (sqft)</Text>
        <BottomSheetTextInput
          testID="filter-min-area"
          style={styles.input}
          placeholder="e.g. 1000"
          placeholderTextColor={COLORS.muted}
          keyboardType="number-pad"
          value={minArea}
          onChangeText={setMinArea}
        />

        <Text style={styles.section}>Status</Text>
        <View style={styles.wrap}>
          {STATUSES.map((s) => (
            <Chip
              key={s.k}
              testID={`filter-status-${s.k}`}
              label={s.l}
              active={status === s.k}
              onPress={() => setStatus(status === s.k ? undefined : s.k)}
            />
          ))}
        </View>
      </BottomSheetScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, SPACING.lg) }]}>
        <PrimaryButton label="Apply Filters" onPress={apply} testID="filter-apply-button" />
      </View>
    </BottomSheetModal>
  );
});

FilterSheet.displayName = "FilterSheet";

const styles = StyleSheet.create({
  sheetBg: { backgroundColor: COLORS.surface },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  headerTitle: { fontFamily: FONTS.bold, fontSize: FONT_SIZES.xl, color: COLORS.onSurface },
  clear: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.base, color: COLORS.brandPrimary },
  section: {
    fontFamily: FONTS.bold,
    fontSize: FONT_SIZES.base,
    color: COLORS.onSurface,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm },
  chip: {
    height: 40,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  chipActive: { backgroundColor: COLORS.brandPrimary, borderColor: COLORS.brandPrimary },
  chipIdle: { backgroundColor: COLORS.surface, borderColor: COLORS.border },
  chipText: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.base },
  inputRow: { flexDirection: "row", gap: SPACING.md },
  input: {
    flex: 1,
    height: 50,
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg,
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZES.lg,
    color: COLORS.onSurface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },
});
