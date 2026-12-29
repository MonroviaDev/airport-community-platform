export async function loadStreetSuggestions(zip, query, signal) {
  const response = await fetch("/api/street-suggestions", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ zip, q: query }),
    signal,
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(
      result.error || "Street suggestions are temporarily unavailable.",
    );
  }

  return result.suggestions || [];
}

export async function createPrivateOriginZone(address, signal) {
  const response = await fetch("/api/geocode-origin", {
    method: "POST",
    signal,
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(address),
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      result.error || "We could not create a private commute zone.",
    );
  }

  return result;
}
