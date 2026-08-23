import React, { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, TextInput, Pressable, Platform, Linking, Switch } from "react-native";
import { Image } from "expo-image";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useRouter, useLocalSearchParams, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";

import { PropertyApi } from "@/src/api";
import { resolveImageUrl } from "@/src/api/client";
import { PropertyType, PropertyStatus, Furnishing } from "@/src/types";
import { uploadImage } from "@/src/utils/upload";
import { useToast } from "@/src/context/ToastContext";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { COLORS, FONTS, FONT_SIZES, RADIUS, SPACING } from "@/src/theme/theme";

const TYPES: { k: PropertyType; l: string }[] = [
  { k: "PG", l: "PG" },
  { k: "FLAT", l: "Flat" },
  { k: "LAND", l: "Land" },
  { k: "LAND_HOUSE", l: "Land + House" },
];
const STATUSES: PropertyStatus[] = ["AVAILABLE", "SOLD", "RENTED", "INACTIVE"];
const FURN: { k: Furnishing; l: string }[] = [
  { k: "FURNISHED", l: "Furnished" },
  { k: "SEMI_FURNISHED", l: "Semi" },
  { k: "UNFURNISHED", l: "Unfurnished" },
];

function Field({ label, ...props }: any) {
  return (
    <View style={{ marginBottom: SPACING.md }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        placeholderTextColor={COLORS.muted}
        {...props}
      />
    </View>
  );
}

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

export default function PropertyForm() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const isEdit = !!id;

  const [type, setType] = useState<PropertyType>("FLAT");
  const [status, setStatus] = useState<PropertyStatus>("AVAILABLE");
  const [furnishing, setFurnishing] = useState<Furnishing | undefined>();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [city, setCity] = useState("");
  const [locality, setLocality] = useState("");
  const [address, setAddress] = useState("");
  const [pincode, setPincode] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [area, setArea] = useState("");
  const [bhk, setBhk] = useState("");
  const [bedrooms, setBedrooms] = useState("");
  const [bathrooms, setBathrooms] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [parking, setParking] = useState(false);
  const [featured, setFeatured] = useState(false);
  const [ownerVerified, setOwnerVerified] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadingProp, setLoadingProp] = useState(isEdit);

  const loadForEdit = useCallback(async () => {
    if (!id) return;
    try {
      const res = await PropertyApi.get(String(id));
      const p = res.property;
      setType(p.type);
      setStatus(p.status);
      setFurnishing(p.furnishing || undefined);
      setTitle(p.title);
      setDescription(p.description || "");
      setPrice(p.price ? String(p.price) : "");
      setCity(p.city || "");
      setLocality(p.locality || "");
      setAddress(p.address || "");
      setPincode(p.pincode || "");
      setLatitude(p.latitude != null ? String(p.latitude) : "");
      setLongitude(p.longitude != null ? String(p.longitude) : "");
      setArea(p.area != null ? String(p.area) : "");
      setBhk(p.bhk != null ? String(p.bhk) : "");
      setBedrooms(p.bedrooms != null ? String(p.bedrooms) : "");
      setBathrooms(p.bathrooms != null ? String(p.bathrooms) : "");
      setOwnerName(p.owner_name || "");
      setOwnerPhone(p.owner_phone || "");
      setParking(!!p.parking);
      setFeatured(!!p.featured);
      setOwnerVerified(!!p.owner_verified);
      setImages(p.images || []);
    } catch {
      toast.show("Could not load property", "error");
      router.back();
    } finally {
      setLoadingProp(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadForEdit();
    }, [loadForEdit])
  );

  const pickImages = async () => {
    if (Platform.OS !== "web") {
      const perm = await ImagePicker.getMediaLibraryPermissionsAsync();
      let status = perm.status;
      if (status !== "granted" && perm.canAskAgain) {
        const req = await ImagePicker.requestMediaLibraryPermissionsAsync();
        status = req.status;
      }
      if (status !== "granted") {
        toast.show("Photo access denied. Enable it in Settings.", "error");
        Linking.openSettings().catch(() => {});
        return;
      }
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      quality: 0.7,
    });
    if (result.canceled) return;
    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const asset of result.assets) {
        const res = await uploadImage(asset.uri);
        uploaded.push(res.url);
      }
      setImages((prev) => [...prev, ...uploaded]);
      toast.show(`${uploaded.length} image(s) added`, "success");
    } catch (e: any) {
      toast.show(e?.message || "Image upload failed", "error");
    } finally {
      setUploading(false);
    }
  };

  const removeImage = (idx: number) => setImages((prev) => prev.filter((_, i) => i !== idx));

  const save = async () => {
    if (!title.trim()) {
      toast.show("Property title is required", "error");
      return;
    }
    if (!price.trim() || isNaN(Number(price))) {
      toast.show("Enter a valid price", "error");
      return;
    }
    setSaving(true);
    const payload = {
      title: title.trim(),
      type,
      status,
      furnishing,
      description: description.trim(),
      price: Number(price),
      city: city.trim(),
      locality: locality.trim(),
      address: address.trim(),
      pincode: pincode.trim(),
      latitude: latitude ? Number(latitude) : undefined,
      longitude: longitude ? Number(longitude) : undefined,
      area: area ? Number(area) : undefined,
      bhk: bhk ? Number(bhk) : undefined,
      bedrooms: bedrooms ? Number(bedrooms) : undefined,
      bathrooms: bathrooms ? Number(bathrooms) : undefined,
      parking,
      featured,
      images,
      cover_image: images[0],
      owner_name: ownerName.trim() || undefined,
      owner_phone: ownerPhone.trim() || undefined,
      owner_verified: ownerVerified,
    };
    try {
      if (isEdit) {
        await PropertyApi.update(String(id), payload as any);
        toast.show("Property updated", "success");
      } else {
        await PropertyApi.create(payload as any);
        toast.show("Property added", "success");
      }
      router.back();
    } catch (e: any) {
      toast.show(e?.message || "Could not save property", "error");
    } finally {
      setSaving(false);
    }
  };

  const showResidential = type !== "LAND";

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + SPACING.sm }]}>
        <Pressable onPress={() => router.back()} testID="form-back-button" hitSlop={10}>
          <Ionicons name="chevron-back" size={26} color={COLORS.onSurface} />
        </Pressable>
        <Text style={styles.heading}>{isEdit ? "Edit Property" : "Add Property"}</Text>
        <View style={{ width: 26 }} />
      </View>

      <KeyboardAwareScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: SPACING.lg, paddingBottom: insets.bottom + SPACING.xxl }}
        bottomOffset={20}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.section}>Property type</Text>
        <View style={styles.wrap}>
          {TYPES.map((t) => (
            <Chip key={t.k} testID={`form-type-${t.k}`} label={t.l} active={type === t.k} onPress={() => setType(t.k)} />
          ))}
        </View>

        <Text style={[styles.section, { marginTop: SPACING.lg }]}>Basic information</Text>
        <Field
          label="Title *"
          testID="form-title"
          placeholder="e.g. 2 BHK Flat in Gachibowli"
          value={title}
          onChangeText={setTitle}
        />
        <Field
          label="Description"
          testID="form-description"
          placeholder="Describe the property..."
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
          style={[styles.input, styles.textarea]}
        />
        <Field
          label="Price (₹) *"
          testID="form-price"
          placeholder="e.g. 4500000"
          keyboardType="number-pad"
          value={price}
          onChangeText={setPrice}
        />

        <Text style={[styles.section, { marginTop: SPACING.sm }]}>Location</Text>
        <Field label="City" testID="form-city" placeholder="e.g. Hyderabad" value={city} onChangeText={setCity} />
        <Field
          label="Locality"
          testID="form-locality"
          placeholder="e.g. Gachibowli"
          value={locality}
          onChangeText={setLocality}
        />
        <Field
          label="Address"
          testID="form-address"
          placeholder="Full address"
          value={address}
          onChangeText={setAddress}
        />
        <View style={styles.row2}>
          <View style={{ flex: 1 }}>
            <Field
              label="Pincode"
              testID="form-pincode"
              placeholder="500032"
              keyboardType="number-pad"
              value={pincode}
              onChangeText={setPincode}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Area (sqft)"
              testID="form-area"
              placeholder="1250"
              keyboardType="number-pad"
              value={area}
              onChangeText={setArea}
            />
          </View>
        </View>
        <View style={styles.row2}>
          <View style={{ flex: 1 }}>
            <Field
              label="Latitude"
              testID="form-lat"
              placeholder="17.4401"
              keyboardType="numbers-and-punctuation"
              value={latitude}
              onChangeText={setLatitude}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Longitude"
              testID="form-lng"
              placeholder="78.3489"
              keyboardType="numbers-and-punctuation"
              value={longitude}
              onChangeText={setLongitude}
            />
          </View>
        </View>

        {showResidential ? (
          <>
            <Text style={[styles.section, { marginTop: SPACING.sm }]}>Property details</Text>
            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <Field label="BHK" testID="form-bhk" placeholder="2" keyboardType="number-pad" value={bhk} onChangeText={setBhk} />
              </View>
              <View style={{ flex: 1 }}>
                <Field
                  label="Bedrooms"
                  testID="form-bedrooms"
                  placeholder="2"
                  keyboardType="number-pad"
                  value={bedrooms}
                  onChangeText={setBedrooms}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Field
                  label="Bathrooms"
                  testID="form-bathrooms"
                  placeholder="2"
                  keyboardType="number-pad"
                  value={bathrooms}
                  onChangeText={setBathrooms}
                />
              </View>
            </View>
            <Text style={styles.label}>Furnishing</Text>
            <View style={styles.wrap}>
              {FURN.map((f) => (
                <Chip
                  key={f.k}
                  testID={`form-furnishing-${f.k}`}
                  label={f.l}
                  active={furnishing === f.k}
                  onPress={() => setFurnishing(furnishing === f.k ? undefined : f.k)}
                />
              ))}
            </View>
          </>
        ) : null}

        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>Parking available</Text>
          <Switch
            testID="form-parking"
            value={parking}
            onValueChange={setParking}
            trackColor={{ true: COLORS.brandPrimary, false: COLORS.borderStrong }}
            thumbColor="#FFF"
          />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>Featured listing</Text>
          <Switch
            testID="form-featured"
            value={featured}
            onValueChange={setFeatured}
            trackColor={{ true: COLORS.brandPrimary, false: COLORS.borderStrong }}
            thumbColor="#FFF"
          />
        </View>

        <Text style={[styles.section, { marginTop: SPACING.sm }]}>Owner contact</Text>
        <Field
          label="Owner name"
          testID="form-owner-name"
          placeholder="e.g. Ghar Point"
          value={ownerName}
          onChangeText={setOwnerName}
        />
        <Field
          label="Owner WhatsApp (with country code)"
          testID="form-owner-phone"
          placeholder="e.g. 916303766372"
          keyboardType="number-pad"
          value={ownerPhone}
          onChangeText={setOwnerPhone}
        />
        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.toggleLabel}>Verified owner</Text>
            <Text style={styles.toggleHint}>Show a green tick once you've confirmed this number</Text>
          </View>
          <Switch
            testID="form-owner-verified"
            value={ownerVerified}
            onValueChange={setOwnerVerified}
            trackColor={{ true: COLORS.success, false: COLORS.borderStrong }}
            thumbColor="#FFF"
          />
        </View>

        <Text style={[styles.section, { marginTop: SPACING.sm }]}>Images</Text>
        <View style={styles.imagesWrap}>
          {images.map((img, i) => (
            <View key={i} style={styles.imgThumb}>
              <Image source={{ uri: resolveImageUrl(img) }} style={styles.imgThumbImg} contentFit="cover" />
              {i === 0 ? (
                <View style={styles.coverTag}>
                  <Text style={styles.coverTagText}>Cover</Text>
                </View>
              ) : null}
              <Pressable style={styles.removeImg} onPress={() => removeImage(i)} testID={`remove-image-${i}`}>
                <Ionicons name="close" size={14} color="#FFF" />
              </Pressable>
            </View>
          ))}
          <Pressable style={styles.addImg} onPress={pickImages} disabled={uploading} testID="add-image-button">
            <Ionicons name={uploading ? "cloud-upload-outline" : "add"} size={26} color={COLORS.brandPrimary} />
            <Text style={styles.addImgText}>{uploading ? "Uploading..." : "Add"}</Text>
          </Pressable>
        </View>

        <Text style={[styles.section, { marginTop: SPACING.lg }]}>Status</Text>
        <View style={styles.wrap}>
          {STATUSES.map((s) => (
            <Chip
              key={s}
              testID={`form-status-${s}`}
              label={s.charAt(0) + s.slice(1).toLowerCase()}
              active={status === s}
              onPress={() => setStatus(s)}
            />
          ))}
        </View>

        <PrimaryButton
          label={isEdit ? "Update Property" : "Add Property"}
          onPress={save}
          loading={saving}
          testID="save-property-button"
          style={{ marginTop: SPACING.xl }}
        />
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  heading: { fontFamily: FONTS.bold, fontSize: FONT_SIZES.xl, color: COLORS.onSurface },
  section: {
    fontFamily: FONTS.bold,
    fontSize: FONT_SIZES.lg,
    color: COLORS.onSurface,
    marginBottom: SPACING.md,
  },
  label: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZES.base,
    color: COLORS.onSurfaceSecondary,
    marginBottom: SPACING.xs,
  },
  input: {
    height: 50,
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg,
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZES.base,
    color: COLORS.onSurface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  textarea: { height: 110, paddingTop: SPACING.md, textAlignVertical: "top" },
  row2: { flexDirection: "row", gap: SPACING.md },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm, marginBottom: SPACING.sm },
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
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  toggleLabel: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.lg, color: COLORS.onSurface },
  toggleHint: { fontFamily: FONTS.regular, fontSize: FONT_SIZES.sm, color: COLORS.muted, marginTop: 1 },
  imagesWrap: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.md },
  imgThumb: { width: 92, height: 92, borderRadius: RADIUS.md, overflow: "hidden", backgroundColor: COLORS.surfaceTertiary },
  imgThumbImg: { width: "100%", height: "100%" },
  coverTag: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.brandPrimary,
    paddingVertical: 2,
    alignItems: "center",
  },
  coverTagText: { fontFamily: FONTS.bold, fontSize: 10, color: "#FFF" },
  removeImg: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  addImg: {
    width: 92,
    height: 92,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.brandPrimary,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.brandSecondary,
  },
  addImgText: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.sm, color: COLORS.brandPrimary },
});
