import Constants from 'expo-constants';

/** tunnel.cmd's value: the backend is reached through Metro, at its address + "/api". */
const THROUGH_METRO = 'metro';

/**
 * Typed read of the API base URL. Asserts on first use rather than at module
 * load — so the app still boots and can render a real error screen (per the
 * plan's "blocking error, manual retry" failure behaviour) instead of a
 * Metro-level crash before anything renders.
 */
export function getApiBaseUrl(): string {
  const url = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (!url) {
    throw new Error(
      'EXPO_PUBLIC_API_BASE_URL is not set. Copy .env.example to .env and point it at the backend project.',
    );
  }
  return url === THROUGH_METRO ? backendThroughMetro() : url;
}

/**
 * Phone testing with tunnel.cmd (24 Dec 2026): one public address, Expo's
 * tunnel, carries the app and the backend; metro.config.js passes /api/... on
 * to the backend on the laptop. The address is only known once the tunnel is
 * up, so it's read here from where Expo Go loaded the app. A tunnel address
 * has no port and is https; a LAN address ("192.168.1.5:8081") is http.
 */
function backendThroughMetro(): string {
  const host = Constants.expoConfig?.hostUri;
  if (!host) {
    throw new Error('EXPO_PUBLIC_API_BASE_URL is "metro", but the app was not loaded from Metro. Run tunnel.cmd, or set a backend address in .env.');
  }
  return `${/:\d+$/.test(host) ? 'http' : 'https'}://${host}/api`;
}
