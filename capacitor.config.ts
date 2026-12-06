import type { CapacitorConfig } from "@capacitor/cli";

// Aplikasi membuka website Vercel langsung, jadi tidak perlu isi secret Firebase di GitHub
// dan setiap update website otomatis ikut tanpa build APK ulang.
const config: CapacitorConfig = {
  appId: "id.badakhaircut.kasir",
  appName: "Badak Haircut",
  webDir: "out",
  server: { url: "https://badak-haircut.vercel.app", cleartext: false },
  android: { backgroundColor: "#1c150f" },
};

export default config;
