import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, FlatList, Pressable, RefreshControl } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AdminApi } from "@/src/api";
import { AdminInterest } from "@/src/types";
import { LoadingState, ErrorState, EmptyState } from "@/src/components/States";
import { formatDateTime } from "@/src/utils/format";
import { COLORS, FONTS, FONT_SIZES, RADIUS, SPACING, SHADOW } from "@/src/theme/theme";

export default function AdminInterests() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<AdminInterest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await AdminApi.interests();
      setItems(res.interests);
    } catch (e: any) {
      setError(e?.message || "Failed to load inquiries");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + SPACING.sm }]}>
        <Pressable onPress={() => router.back()} testID="inquiries-back-button" hitSlop={10}>
          <Ionicons name="chevron-back" size={26} color={COLORS.onSurface} />
        </Pressable>
        <Text style={styles.heading}>Inquiries</Text>
        <View style={{ width: 26 }} />
      </View>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.interest_id}
          renderItem={({ item }) => (
            <Pressable
              style={styles.card}
              onPress={() => router.push(`/property/${item.property_id}`)}
              testID={`admin-inquiry-${item.interest_id}`}
            >
              <View style={styles.avatar}>
                <Text style={styles.initial}>{(item.user_name || "U")[0].toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.user_name || "User"}</Text>
                <View style={styles.propRow}>
                  <Ionicons name="home-outline" size={13} color={COLORS.muted} />
                  <Text style={styles.prop} numberOfLines={1}>
                    {item.property_title || "Property"}
                  </Text>
                </View>
                {item.user_phone ? (
                  <View style={styles.contactRow}>
                    <Ionicons name="call-outline" size={13} color={COLORS.brandPrimary} />
                    <Text style={styles.contact}>+{item.user_phone}</Text>
                  </View>
                ) : null}
                {item.user_email ? (
                  <View style={styles.contactRow}>
                    <Ionicons name="mail-outline" size={13} color={COLORS.brandPrimary} />
                    <Text style={styles.contact} numberOfLines={1}>
                      {item.user_email}
                    </Text>
                  </View>
                ) : null}
                <Text style={styles.date}>{formatDateTime(item.created_at)}</Text>
              </View>
              <View style={styles.statusPill}>
                <Text style={styles.statusText}>{item.status}</Text>
              </View>
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={{ height: 400 }}>
              <EmptyState
                title="No inquiries yet"
                message="When users show interest, their details appear here."
                icon="chatbubbles-outline"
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
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  heading: { fontFamily: FONTS.bold, fontSize: FONT_SIZES.xl, color: COLORS.onSurface },
  card: {
    flexDirection: "row",
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    ...SHADOW.soft,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.brandSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  initial: { fontFamily: FONTS.bold, fontSize: FONT_SIZES.xl, color: COLORS.onBrandSecondary },
  name: { fontFamily: FONTS.bold, fontSize: FONT_SIZES.lg, color: COLORS.onSurface },
  propRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  prop: { flex: 1, fontFamily: FONTS.regular, fontSize: FONT_SIZES.base, color: COLORS.muted },
  contactRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  contact: { fontFamily: FONTS.medium, fontSize: FONT_SIZES.base, color: COLORS.brandPrimary },
  date: { fontFamily: FONTS.regular, fontSize: FONT_SIZES.sm, color: COLORS.muted, marginTop: 4 },
  statusPill: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.brandSecondary,
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  statusText: { fontFamily: FONTS.bold, fontSize: 10, color: COLORS.onBrandSecondary },
});
