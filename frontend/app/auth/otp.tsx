import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/src/context/AuthContext";
import { useToast } from "@/src/context/ToastContext";
import { PrimaryButton } from "@/src/components/PrimaryButton";
import { ApiError } from "@/src/api/client";
import { COLORS, FONTS, FONT_SIZES, RADIUS, SPACING } from "@/src/theme/theme";

export default function Otp() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { mobile, dev_otp } = useLocalSearchParams<{ mobile: string; dev_otp?: string }>();
  const { verifyOtp, requestOtp, user } = useAuth();
  const toast = useToast();

  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [seconds, setSeconds] = useState(30);
  const [devOtp, setDevOtp] = useState<string>((dev_otp as string) || "");
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (user) router.replace("/(tabs)");
  }, [user, router]);

  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 400);
    return () => clearTimeout(t);
  }, []);

  const onVerify = async () => {
    if (otp.length < 4) {
      toast.show("Enter the OTP", "error");
      return;
    }
    setLoading(true);
    try {
      await verifyOtp(String(mobile), otp);
      toast.show("Verified! Welcome to Ghar Point", "success");
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : "Invalid OTP", "error");
    } finally {
      setLoading(false);
    }
  };

  const onResend = async () => {
    if (seconds > 0) return;
    try {
      const res = await requestOtp(String(mobile));
      setDevOtp(res.dev_otp || "");
      setSeconds(30);
      toast.show("OTP resent", "success");
    } catch {
      toast.show("Could not resend OTP", "error");
    }
  };

  const display = String(mobile || "").replace(/^91/, "");

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={[styles.container, { paddingTop: insets.top + SPACING.lg }]}>
        <Pressable onPress={() => router.back()} style={styles.back} testID="otp-back-button" hitSlop={10}>
          <Ionicons name="chevron-back" size={26} color={COLORS.onSurface} />
        </Pressable>

        <Text style={styles.title}>Verify your number</Text>
        <Text style={styles.subtitle}>
          Enter the 6-digit code sent to <Text style={styles.bold}>+91 {display}</Text>
        </Text>

        {devOtp ? (
          <View style={styles.devHint} testID="dev-otp-hint">
            <Ionicons name="information-circle" size={18} color={COLORS.info} />
            <Text style={styles.devHintText}>DEV/TEST mode — use OTP: {devOtp}</Text>
          </View>
        ) : null}

        <TextInput
          ref={inputRef}
          testID="otp-input"
          style={styles.otpInput}
          keyboardType="number-pad"
          maxLength={6}
          value={otp}
          onChangeText={setOtp}
          placeholder="––––––"
          placeholderTextColor={COLORS.borderStrong}
        />

        <PrimaryButton
          label="Verify & Continue"
          onPress={onVerify}
          loading={loading}
          testID="verify-otp-button"
          style={{ marginTop: SPACING.xl }}
        />

        <Pressable style={styles.resend} onPress={onResend} testID="resend-otp-button">
          <Text style={[styles.resendText, seconds > 0 && { color: COLORS.muted }]}>
            {seconds > 0 ? `Resend code in ${seconds}s` : "Resend code"}
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.surface },
  container: { flex: 1, paddingHorizontal: SPACING.xl },
  back: { marginBottom: SPACING.xl },
  title: { fontFamily: FONTS.extrabold, fontSize: FONT_SIZES.xxl, color: COLORS.onSurface },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: FONT_SIZES.lg,
    color: COLORS.muted,
    marginTop: SPACING.sm,
    lineHeight: 24,
  },
  bold: { fontFamily: FONTS.bold, color: COLORS.onSurface },
  devHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    backgroundColor: "#E6F6F4",
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    marginTop: SPACING.lg,
  },
  devHintText: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.base, color: COLORS.info },
  otpInput: {
    marginTop: SPACING.xl,
    height: 64,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceSecondary,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    textAlign: "center",
    fontFamily: FONTS.extrabold,
    fontSize: 30,
    letterSpacing: 12,
    color: COLORS.onSurface,
  },
  resend: { alignItems: "center", marginTop: SPACING.xl },
  resendText: { fontFamily: FONTS.semibold, fontSize: FONT_SIZES.base, color: COLORS.brandPrimary },
});
