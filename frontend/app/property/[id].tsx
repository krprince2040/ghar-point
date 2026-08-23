import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  FlatList,
  Dimensions,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";

import { PropertyApi, UserApi, ConfigApi } from "@/src/api";
import { resolveImageUrl } from "@/src/api/client";
import { ApiError } from "@/src/api/client";
import { Property, PROPERTY_TYPE_LABEL, FURNISHING_LABEL } from "@/src/types";
import { useAuth } from "@/src/context/AuthContext";
import { useToast } from "@/src/context/ToastContext";
import { LoadingState, ErrorState } from "@/src/components/States";
import { StatusBadge } from "@/src/components/StatusBadge";
import { formatPrice } from "@/src/utils/format";
import { openWhatsApp, openMap, openDialer } from "@/src/utils/whatsapp";
import { COLORS, FONTS, FONT_SIZES, RADIUS, SPACING, SHADOW } from "@/src/theme/theme";

const { width } = Dimensions.get("window");
const FALLBACK =
  "https://images.pexels.com/photos/14998334/pexels-photo-14998334.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940";

function Feature({ icon, label, value }: any) {
  return (
    <View style={styles.feature}>
      <View style={styles.featureIcon}>
        <Ionicons name={icon} size={18} color={COLORS.brandPrimary} />
      </View>
      <View>
        <Text style={styles.featureValue}>{value}</Text>
        <Text style={styles.featureLabel}>{label}</Text>
      </View>
    </View>
  );
}

