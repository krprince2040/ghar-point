import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, FlatList, Pressable, RefreshControl } from "react-native";
import { Image } from "expo-image";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { UserApi } from "@/src/api";
import { resolveImageUrl } from "@/src/api/client";
import { Interest } from "@/src/types";
import { useAuth } from "@/src/context/AuthContext";
import { LoadingState, EmptyState, ErrorState } from "@/src/components/States";
import { StatusBadge } from "@/src/components/StatusBadge";
import { formatPrice, formatDate } from "@/src/utils/format";
import { COLORS, FONTS, FONT_SIZES, RADIUS, SPACING, SHADOW } from "@/src/theme/theme";

const FALLBACK =
  "https://images.pexels.com/photos/14998334/pexels-photo-14998334.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940";

export default function Interests() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [items, setItems] = useState<Interest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      setError(null);
      const res = await UserApi.interests();
      setItems(res.interests);
    } catch (e: any) {
      setError(e?.message || "Failed to load your interests");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load();
    }, [load])
  );

  const Header = (
    <View style={[styles.header, { paddingTop: insets.top + SPACING.sm }]}>
      <Text style={styles.heading}>My Interests</Text>
      <Text style={styles.sub}>Properties you've shown interest in</Text>
    </View>
  );

  if (!user) {
    return (
      <View style={styles.container}>
        {Header}
        <EmptyState
          title="Login to view interests"
          message="Sign in to track the properties you love."
          icon="heart-outline"
          actionLabel="Login"
          onAction={() => router.push("/auth/login")}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {Header}
      {loading ? (
        <LoadingState label="Loading your interests..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.interest_id}
          renderItem={({ item }) => {
            const p = item.property;
            const img = resolveImageUrl(p.cover_image || p.images?.[0]) || FALLBACK;
            return (
              <Pressable
                style={styles.card}
                onPress={() => router.push(`/property/${p.property_id}`)}
                testID={`interest-${item.interest_id}`}
              >
                <Image source={{ uri: img }} style={styles.thumb} contentFit="cover" />
                <View style={styles.info}>
                  <Text style={styles.price}>{formatPrice(p.price)}</Text>
                  <Text style={styles.title} numberOfLines={1}>
                    {p.title}
                  </Text>
                  <View style={styles.locRow}>
                    <Ionicons name="location-outline" size={13} color={COLORS.muted} />
                    <Text style={styles.loc} numberOfLines={1}>
                      {p.locality ? `${p.locality}, ${p.city}` : p.city}
                    </Text>
                  </View>
                  <View style={styles.metaRow}>
                    <StatusBadge status={p.status} />
                    <Text style={styles.date}>{formatDate(item.created_at)}</Text>
                  </View>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={{ height: 360 }}>
              <EmptyState
                title="No interests yet"
                message="Browse properties and tap 'I'm Interested' to save them here."
                icon="heart-outline"
                actionLabel="Explore properties"
                onAction={() => router.push("/(tabs)")}
              />
            </View>
          }
          contentContainerStyle={{ padding: SPACING.lg, paddingBottom: SPACING.xxl, gap: SPACING.md }}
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
  header: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  heading: { fontFamily: FONTS.extrabold, fontSize: FONT_SIZES.xxl, color: COLORS.onSurface },
  sub: { fontFamily: FONTS.regular, fontSize: FONT_SIZES.base, color: COLORS.muted, marginTop: 2 },
  card: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
    ...SHADOW.soft,
  },
  thumb: { width: 110, height: 118, backgroundColor: COLORS.surfaceTertiary },
  info: { flex: 1, padding: SPACING.md, gap: 2 },
  price: { fontFamily: FONTS.extrabold, fontSize: FONT_SIZES.lg, color: COLORS.brand },
  title: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.base, color: COLORS.onSurface },
  locRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  loc: { fontFamily: FONTS.regular, fontSize: FONT_SIZES.sm, color: COLORS.muted, flex: 1 },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: SPACING.xs,
  },
  date: { fontFamily: FONTS.medium, fontSize: FONT_SIZES.sm, color: COLORS.muted },
});
