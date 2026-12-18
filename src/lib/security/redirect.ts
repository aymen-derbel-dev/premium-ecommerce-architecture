const DEFAULT_AUTHENTICATED_PATH = "/account";

/**
 * Validates a post-authentication redirect path to prevent open-redirect attacks.
 * Allows only relative same-origin paths starting with a single '/'.
 */
export function sanitizeRedirectPath(
  rawPath: string | null | undefined,
  fallback = DEFAULT_AUTHENTICATED_PATH
): string {
  if (!rawPath) return fallback;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return fallback;
  if (/[\x00-\x1f\x7f\\]/.test(trimmed)) return fallback;

  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost") {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
