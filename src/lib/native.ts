/** True bila halaman dibuka di dalam aplikasi Android (WebView), bukan di browser biasa */
export function isNative(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return /BadakApp/.test(navigator.userAgent) || !!cap?.isNativePlatform?.();
}
