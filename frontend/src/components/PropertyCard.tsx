import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, FONTS, FONT_SIZES, RADIUS, SPACING, SHADOW } from "@/src/theme/theme";
import { Property, PROPERTY_TYPE_LABEL } from "@/src/types";
import { formatPrice } from "@/src/utils/format";
import { resolveImageUrl } from "@/src/api/client";
import { StatusBadge } from "./StatusBadge";

const FALLBACK =
  "https://images.pexels.com/photos/14998334/pexels-photo-14998334.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940";

function specText(p: Property): string {
  const parts: string[] = [];
  if (p.bhk) parts.push(`${p.bhk} BHK`);
  if (p.bathrooms) parts.push(`${p.bathrooms} Bath`);
  if (p.area) parts.push(`${p.area} sqft`);
  return parts.join("  •  ");
}

export function PropertyCard({
  property,
  onPress,
  testID,
}: {
  property: Property;
  onPress: () => void;
  testID?: string;
}) {
  const img = resolveImageUrl(property.cover_image || property.images?.[0]) || FALLBACK;
  const specs = specText(property);
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}
    >
      <View style={styles.imageWrap}>
        <Image source={{ uri: img }} style={styles.image} contentFit="cover" transition={200} />
        <LinearGradient
          colors={["rgba(0,0,0,0.35)", "transparent"]}
          style={styles.topScrim}
          pointerEvents="none"
        />
        <View style={styles.badgeRow}>
          <View style={styles.typePill}>
            <Text style={styles.typePillText}>{PROPERTY_TYPE_LABEL[property.type]}</Text>
          </View>
          <StatusBadge status={property.status} />
        </View>
      </View>
      <View style={styles.body}>
        <Text style={styles.price}>{formatPrice(property.price)}</Text>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1}>
            {property.title}
          </Text>
          {property.owner_verified ? (
            <Ionicons name="checkmark-circle" size={16} color={COLORS.success} testID="card-verified-tick" />
          ) : null}
        </View>
        <View style={styles.locationRow}>
          <Ionicons name="location-outline" size={14} color={COLORS.muted} />
          <Text style={styles.location} numberOfLines={1}>
            {property.locality ? `${property.locality}, ${property.city}` : property.city}
          </Text>
        </View>
        {specs ? <Text style={styles.specs}>{specs}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW.card,
  },
  imageWrap: {
    width: "100%",
    height: 190,
    backgroundColor: COLORS.surfaceTertiary,
  },
  image: { width: "100%", height: "100%" },
  topScrim: { position: "absolute", top: 0, left: 0, right: 0, height: 70 },
  badgeRow: {
    position: "absolute",
    top: SPACING.md,
    left: SPACING.md,
    right: SPACING.md,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  typePill: {
    backgroundColor: "rgba(255,255,255,0.92)",
    paddingHorizontal: SPACING.md,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  typePillText: {
    fontFamily: FONTS.bold,
    fontSize: FONT_SIZES.sm,
    color: COLORS.brand,
  },
  body: { padding: SPACING.lg, gap: 3 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  price: {
    fontFamily: FONTS.extrabold,
    fontSize: FONT_SIZES.xl,
    color: COLORS.brand,
  },
  title: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZES.lg,
    color: COLORS.onSurface,
    flexShrink: 1,
  },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 3, marginTop: 2 },
  location: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZES.base,
    color: COLORS.muted,
    flex: 1,
  },
  specs: {
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZES.base,
    color: COLORS.onSurfaceSecondary,
    marginTop: SPACING.xs,
  },
});
