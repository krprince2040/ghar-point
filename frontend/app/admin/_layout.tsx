import React, { useEffect } from "react";
import { Stack, useRouter } from "expo-router";
import { View } from "react-native";
import { useAuth } from "@/src/context/AuthContext";
import { LoadingState } from "@/src/components/States";
import { COLORS } from "@/src/theme/theme";

export default function AdminLayout() {
  const { user, loading, isAdmin } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !isAdmin) {
      router.replace("/(tabs)");
    }
  }, [loading, isAdmin, router]);

  if (loading || !isAdmin) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.surface }}>
        <LoadingState label="Checking access..." />
      </View>
    );
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}