export default function PropertyDetails() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const toast = useToast();

  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [interested, setInterested] = useState(false);
  const [interestLoading, setInterestLoading] = useState(false);
  const [activeImg, setActiveImg] = useState(0);
  const [whatsappNumber, setWhatsappNumber] = useState<string>("");

  const load = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      const res = await PropertyApi.get(String(id));
      setProperty(res.property);
      const cfg = await ConfigApi.get().catch(() => null);
      if (cfg) setWhatsappNumber(cfg.whatsapp_number);
      if (user) {
        const mine = await UserApi.interests().catch(() => null);
        if (mine) setInterested(mine.interests.some((i) => i.property.property_id === id));
      }
    } catch (e: any) {
      setError(e?.message || "Property not found");
    } finally {
      setLoading(false);
    }
  }, [id, user]);

  useEffect(() => {
    load();
  }, [load]);

  const onInterest = async () => {
    if (!user) {
      toast.show("Please login to show interest", "info");
      router.push("/auth/login");
      return;
    }
    if (interested) return;
    setInterestLoading(true);
    try {
      const res = await PropertyApi.showInterest(String(id));
      setInterested(true);
      if (Platform.OS !== "web")
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      toast.show(res.message, "success");
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setInterested(true);
        toast.show("You've already shown interest", "info");
      } else {
        toast.show(e instanceof ApiError ? e.message : "Could not send interest", "error");
      }
    } finally {
      setInterestLoading(false);
    }
  };

  const onWhatsApp = async () => {
    if (!property) return;
    const phone = property.owner_phone || whatsappNumber;
    const msg = `Hi, I am interested in the property listed on Ghar Point: ${property.title}.`;
    const ok = await openWhatsApp(phone, msg);
    if (!ok) toast.show("WhatsApp is not available on this device", "error");
  };

  const onCall = async () => {
    if (!property) return;
    const phone = property.owner_phone || whatsappNumber;
    const ok = await openDialer(phone);
    if (!ok) toast.show("Calling is not available on this device", "error");
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <LoadingState label="Loading property..." />
      </View>
    );
  }
  if (error || !property) {
    return (
      <View style={styles.container}>
        <View style={[styles.floatBack, { top: insets.top + SPACING.sm }]}>
          <Pressable onPress={() => router.back()} style={styles.backBtn} testID="detail-back-button">
            <Ionicons name="chevron-back" size={24} color={COLORS.onSurface} />
          </Pressable>
        </View>
        <ErrorState message={error || "Property unavailable"} onRetry={load} />
      </View>
    );
  }

  const images = property.images?.length ? property.images : [property.cover_image || FALLBACK];
  const specs: { icon: any; label: string; value: string }[] = [];
  if (property.bhk) specs.push({ icon: "bed-outline", label: "Config", value: `${property.bhk} BHK` });
  if (property.bathrooms)
    specs.push({ icon: "water-outline", label: "Bathrooms", value: String(property.bathrooms) });
  if (property.area)
    specs.push({ icon: "resize-outline", label: "Area", value: `${property.area} sqft` });
  specs.push({ icon: "home-outline", label: "Type", value: PROPERTY_TYPE_LABEL[property.type] });

  // Per-listing owner contact (masked for privacy), falls back to app default.
  const rawPhone = (property.owner_phone || whatsappNumber || "").replace(/[^0-9]/g, "");
  const ownerContact = rawPhone
    ? `+${rawPhone.slice(0, 2)} ${rawPhone.slice(2, 6)}••••${rawPhone.slice(-2)}`
    : "";

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        {/* Gallery */}
        <View style={styles.gallery}>
          <FlatList
            data={images}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(u, i) => `${i}`}
            onMomentumScrollEnd={(e) =>
              setActiveImg(Math.round(e.nativeEvent.contentOffset.x / width))
            }
            renderItem={({ item }) => (
              <Image
                source={{ uri: resolveImageUrl(item) || FALLBACK }}
                style={{ width, height: 320 }}
                contentFit="cover"
                transition={200}
              />
            )}
          />
          <LinearGradient colors={["rgba(0,0,0,0.4)", "transparent"]} style={styles.galleryScrim} pointerEvents="none" />
          {images.length > 1 ? (
            <View style={styles.dots}>
              {images.map((_, i) => (
                <View key={i} style={[styles.dot, i === activeImg && styles.dotActive]} />
              ))}
            </View>
          ) : null}
          <View style={styles.statusOverlay}>
            <StatusBadge status={property.status} testID="detail-status-badge" />
          </View>
        </View>

        <View style={[styles.floatBack, { top: insets.top + SPACING.sm }]}>
          <Pressable onPress={() => router.back()} style={styles.backBtn} testID="detail-back-button">
            <Ionicons name="chevron-back" size={24} color={COLORS.onSurface} />
          </Pressable>
        </View>

        <View style={styles.body}>
          <View style={styles.typePill}>
            <Text style={styles.typePillText}>{PROPERTY_TYPE_LABEL[property.type]}</Text>
          </View>
          <Text style={styles.price}>{formatPrice(property.price)}</Text>
          <Text style={styles.title}>{property.title}</Text>
          <View style={styles.locRow}>
            <Ionicons name="location-outline" size={16} color={COLORS.muted} />
            <Text style={styles.loc}>
              {[property.address, property.locality, property.city, property.pincode]
                .filter(Boolean)
                .join(", ")}
            </Text>
          </View>

          {/* Feature grid */}
          <View style={styles.featureGrid}>
            {specs.map((s, i) => (
              <Feature key={i} icon={s.icon} label={s.label} value={s.value} />
            ))}
          </View>

          {/* Description */}
          {property.description ? (
            <>
              <Text style={styles.sectionTitle}>Description</Text>
              <Text style={styles.description}>{property.description}</Text>
            </>
          ) : null}

          {/* Details */}
          <Text style={styles.sectionTitle}>Property details</Text>
          <View style={styles.detailCard}>
            {property.furnishing ? (
              <DetailRow label="Furnishing" value={FURNISHING_LABEL[property.furnishing]} />
            ) : null}
            {property.floor != null ? (
              <DetailRow
                label="Floor"
                value={`${property.floor}${property.total_floors ? ` of ${property.total_floors}` : ""}`}
              />
            ) : null}
            {property.parking != null ? (
              <DetailRow label="Parking" value={property.parking ? "Available" : "Not available"} />
            ) : null}
            {property.property_age ? (
              <DetailRow label="Property age" value={property.property_age} />
            ) : null}
            {property.bedrooms ? <DetailRow label="Bedrooms" value={String(property.bedrooms)} /> : null}
            <DetailRow label="Status" value={property.status} last />
          </View>

          {/* Location / Map */}
          {property.latitude != null && property.longitude != null ? (
            <>
              <Text style={styles.sectionTitle}>Location</Text>
              <Pressable
                style={styles.mapCard}
                onPress={() => openMap(property.latitude, property.longitude, property.title)}
                testID="open-map-button"
              >
                <View style={styles.mapIcon}>
                  <Ionicons name="map-outline" size={24} color={COLORS.brandPrimary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.mapTitle}>{property.locality || property.city}</Text>
                  <Text style={styles.mapSub}>Tap to view on map</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
              </Pressable>
            </>
          ) : null}

          {/* Owner */}
          <Text style={styles.sectionTitle}>Listed by</Text>
          <View style={styles.ownerCard}>
            <View style={styles.ownerAvatar}>
              <Ionicons name="business-outline" size={22} color={COLORS.onBrandSecondary} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.ownerNameRow}>
                <Text style={styles.ownerName}>{property.owner_name || "Ghar Point"}</Text>
                {property.owner_verified ? (
                  <View style={styles.verifiedPill} testID="owner-verified-badge">
                    <Ionicons name="checkmark-circle" size={14} color={COLORS.success} />
                    <Text style={styles.verifiedText}>Verified</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.ownerSub}>
                {ownerContact ? `Contact: ${ownerContact}` : "Verified listing"}
              </Text>
            </View>
            <Pressable style={styles.ownerCallBtn} onPress={onCall} testID="owner-call-button">
              <Ionicons name="call" size={20} color={COLORS.brandPrimary} />
            </Pressable>
            <Pressable style={styles.ownerWhatsBtn} onPress={onWhatsApp} testID="owner-whatsapp-button">
              <Ionicons name="logo-whatsapp" size={22} color={COLORS.whatsapp} />
            </Pressable>
          </View>
        </View>
      </ScrollView>

      {/* Sticky action bar */}
      <View style={[styles.actionBar, { paddingBottom: Math.max(insets.bottom, SPACING.md) }]}>
        <Pressable style={styles.callBtn} onPress={onCall} testID="call-button">
          <Ionicons name="call" size={22} color={COLORS.brandPrimary} />
        </Pressable>
        <Pressable style={styles.whatsappBtn} onPress={onWhatsApp} testID="whatsapp-button">
          <Ionicons name="logo-whatsapp" size={22} color="#FFFFFF" />
          <Text style={styles.whatsappText}>WhatsApp</Text>
        </Pressable>
        <Pressable
          style={[styles.interestBtn, interested && styles.interestedBtn]}
          onPress={onInterest}
          disabled={interestLoading}
          testID="interest-button"
        >
          <Ionicons
            name={interested ? "checkmark-circle" : "heart"}
            size={20}
            color={interested ? COLORS.brandPrimary : "#FFFFFF"}
          />
          <Text style={[styles.interestText, interested && { color: COLORS.brandPrimary }]}>
            {interestLoading ? "Sending..." : interested ? "Interested" : "I'm Interested"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function DetailRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.detailRow, !last && styles.detailBorder]}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.surface },
  gallery: { height: 320, backgroundColor: COLORS.surfaceTertiary },
  galleryScrim: { position: "absolute", top: 0, left: 0, right: 0, height: 100 },
  dots: {
    position: "absolute",
    bottom: SPACING.md,
    alignSelf: "center",
    flexDirection: "row",
    gap: 6,
  },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.5)" },
  dotActive: { backgroundColor: "#FFFFFF", width: 18 },
  statusOverlay: { position: "absolute", bottom: SPACING.md, right: SPACING.lg },
  floatBack: { position: "absolute", left: SPACING.lg },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.pill,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
    ...SHADOW.soft,
  },
  body: { padding: SPACING.lg },
  typePill: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.brandSecondary,
    paddingHorizontal: SPACING.md,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    marginBottom: SPACING.sm,
  },
  typePillText: { fontFamily: FONTS.bold, fontSize: FONT_SIZES.sm, color: COLORS.onBrandSecondary },
  price: { fontFamily: FONTS.extrabold, fontSize: FONT_SIZES.xxxl, color: COLORS.brand },
  title: { fontFamily: FONTS.bold, fontSize: FONT_SIZES.xxl, color: COLORS.onSurface, marginTop: 2 },
  locRow: { flexDirection: "row", alignItems: "flex-start", gap: 4, marginTop: SPACING.sm },
  loc: { flex: 1, fontFamily: FONTS.regular, fontSize: FONT_SIZES.base, color: COLORS.muted, lineHeight: 20 },
  featureGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.md,
    marginTop: SPACING.xl,
  },
  feature: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    width: (width - SPACING.lg * 2 - SPACING.md) / 2,
    backgroundColor: COLORS.surfaceSecondary,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
  },
  featureIcon: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.brandSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  featureValue: { fontFamily: FONTS.bold, fontSize: FONT_SIZES.lg, color: COLORS.onSurface },
  featureLabel: { fontFamily: FONTS.regular, fontSize: FONT_SIZES.sm, color: COLORS.muted },
  sectionTitle: {
    fontFamily: FONTS.bold,
    fontSize: FONT_SIZES.xl,
    color: COLORS.onSurface,
    marginTop: SPACING.xl,
    marginBottom: SPACING.md,
  },
  description: { fontFamily: FONTS.regular, fontSize: FONT_SIZES.lg, color: COLORS.onSurfaceSecondary, lineHeight: 24 },
  detailCard: {
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.lg,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: SPACING.md,
  },
  detailBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  detailLabel: { fontFamily: FONTS.medium, fontSize: FONT_SIZES.base, color: COLORS.muted },
  detailValue: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.base, color: COLORS.onSurface },
  mapCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
  },
  mapIcon: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.brandSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  mapTitle: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.lg, color: COLORS.onSurface },
  mapSub: { fontFamily: FONTS.regular, fontSize: FONT_SIZES.base, color: COLORS.muted },
  ownerCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
  },
  ownerAvatar: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.brandSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  ownerName: { fontFamily: FONTS.bold, fontSize: FONT_SIZES.lg, color: COLORS.onSurface },
  ownerNameRow: { flexDirection: "row", alignItems: "center", gap: SPACING.sm, flexWrap: "wrap" },
  verifiedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "#E7F6EE",
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  verifiedText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.success },
  ownerSub: { fontFamily: FONTS.regular, fontSize: FONT_SIZES.base, color: COLORS.muted },
  ownerCallBtn: {
    width: 46,
    height: 46,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.brandSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  ownerWhatsBtn: {
    width: 46,
    height: 46,
    borderRadius: RADIUS.pill,
    backgroundColor: "#E7F9EE",
    alignItems: "center",
    justifyContent: "center",
  },
  actionBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },
  whatsappBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
    height: 52,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.whatsapp,
  },
  callBtn: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.brandSecondary,
    borderWidth: 1.5,
    borderColor: COLORS.brandPrimary,
  },
  whatsappText: { fontFamily: FONTS.bold, fontSize: FONT_SIZES.lg, color: "#FFFFFF" },
  interestBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
    height: 52,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.brandPrimary,
  },
  interestedBtn: {
    backgroundColor: COLORS.brandSecondary,
    borderWidth: 1.5,
    borderColor: COLORS.brandPrimary,
  },
  interestText: { fontFamily: FONTS.bold, fontSize: FONT_SIZES.lg, color: "#FFFFFF" },
});
