import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  RefreshControl,
} from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";

import { PropertyApi } from "@/src/api";
import { resolveImageUrl } from "@/src/api/client";
import { Property, PropertyType, PROPERTY_TYPE_LABEL } from "@/src/types";
import { PropertyCard } from "@/src/components/PropertyCard";
import { SkeletonCard } from "@/src/components/SkeletonCard";
import { EmptyState, ErrorState } from "@/src/components/States";
import { CategoryChips } from "@/src/components/CategoryChips";
import { StatusBadge } from "@/src/components/StatusBadge";
import { formatPrice } from "@/src/utils/format";
import { COLORS, FONTS, FONT_SIZES, RADIUS, SPACING, SHADOW } from "@/src/theme/theme";

const FALLBACK =
  "https://images.pexels.com/photos/29012619/pexels-photo-29012619.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940";

function FeaturedCard({ p, onPress }: { p: Property; onPress: () => void }) {
  const img = resolveImageUrl(p.cover_image || p.images?.[0]) || FALLBACK;
  return (
    <Pressable style={styles.featured} onPress={onPress} testID={`featured-${p.property_id}`}>
      <Image source={{ uri: img }} style={styles.featuredImg} contentFit="cover" transition={200} />
      <LinearGradient colors={["transparent", "rgba(0,0,0,0.8)"]} style={styles.featuredScrim} />
      <View style={styles.featuredBadge}>
        <StatusBadge status={p.status} />
      </View>
      <View style={styles.featuredBody}>
        <Text style={styles.featuredPrice}>{formatPrice(p.price)}</Text>
        <Text style={styles.featuredTitle} numberOfLines={1}>
          {p.title}
        </Text>
        <Text style={styles.featuredLoc} numberOfLines={1}>
          {p.locality ? `${p.locality}, ${p.city}` : p.city}
        </Text>
      </View>
    </Pressable>
  );
}

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [all, setAll] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [category, setCategory] = useState<PropertyType | "ALL">("ALL");

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await PropertyApi.list();
      setAll(res.properties);
    } catch (e: any) {
      setError(e?.message || "Failed to load properties");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const featured = all.filter((p) => p.featured);
  const filtered = category === "ALL" ? all : all.filter((p) => p.type === category);

  const openProp = (id: string) => router.push(`/property/${id}`);

  const header = (
    <View>
      <Text style={styles.sectionTitle}>Featured properties</Text>
      {featured.length === 0 ? (
        <Text style={styles.dim}>No featured listings yet</Text>
      ) : (
        <FlatList
          data={featured}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(p) => p.property_id}
          contentContainerStyle={{ paddingHorizontal: SPACING.lg, gap: SPACING.md }}
          renderItem={({ item }) => (
            <FeaturedCard p={item} onPress={() => openProp(item.property_id)} />
          )}
        />
      )}

      <Text style={[styles.sectionTitle, { marginTop: SPACING.xl }]}>Browse by category</Text>
      <CategoryChips selected={category} onSelect={setCategory} />

      <Text style={[styles.sectionTitle, { marginTop: SPACING.sm }]}>
        {category === "ALL" ? "All properties" : `${PROPERTY_TYPE_LABEL[category]} listings`}
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Sticky header */}
      <View style={[styles.topBar, { paddingTop: insets.top + SPACING.sm }]}>
        <View style={styles.brandRow}>
          <View style={styles.brandIcon}>
            <Ionicons name="home" size={20} color={COLORS.onBrandPrimary} />
          </View>
          <View>
            <Text style={styles.brandName}>Ghar Point</Text>
            <Text style={styles.brandSub}>Find your perfect space</Text>
          </View>
        </View>
        <Pressable
          style={styles.searchBar}
          onPress={() => router.push("/(tabs)/search")}
          testID="home-search-bar"
        >
          <Ionicons name="search" size={20} color={COLORS.muted} />
          <Text style={styles.searchPlaceholder}>Search city, locality, pincode...</Text>
        </Pressable>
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
          data={filtered}
          keyExtractor={(p) => p.property_id}
          ListHeaderComponent={header}
          renderItem={({ item }) => (
            <View style={{ paddingHorizontal: SPACING.lg, marginBottom: SPACING.lg }}>
              <PropertyCard
                property={item}
                onPress={() => openProp(item.property_id)}
                testID={`property-card-${item.property_id}`}
              />
            </View>
          )}
          ListEmptyComponent={
            <View style={{ height: 320 }}>
              <EmptyState
                title="No properties found"
                message="Try a different category or check back soon."
                icon="home-outline"
              />
            </View>
          }
          contentContainerStyle={{ paddingBottom: SPACING.xxl }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
              tintColor={COLORS.brandPrimary}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.surfaceSecondary },
  topBar: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: SPACING.md, marginBottom: SPACING.md },
  brandIcon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  brandName: { fontFamily: FONTS.extrabold, fontSize: FONT_SIZES.xl, color: COLORS.onSurface },
  brandSub: { fontFamily: FONTS.regular, fontSize: FONT_SIZES.sm, color: COLORS.muted },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceSecondary,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
  },
  searchPlaceholder: { fontFamily: FONTS.regular, fontSize: FONT_SIZES.base, color: COLORS.muted },
  sectionTitle: {
    fontFamily: FONTS.bold,
    fontSize: FONT_SIZES.xl,
    color: COLORS.onSurface,
    paddingHorizontal: SPACING.lg,
    marginTop: SPACING.lg,
    marginBottom: SPACING.md,
  },
  dim: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZES.base,
    color: COLORS.muted,
    paddingHorizontal: SPACING.lg,
  },
  featured: {
    width: 280,
    height: 190,
    borderRadius: RADIUS.lg,
    overflow: "hidden",
    backgroundColor: COLORS.surfaceTertiary,
    ...SHADOW.soft,
  },
  featuredImg: { width: "100%", height: "100%" },
  featuredScrim: { position: "absolute", bottom: 0, left: 0, right: 0, height: 120 },
  featuredBadge: { position: "absolute", top: SPACING.md, left: SPACING.md },
  featuredBody: { position: "absolute", bottom: 0, left: 0, right: 0, padding: SPACING.md },
  featuredPrice: { fontFamily: FONTS.extrabold, fontSize: FONT_SIZES.xl, color: "#FFFFFF" },
  featuredTitle: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.base, color: "#FFFFFF" },
  featuredLoc: { fontFamily: FONTS.regular, fontSize: FONT_SIZES.sm, color: "rgba(255,255,255,0.85)" },
});
