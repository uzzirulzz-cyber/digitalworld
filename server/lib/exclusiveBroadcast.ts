/**
 * Single-channel broadcast activation. Only a browser-safe playback URL issued
 * by the rights holder is accepted. This never scrapes, proxies, or records.
 */
type Environment = Record<string, string | undefined>;

export type ExclusiveBroadcastConfig =
  | { enabled: false }
  | { enabled: true; hlsUrl: string; validUntil: string; adsAuthorized: boolean };

export function getExclusiveBroadcastConfig(
  env: Environment = process.env,
  now = Date.now(),
): ExclusiveBroadcastConfig {
  const disabled: ExclusiveBroadcastConfig = { enabled: false };
  if (env.EXCLUSIVE_BROADCAST_ENABLED !== "true") return disabled;
  if (!env.EXCLUSIVE_BROADCAST_RIGHTS_REFERENCE?.trim()) return disabled;
  const expiry = Date.parse(env.EXCLUSIVE_BROADCAST_RIGHTS_VALID_UNTIL ?? "");
  if (!Number.isFinite(expiry) || expiry <= now) return disabled;

  try {
    const feed = new URL(env.EXCLUSIVE_BROADCAST_HLS_URL ?? "");
    const approved = new URL(env.EXCLUSIVE_BROADCAST_ALLOWED_ORIGIN ?? "");
    // No credentials, fragments, non-HTTPS sources, viewing-page URLs or
    // unrelated hosts. Any query parameters must be authorized for browser use.
    if (feed.protocol !== "https:" || feed.username || feed.password || feed.hash ||
        !feed.pathname.toLowerCase().endsWith(".m3u8")) return disabled;
    if (approved.protocol !== "https:" || approved.username || approved.password ||
        approved.pathname !== "/" || approved.search || approved.hash ||
        feed.origin !== approved.origin) return disabled;
    return {
      enabled: true,
      hlsUrl: feed.toString(),
      validUntil: new Date(expiry).toISOString(),
      adsAuthorized: env.EXCLUSIVE_BROADCAST_ADS_AUTHORIZED === "true",
    };
  } catch {
    return disabled;
  }
}
