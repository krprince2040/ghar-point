import { useEffect } from "react";
import { View, StyleSheet, ActivityIndicator, Text } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/src/context/AuthContext";
import { COLORS, FONTS, FONT_SIZES, SPACING, RADIUS } from "@/src/theme/theme";

export default function Index() {
  const { loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      router.replace("/(tabs)");
    }
  }, [loading, router]);

  return (
    <View style={styles.container} testID="splash-screen">
      <View style={styles.logo}>
        <Ionicons name="home" size={44} color={COLORS.onBrandPrimary} />
      </View>
      <Text style={styles.name}>Ghar Point</Text>
      <Text style={styles.tagline}>Find your perfect space</Text>
      <ActivityIndicator color={COLORS.brandPrimary} style={{ marginTop: SPACING.xl }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    width: 96,
    height: 96,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: SPACING.lg,
  },
  name: { fontFamily: FONTS.extrabold, fontSize: FONT_SIZES.xxl, color: COLORS.onSurface },
  tagline: { fontFamily: FONTS.regular, fontSize: FONT_SIZES.lg, color: COLORS.muted, marginTop: 4 },
});
