import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl } from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AdminApi } from "@/src/api";
import { AdminStats, AdminInterest } from "@/src/types";
import { LoadingState, ErrorState } from "@/src/components/States";
import { formatDateTime } from "@/src/utils/format";
import { COLORS, FONTS, FONT_SIZES, RADIUS, SPACING, SHADOW } from "@/src/theme/theme";

const STAT_CONFIG: { key: keyof AdminStats; label: string; icon: any; color: string }[] = [
  { key: "total_properties", label: "Total Properties", icon: "home", color: COLORS.brandPrimary },
  { key: "available", label: "Available", icon: "checkmark-circle", color: COLORS.success },
  { key: "sold", label: "Sold", icon: "pricetag", color: COLORS.error },
  { key: "rented", label: "Rented", icon: "key", color: COLORS.warning },
  { key: "total_users", label: "Total Users", icon: "people", color: COLORS.info },
  { key: "total_interests", label: "Total Interests", icon: "heart", color: "#9333EA" },
];

export default function AdminDashboard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [interests, setInterests] = useState<AdminInterest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [s, i] = await Promise.all([AdminApi.stats(), AdminApi.interests()]);
      setStats(s);
      setInterests(i.interests);
    } catch (e: any) {
      setError(e?.message || "Failed to load dashboard");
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
        <Pressable onPress={() => router.replace("/(tabs)")} testID="admin-back-button" hitSlop={10}>
          <Ionicons name="chevron-back" size={26} color={COLORS.onSurface} />
        </Pressable>
        <Text style={styles.heading}>Admin Dashboard</Text>
        <Pressable onPress={() => router.push("/admin/interests")} testID="admin-inquiries-button" hitSlop={10}>
          <Ionicons name="list-outline" size={24} color={COLORS.onSurface} />
        </Pressable>
      </View>

      {loading ? (
        <LoadingState label="Loading dashboard..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100 }}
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
        >
          <View style={styles.grid}>
            {STAT_CONFIG.map((c) => (
              <View key={c.key} style={styles.statCard} testID={`stat-${c.key}`}>
                <View style={[styles.statIcon, { backgroundColor: c.color + "1A" }]}>
                  <Ionicons name={c.icon} size={20} color={c.color} />
                </View>
                <Text style={styles.statValue}>{stats ? stats[c.key] : 0}</Text>
                <Text style={styles.statLabel}>{c.label}</Text>
              </View>
            ))}
          </View>

          <Pressable
            style={styles.manageBtn}
            onPress={() => router.push("/admin/properties")}
            testID="manage-properties-button"
          >
            <Ionicons name="albums-outline" size={22} color={COLORS.onBrandPrimary} />
            <Text style={styles.manageText}>Manage Properties</Text>
            <Ionicons name="chevron-forward" size={20} color={COLORS.onBrandPrimary} />
          </Pressable>

          <Text style={styles.sectionTitle}>Recent inquiries</Text>
          {interests.length === 0 ? (
            <View style={styles.emptyInq}>
              <Ionicons name="chatbubbles-outline" size={28} color={COLORS.muted} />
              <Text style={styles.emptyText}>No inquiries yet</Text>
            </View>
          ) : (
            interests.slice(0, 10).map((it) => (
              <View key={it.interest_id} style={styles.inqCard} testID={`inquiry-${it.interest_id}`}>
                <View style={styles.inqAvatar}>
                  <Text style={styles.inqInitial}>{(it.user_name || "U")[0].toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inqName}>{it.user_name || "User"}</Text>
                  <Text style={styles.inqProp} numberOfLines={1}>
                    {it.property_title || "Property"}
                  </Text>
                  <View style={styles.inqMeta}>
                    {it.user_phone ? (
                      <Text style={styles.inqContact}>+{it.user_phone}</Text>
                    ) : it.user_email ? (
                      <Text style={styles.inqContact} numberOfLines={1}>
                        {it.user_email}
                      </Text>
                    ) : null}
                  </View>
                </View>
                <Text style={styles.inqDate}>{formatDateTime(it.created_at)}</Text>
              </View>
            ))
          )}
        </ScrollView>
      )}

      <Pressable
        style={[styles.fab, { bottom: insets.bottom + SPACING.lg }]}
        onPress={() => router.push("/admin/property-form")}
        testID="add-property-fab"
      >
        <Ionicons name="add" size={30} color={COLORS.onBrandPrimary} />
      </Pressable>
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
  grid: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.md },
  statCard: {
    width: "47.8%",
    flexGrow: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW.soft,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: SPACING.sm,
  },
  statValue: { fontFamily: FONTS.extrabold, fontSize: FONT_SIZES.xxxl, color: COLORS.onSurface },
  statLabel: { fontFamily: FONTS.medium, fontSize: FONT_SIZES.base, color: COLORS.muted },
  manageBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    backgroundColor: COLORS.brandPrimary,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginTop: SPACING.lg,
  },
  manageText: { flex: 1, fontFamily: FONTS.bold, fontSize: FONT_SIZES.lg, color: COLORS.onBrandPrimary },
  sectionTitle: {
    fontFamily: FONTS.bold,
    fontSize: FONT_SIZES.xl,
    color: COLORS.onSurface,
    marginTop: SPACING.xl,
    marginBottom: SPACING.md,
  },
  emptyInq: {
    alignItems: "center",
    gap: SPACING.sm,
    padding: SPACING.xl,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyText: { fontFamily: FONTS.medium, fontSize: FONT_SIZES.base, color: COLORS.muted },
  inqCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  inqAvatar: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.brandSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  inqInitial: { fontFamily: FONTS.bold, fontSize: FONT_SIZES.lg, color: COLORS.onBrandSecondary },
  inqName: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.base, color: COLORS.onSurface },
  inqProp: { fontFamily: FONTS.regular, fontSize: FONT_SIZES.sm, color: COLORS.muted },
  inqMeta: { flexDirection: "row", marginTop: 2 },
  inqContact: { fontFamily: FONTS.medium, fontSize: FONT_SIZES.sm, color: COLORS.brandPrimary },
  inqDate: { fontFamily: FONTS.regular, fontSize: 11, color: COLORS.muted, alignSelf: "flex-start" },
  fab: {
    position: "absolute",
    right: SPACING.lg,
    width: 58,
    height: 58,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
    ...SHADOW.card,
  },
});
