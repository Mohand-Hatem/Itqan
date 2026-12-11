/** Builds a safe wa.me link from an academy's WhatsApp phone number (or empty fallback). */
export function whatsappHref(rawNumber: string | null | undefined, message: string): string {
  const digits = (rawNumber ?? "").replace(/[^\d]/g, "");
  const encoded = encodeURIComponent(message);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

/** Accepts only http(s) URLs; drops javascript:, data:, or malformed links before rendering. */
export function safeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}
