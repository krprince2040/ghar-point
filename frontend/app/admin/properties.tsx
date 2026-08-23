import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet, FlatList, Pressable, Modal, RefreshControl } from "react-native";
import { Image } from "expo-image";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AdminApi, PropertyApi } from "@/src/api";
import { resolveImageUrl } from "@/src/api/client";
import { Property, PropertyStatus, PROPERTY_TYPE_LABEL } from "@/src/types";
import { LoadingState, ErrorState, EmptyState } from "@/src/components/States";
import { StatusBadge } from "@/src/components/StatusBadge";
import { useToast } from "@/src/context/ToastContext";
import { formatPrice } from "@/src/utils/format";
import { COLORS, FONTS, FONT_SIZES, RADIUS, SPACING, SHADOW, STATUS_STYLE } from "@/src/theme/theme";

const STATUSES: PropertyStatus[] = ["AVAILABLE", "SOLD", "RENTED", "INACTIVE"];
const FALLBACK =
  "https://images.pexels.com/photos/14998334/pexels-photo-14998334.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940";

export default function AdminProperties() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [items, setItems] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [statusTarget, setStatusTarget] = useState<Property | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Property | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await AdminApi.properties();
      setItems(res.properties);
    } catch (e: any) {
      setError(e?.message || "Failed to load properties");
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

  const changeStatus = async (status: PropertyStatus) => {
    if (!statusTarget) return;
    const id = statusTarget.property_id;
    setStatusTarget(null);
    try {
      await PropertyApi.changeStatus(id, status);
      toast.show(`Marked as ${STATUS_STYLE[status].label}`, "success");
      load();
    } catch {
      toast.show("Could not update status", "error");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.property_id;
    setDeleteTarget(null);
    try {
      await PropertyApi.remove(id);
      toast.show("Property deactivated", "success");
      load();
    } catch {
      toast.show("Could not deactivate property", "error");
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + SPACING.sm }]}>
        <Pressable onPress={() => router.back()} testID="props-back-button" hitSlop={10}>
          <Ionicons name="chevron-back" size={26} color={COLORS.onSurface} />
        </Pressable>
        <Text style={styles.heading}>Manage Properties</Text>
        <Pressable onPress={() => router.push("/admin/property-form")} testID="add-property-header" hitSlop={10}>
          <Ionicons name="add-circle" size={28} color={COLORS.brandPrimary} />
        </Pressable>
      </View>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(p) => p.property_id}
          renderItem={({ item }) => {
            const img = resolveImageUrl(item.cover_image || item.images?.[0]) || FALLBACK;
            return (
              <View style={styles.card} testID={`admin-property-${item.property_id}`}>
                <View style={styles.cardTop}>
                  <Image source={{ uri: img }} style={styles.thumb} contentFit="cover" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.price}>{formatPrice(item.price)}</Text>
                    <Text style={styles.type}>
                      {PROPERTY_TYPE_LABEL[item.type]} • {item.city}
                    </Text>
                    <View style={{ marginTop: 4 }}>
                      <StatusBadge status={item.status} />
                    </View>
                  </View>
                </View>
                <View style={styles.actions}>
                  <Pressable
                    style={styles.action}
                    onPress={() =>
                      router.push({ pathname: "/admin/property-form", params: { id: item.property_id } })
                    }
                    testID={`edit-${item.property_id}`}
                  >
                    <Ionicons name="create-outline" size={18} color={COLORS.brandPrimary} />
                    <Text style={styles.actionText}>Edit</Text>
                  </Pressable>
                  <Pressable
                    style={styles.action}
                    onPress={() => setStatusTarget(item)}
                    testID={`status-${item.property_id}`}
                  >
                    <Ionicons name="swap-horizontal-outline" size={18} color={COLORS.warning} />
                    <Text style={[styles.actionText, { color: COLORS.warning }]}>Status</Text>
                  </Pressable>
                  <Pressable
                    style={styles.action}
                    onPress={() => setDeleteTarget(item)}
                    testID={`delete-${item.property_id}`}
                  >
                    <Ionicons name="trash-outline" size={18} color={COLORS.error} />
                    <Text style={[styles.actionText, { color: COLORS.error }]}>Deactivate</Text>
                  </Pressable>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={{ height: 360 }}>
              <EmptyState
                title="No properties yet"
                message="Add your first listing to get started."
                icon="home-outline"
                actionLabel="Add Property"
                onAction={() => router.push("/admin/property-form")}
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

      {/* Status change modal */}
      <Modal visible={!!statusTarget} transparent animationType="fade" onRequestClose={() => setStatusTarget(null)}>
        <Pressable style={styles.modalWrap} onPress={() => setStatusTarget(null)}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Change status</Text>
            {STATUSES.map((s) => (
              <Pressable key={s} style={styles.statusOption} onPress={() => changeStatus(s)} testID={`set-status-${s}`}>
                <View style={[styles.statusDot, { backgroundColor: STATUS_STYLE[s].bg }]} />
                <Text style={styles.statusOptionText}>{STATUS_STYLE[s].label}</Text>
                {statusTarget?.status === s ? (
                  <Ionicons name="checkmark" size={20} color={COLORS.brandPrimary} />
                ) : null}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>

      {/* Delete confirm modal */}
      <Modal visible={!!deleteTarget} transparent animationType="fade" onRequestClose={() => setDeleteTarget(null)}>
        <View style={styles.modalWrap}>
          <View style={styles.confirmCard}>
            <View style={styles.confirmIcon}>
              <Ionicons name="warning-outline" size={28} color={COLORS.error} />
            </View>
            <Text style={styles.confirmTitle}>Deactivate property?</Text>
            <Text style={styles.confirmMsg}>
              "{deleteTarget?.title}" will be hidden from users. This is a soft delete and can be
              restored later.
            </Text>
            <View style={styles.confirmActions}>
              <Pressable style={styles.confirmCancel} onPress={() => setDeleteTarget(null)} testID="cancel-delete">
                <Text style={styles.confirmCancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.confirmDelete} onPress={confirmDelete} testID="confirm-delete">
                <Text style={styles.confirmDeleteText}>Deactivate</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    ...SHADOW.soft,
  },
  cardTop: { flexDirection: "row", gap: SPACING.md },
  thumb: { width: 88, height: 88, borderRadius: RADIUS.md, backgroundColor: COLORS.surfaceTertiary },
  title: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.lg, color: COLORS.onSurface },
  price: { fontFamily: FONTS.extrabold, fontSize: FONT_SIZES.lg, color: COLORS.brand, marginTop: 2 },
  type: { fontFamily: FONTS.regular, fontSize: FONT_SIZES.sm, color: COLORS.muted, marginTop: 1 },
  actions: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },
  action: { flexDirection: "row", alignItems: "center", gap: 4 },
  actionText: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.base, color: COLORS.brandPrimary },
  modalWrap: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", padding: SPACING.xl },
  sheet: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.lg },
  sheetTitle: { fontFamily: FONTS.bold, fontSize: FONT_SIZES.xl, color: COLORS.onSurface, marginBottom: SPACING.md },
  statusOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    paddingVertical: SPACING.md,
  },
  statusDot: { width: 14, height: 14, borderRadius: 7 },
  statusOptionText: { flex: 1, fontFamily: FONTS.semibold, fontSize: FONT_SIZES.lg, color: COLORS.onSurface },
  confirmCard: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.xl, alignItems: "center" },
  confirmIcon: {
    width: 60,
    height: 60,
    borderRadius: RADIUS.pill,
    backgroundColor: "#FDECEC",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: SPACING.md,
  },
  confirmTitle: { fontFamily: FONTS.bold, fontSize: FONT_SIZES.xl, color: COLORS.onSurface },
  confirmMsg: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZES.base,
    color: COLORS.muted,
    textAlign: "center",
    marginTop: SPACING.sm,
    lineHeight: 20,
  },
  confirmActions: { flexDirection: "row", gap: SPACING.md, marginTop: SPACING.xl, width: "100%" },
  confirmCancel: {
    flex: 1,
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmCancelText: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.lg, color: COLORS.onSurface },
  confirmDelete: {
    flex: 1,
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.error,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmDeleteText: { fontFamily: FONTS.bold, fontSize: FONT_SIZES.lg, color: "#FFFFFF" },
});
