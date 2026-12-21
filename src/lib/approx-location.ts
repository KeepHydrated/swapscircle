// A member's approximate place, worked out from their internet connection (never GPS).
export type ApproxLocation = { city: string | null; region: string | null; country: string | null };

const clean = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  let text = value.trim();
  try {
    text = decodeURIComponent(text);
  } catch {
    // keep the raw text when it is not URL-encoded
  }
  return text ? text.slice(0, 80) : null;
};

// "XX" and "T1" are placeholders the network sends when it does not know the country.
const cleanCountry = (value: unknown): string | null => {
  const country = clean(value);
  return country && country !== "XX" && country !== "T1" ? country : null;
};

/** Reads the place the hosting network attached to a request; every part is null when it attached none. */
export function approxLocationOf(request: Request): ApproxLocation {
  const cf = (request as { cf?: Record<string, unknown> }).cf ?? {};
  const header = (name: string) => request.headers.get(name);
  return {
    city: clean(cf["city"]) ?? clean(header("cf-ipcity")),
    region: clean(cf["regionCode"]) ?? clean(cf["region"]) ?? clean(header("cf-region-code")) ?? clean(header("cf-region")),
    country: cleanCountry(cf["country"]) ?? cleanCountry(header("cf-ipcountry")),
  };
}

/** "Austin, TX, US"; empty when nothing is known. */
export function approxLocationLabel(place: Partial<ApproxLocation> | null | undefined): string {
  if (!place) return "";
  return [place.city, place.region, place.country].map((part) => part?.trim()).filter(Boolean).join(", ");
}
