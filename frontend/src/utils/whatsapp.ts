// WhatsApp deep-link helper with graceful fallback to wa.me (web) when the
// native app is not installed. Number is configurable per-property.

import { Linking, Platform } from "react-native";

export async function openWhatsApp(phone: string, message: string): Promise<boolean> {
  const clean = (phone || "").replace(/[^0-9]/g, "");
  if (!clean) return false;
  const text = encodeURIComponent(message);
  const appUrl = `whatsapp://send?phone=${clean}&text=${text}`;
  const webUrl = `https://wa.me/${clean}?text=${text}`;

  try {
    if (Platform.OS === "web") {
      await Linking.openURL(webUrl);
      return true;
    }
    const supported = await Linking.canOpenURL(appUrl);
    if (supported) {
      await Linking.openURL(appUrl);
      return true;
    }
    // Fallback — opens WhatsApp web / play store chooser
    await Linking.openURL(webUrl);
    return true;
  } catch {
    return false;
  }
}

export async function openDialer(phone: string): Promise<boolean> {
  const clean = (phone || "").replace(/[^0-9]/g, "");
  if (!clean) return false;
  try {
    await Linking.openURL(`tel:${clean}`);
    return true;
  } catch {
    return false;
  }
}

export async function openMap(lat?: number | null, lng?: number | null, label?: string) {  if (lat == null || lng == null) return;
  const q = `${lat},${lng}`;
  const url =
    Platform.OS === "ios"
      ? `http://maps.apple.com/?q=${encodeURIComponent(label || "")}&ll=${q}`
      : `https://www.google.com/maps/search/?api=1&query=${q}`;
  try {
    await Linking.openURL(url);
  } catch {}
}
