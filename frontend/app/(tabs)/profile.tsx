import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Modal,
  TextInput,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/src/context/AuthContext";
import { useToast } from "@/src/context/ToastContext";
import { UserApi } from "@/src/api";
import { resolveImageUrl } from "@/src/api/client";
import { EmptyState } from "@/src/components/States";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { COLORS, FONTS, FONT_SIZES, RADIUS, SPACING, SHADOW } from "@/src/theme/theme";

const METHOD_LABEL: Record<string, string> = {
  google: "Google",
  mobile: "Mobile OTP",
  admin: "Admin",
};

function Row({ icon, label, value, onPress, testID, danger }: any) {
  return (
    <Pressable style={styles.row} onPress={onPress} disabled={!onPress} testID={testID}>
      <View style={[styles.rowIcon, danger && { backgroundColor: "#FDECEC" }]}>
        <Ionicons name={icon} size={20} color={danger ? COLORS.error : COLORS.brandPrimary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowLabel, danger && { color: COLORS.error }]}>{label}</Text>
        {value ? <Text style={styles.rowValue}>{value}</Text> : null}
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={18} color={COLORS.muted} /> : null}
    </Pressable>
  );
}

export default function Profile() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, isAdmin, logout, setUser } = useAuth();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name || "");
  const [saving, setSaving] = useState(false);

  if (!user) {
    return (
      <View style={styles.container}>
        <View style={[styles.header, { paddingTop: insets.top + SPACING.sm }]}>
          <Text style={styles.heading}>Profile</Text>
        </View>
        <EmptyState
          title="You're browsing as guest"
          message="Login to manage your profile and interests."
          icon="person-outline"
          actionLabel="Login / Sign up"
          onAction={() => router.push("/auth/login")}
        />
      </View>
    );
  }

  const initials = (user.name || "U")
    .split(" ")
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const saveName = async () => {
    if (!name.trim()) {
      toast.show("Name cannot be empty", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await UserApi.updateProfile({ name: name.trim() });
      setUser(res.user);
      setEditing(false);
      toast.show("Profile updated", "success");
    } catch {
      toast.show("Could not update profile", "error");
    } finally {
      setSaving(false);
    }
  };

  const onLogout = async () => {
    await logout();
    toast.show("Logged out", "info");
    router.replace("/(tabs)");
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + SPACING.sm }]}>
        <Text style={styles.heading}>Profile</Text>
      </View>
      <ScrollView
        contentContainerStyle={{ padding: SPACING.lg, paddingBottom: SPACING.xxl }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.profileCard}>
          {user.picture ? (
            <Image source={{ uri: resolveImageUrl(user.picture) }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
          )}
          <Text style={styles.name}>{user.name || "Ghar Point User"}</Text>
          <View style={styles.methodBadge}>
            <Ionicons name="shield-checkmark" size={13} color={COLORS.onBrandSecondary} />
            <Text style={styles.methodText}>
              {METHOD_LABEL[user.login_method || ""] || "Member"}
            </Text>
          </View>
          <Pressable style={styles.editBtn} onPress={() => setEditing(true)} testID="edit-profile-button">
            <Ionicons name="create-outline" size={16} color={COLORS.brandPrimary} />
            <Text style={styles.editText}>Edit profile</Text>
          </Pressable>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Account</Text>
          <View style={styles.card}>
            <Row icon="mail-outline" label="Email" value={user.email || "Not provided"} />
            <View style={styles.sep} />
            <Row icon="call-outline" label="Mobile" value={user.mobile ? `+${user.mobile}` : "Not provided"} />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Activity</Text>
          <View style={styles.card}>
            <Row
              icon="heart-outline"
              label="My Interested Properties"
              onPress={() => router.push("/(tabs)/interests")}
              testID="profile-interests-link"
            />
            {isAdmin ? (
              <>
                <View style={styles.sep} />
                <Row
                  icon="grid-outline"
                  label="Admin Dashboard"
                  onPress={() => router.push("/admin")}
                  testID="profile-admin-link"
                />
              </>
            ) : null}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.card}>
            <Row icon="log-out-outline" label="Logout" onPress={onLogout} testID="logout-button" danger />
          </View>
        </View>
      </ScrollView>

      <Modal visible={editing} transparent animationType="fade" onRequestClose={() => setEditing(false)}>
        <KeyboardAvoidingView
          style={styles.modalWrap}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit name</Text>
            <TextInput
              testID="edit-name-input"
              style={styles.modalInput}
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor={COLORS.muted}
              autoFocus
            />
            <View style={styles.modalActions}>
              <Pressable style={styles.cancelBtn} onPress={() => setEditing(false)} testID="cancel-edit">
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <PrimaryButton
                label="Save"
                onPress={saveName}
                loading={saving}
                testID="save-name-button"
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
  profileCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    padding: SPACING.xl,
    ...SHADOW.soft,
  },
  avatar: { width: 84, height: 84, borderRadius: RADIUS.pill },
  avatarFallback: {
    width: 84,
    height: 84,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.brandSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontFamily: FONTS.extrabold, fontSize: FONT_SIZES.xxl, color: COLORS.onBrandSecondary },
  name: { fontFamily: FONTS.bold, fontSize: FONT_SIZES.xl, color: COLORS.onSurface, marginTop: SPACING.md },
  methodBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.brandSecondary,
    paddingHorizontal: SPACING.md,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    marginTop: SPACING.sm,
  },
  methodText: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.sm, color: COLORS.onBrandSecondary },
  editBtn: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: SPACING.md },
  editText: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.base, color: COLORS.brandPrimary },
  section: { marginTop: SPACING.xl },
  sectionLabel: {
    fontFamily: FONTS.bold,
    fontSize: FONT_SIZES.base,
    color: COLORS.muted,
    marginBottom: SPACING.sm,
    marginLeft: SPACING.xs,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
  },
  row: { flexDirection: "row", alignItems: "center", gap: SPACING.md, padding: SPACING.lg },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.brandSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  rowLabel: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.lg, color: COLORS.onSurface },
  rowValue: { fontFamily: FONTS.regular, fontSize: FONT_SIZES.base, color: COLORS.muted, marginTop: 1 },
  sep: { height: 1, backgroundColor: COLORS.divider, marginLeft: 68 },
  modalWrap: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    padding: SPACING.xl,
  },
  modalCard: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: SPACING.xl },
  modalTitle: { fontFamily: FONTS.bold, fontSize: FONT_SIZES.xl, color: COLORS.onSurface },
  modalInput: {
    marginTop: SPACING.lg,
    height: 52,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceSecondary,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    fontFamily: FONTS.medium,
    fontSize: FONT_SIZES.lg,
    color: COLORS.onSurface,
  },
  modalActions: { flexDirection: "row", gap: SPACING.md, marginTop: SPACING.lg, alignItems: "center" },
  cancelBtn: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md },
  cancelText: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.lg, color: COLORS.muted },
});
