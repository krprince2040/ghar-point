import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, TextInput, Pressable, FlatList } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomSheetModal } from "@gorhom/bottom-sheet";

import { PropertyApi } from "@/src/api";
import { Property, PropertyFilters } from "@/src/types";
import { PropertyCard } from "@/src/components/PropertyCard";
import { SkeletonCard } from "@/src/components/SkeletonCard";
import { EmptyState, ErrorState } from "@/src/components/States";
import { FilterSheet } from "@/src/components/FilterSheet";
import { COLORS, FONTS, FONT_SIZES, RADIUS, SPACING } from "@/src/theme/theme";

export default function Search() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheetModal>(null);

  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<PropertyFilters>({});
  const [results, setResults] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeFilterCount = Object.values(filters).filter(
    (v) => v !== undefined && v !== null && v !== ""
  ).length;

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await PropertyApi.list({ ...filters, q: query.trim() || undefined });
      setResults(res.properties);
    } catch (e: any) {
      setError(e?.message || "Search failed");
    } finally {
      setLoading(false);
    }
  }, [filters, query]);

  // Debounced search on query change
  useEffect(() => {
    const t = setTimeout(load, 400);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + SPACING.sm }]}>
        <Text style={styles.heading}>Search</Text>
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={20} color={COLORS.muted} />
            <TextInput
              testID="search-input"
              style={styles.input}
              placeholder="City, locality, title, pincode"
              placeholderTextColor={COLORS.muted}
              value={query}
              onChangeText={setQuery}
              returnKeyType="search"
            />
            {query ? (
              <Pressable onPress={() => setQuery("")} hitSlop={8} testID="clear-search">
                <Ionicons name="close-circle" size={20} color={COLORS.muted} />
              </Pressable>
            ) : null}
          </View>
          <Pressable
            style={styles.filterBtn}
            onPress={() => sheetRef.current?.present()}
            testID="open-filter-button"
          >
            <Ionicons name="options-outline" size={22} color={COLORS.onBrandPrimary} />
            {activeFilterCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{activeFilterCount}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>
        {activeFilterCount > 0 ? (
          <Pressable
            style={styles.clearRow}
            onPress={() => setFilters({})}
            testID="clear-filters-inline"
          >
            <Text style={styles.clearText}>Clear {activeFilterCount} filter(s)</Text>
          </Pressable>
        ) : null}
      </View>

      {loading ? (
        <View style={{ padding: SPACING.lg, gap: SPACING.lg }}>
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(p) => p.property_id}
          renderItem={({ item }) => (
            <View style={{ paddingHorizontal: SPACING.lg, marginBottom: SPACING.lg }}>
              <PropertyCard
                property={item}
                onPress={() => router.push(`/property/${item.property_id}`)}
                testID={`search-result-${item.property_id}`}
              />
            </View>
          )}
          ListHeaderComponent={
            results.length > 0 ? (
              <Text style={styles.resultCount}>{results.length} properties found</Text>
            ) : null
          }
          ListEmptyComponent={
            <View style={{ height: 360 }}>
              <EmptyState
                title="No matches found"
                message="Try adjusting your search or filters."
                icon="search-outline"
                actionLabel={activeFilterCount > 0 ? "Clear filters" : undefined}
                onAction={activeFilterCount > 0 ? () => setFilters({}) : undefined}
              />
            </View>
          }
          contentContainerStyle={{ paddingTop: SPACING.md, paddingBottom: SPACING.xxl }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        />
      )}

      <FilterSheet ref={sheetRef} initial={filters} onApply={setFilters} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.surfaceSecondary },
  header: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  heading: {
    fontFamily: FONTS.extrabold,
    fontSize: FONT_SIZES.xxl,
    color: COLORS.onSurface,
    marginBottom: SPACING.md,
  },
  searchRow: { flexDirection: "row", gap: SPACING.sm, alignItems: "center" },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    height: 50,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceSecondary,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
  },
  input: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZES.base,
    color: COLORS.onSurface,
  },
  filterBtn: {
    width: 50,
    height: 50,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.error,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: COLORS.surface,
  },
  badgeText: { color: "#FFF", fontFamily: FONTS.bold, fontSize: 10 },
  clearRow: { marginTop: SPACING.sm },
  clearText: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.base, color: COLORS.brandPrimary },
  resultCount: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZES.base,
    color: COLORS.muted,
    paddingHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
  },
});
