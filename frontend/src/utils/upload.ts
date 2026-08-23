// Image upload helper — posts a picked image to our backend which stores it in
// Emergent Object Storage. Handles the web/native FormData split.

import { Platform } from "react-native";
import { API_URL, getToken } from "@/src/api/client";

export async function uploadImage(uri: string): Promise<{ path: string; url: string }> {
  const token = await getToken();
  const name = `photo_${Date.now()}.jpg`;
  const form = new FormData();

  if (Platform.OS === "web") {
    const blob = await (await fetch(uri)).blob();
    form.append("file", blob, name);
  } else {
    // @ts-ignore — RN native FormData file shape
    form.append("file", { uri, name, type: "image/jpeg" });
  }

  const res = await fetch(`${API_URL}/upload`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  if (!res.ok) {
    const text = await res.text();
    let msg = "Image upload failed";
    try {
      msg = JSON.parse(text).detail || msg;
    } catch {}
    throw new Error(msg);
  }
  return res.json();
}
