import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/src/context/AuthContext";
import { useToast } from "@/src/context/ToastContext";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { ApiError } from "@/src/api/client";
import { COLORS, FONTS, FONT_SIZES, RADIUS, SPACING } from "@/src/theme/theme";

export default function Login() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, loginWithGoogle, requestOtp, adminLogin } = useAuth();
  const toast = useToast();

  const [mobile, setMobile] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [adminEmail, setAdminEmail] = useState("admin@gharpoint.com");
  const [adminPass, setAdminPass] = useState("");
  const [adminLoading, setAdminLoading] = useState(false);

  useEffect(() => {
    if (user) router.replace("/(tabs)");
  }, [user, router]);

  const onGoogle = async () => {
    setGoogleLoading(true);
    try {
      await loginWithGoogle();
    } catch {
      toast.show("Google sign-in failed. Please try again.", "error");
    } finally {
      setGoogleLoading(false);
    }
  };

  const onContinue = async () => {
    const clean = mobile.replace(/[^0-9]/g, "");
    if (clean.length < 10) {
      toast.show("Enter a valid 10-digit mobile number", "error");
      return;
    }
    const full = clean.length === 10 ? `91${clean}` : clean;
    setOtpLoading(true);
    try {
      const res = await requestOtp(full);
      toast.show("OTP sent to your mobile", "success");
      router.push({
        pathname: "/auth/otp",
        params: { mobile: full, dev_otp: res.dev_otp || "" },
      });
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : "Could not send OTP", "error");
    } finally {
      setOtpLoading(false);
    }
  };

  const onAdminLogin = async () => {
    if (!adminEmail || !adminPass) {
      toast.show("Enter admin email and password", "error");
      return;
    }
    setAdminLoading(true);
    try {
      await adminLogin(adminEmail.trim(), adminPass);
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : "Login failed", "error");
    } finally {
      setAdminLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + SPACING.xxl }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.logo}>
          <Ionicons name="home" size={40} color={COLORS.onBrandPrimary} />
        </View>
        <Text style={styles.title}>Ghar Point</Text>
        <Text style={styles.subtitle}>
          Discover PGs, flats, land and homes — all in one trusted place.
        </Text>

        {!showAdmin ? (
          <>
            <Pressable style={styles.googleBtn} onPress={onGoogle} testID="google-login-button">
              <Ionicons name="logo-google" size={20} color={COLORS.onSurface} />
              <Text style={styles.googleText}>
                {googleLoading ? "Connecting..." : "Continue with Google"}
              </Text>
            </Pressable>

            <View style={styles.divider}>
              <View style={styles.line} />
              <Text style={styles.orText}>or use mobile</Text>
              <View style={styles.line} />
            </View>

            <Text style={styles.label}>Mobile number</Text>
            <View style={styles.phoneRow}>
              <View style={styles.cc}>
                <Text style={styles.ccText}>+91</Text>
              </View>
              <TextInput
                testID="mobile-input"
                style={styles.phoneInput}
                placeholder="98765 43210"
                placeholderTextColor={COLORS.muted}
                keyboardType="number-pad"
                maxLength={10}
                value={mobile}
                onChangeText={setMobile}
              />
            </View>
            <PrimaryButton
              label="Continue"
              onPress={onContinue}
              loading={otpLoading}
              testID="continue-otp-button"
              style={{ marginTop: SPACING.lg }}
            />
          </>
        ) : (
          <>
            <Text style={styles.label}>Admin email</Text>
            <TextInput
              testID="admin-email-input"
              style={styles.input}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="admin@gharpoint.com"
              placeholderTextColor={COLORS.muted}
              value={adminEmail}
              onChangeText={setAdminEmail}
            />
            <Text style={styles.label}>Password</Text>
            <TextInput
              testID="admin-password-input"
              style={styles.input}
              secureTextEntry
              placeholder="Enter password"
              placeholderTextColor={COLORS.muted}
              value={adminPass}
              onChangeText={setAdminPass}
            />
            <PrimaryButton
              label="Login as Admin"
              onPress={onAdminLogin}
              loading={adminLoading}
              testID="admin-login-button"
              style={{ marginTop: SPACING.lg }}
            />
          </>
        )}

        <Pressable
          style={styles.skip}
          onPress={() => router.replace("/(tabs)")}
          testID="explore-guest-button"
        >
          <Text style={styles.skipText}>Explore properties as guest</Text>
        </Pressable>

        <Pressable
          style={styles.adminToggle}
          onPress={() => setShowAdmin((v) => !v)}
          testID="toggle-admin-login"
        >
          <Ionicons
            name={showAdmin ? "person-outline" : "shield-checkmark-outline"}
            size={16}
            color={COLORS.muted}
          />
          <Text style={styles.adminToggleText}>
            {showAdmin ? "Back to user login" : "Admin login"}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.surface },
  container: { paddingHorizontal: SPACING.xl, paddingBottom: SPACING.xxl },
  logo: {
    width: 84,
    height: 84,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: SPACING.lg,
  },
  title: { fontFamily: FONTS.extrabold, fontSize: FONT_SIZES.xxxl, color: COLORS.onSurface },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZES.lg,
    color: COLORS.muted,
    marginTop: SPACING.sm,
    marginBottom: SPACING.xxl,
    lineHeight: 24,
  },
  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.md,
    height: 52,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  googleText: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.lg, color: COLORS.onSurface },
  divider: { flexDirection: "row", alignItems: "center", gap: SPACING.md, marginVertical: SPACING.xl },
  line: { flex: 1, height: 1, backgroundColor: COLORS.divider },
  orText: { fontFamily: FONTS.medium, fontSize: FONT_SIZES.sm, color: COLORS.muted },
  label: {
    fontFamily: FONTS.semibold,
    fontSize: FONT_SIZES.base,
    color: COLORS.onSurface,
    marginBottom: SPACING.sm,
    marginTop: SPACING.md,
  },
  phoneRow: { flexDirection: "row", gap: SPACING.sm },
  cc: {
    height: 52,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceSecondary,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  ccText: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.lg, color: COLORS.onSurface },
  phoneInput: {
    flex: 1,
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
  input: {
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
  skip: { alignItems: "center", marginTop: SPACING.xl },
  skipText: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.base, color: COLORS.brandPrimary },
  adminToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.xs,
    marginTop: SPACING.xl,
  },
  adminToggleText: { fontFamily: FONTS.medium, fontSize: FONT_SIZES.base, color: COLORS.muted },
});
