export interface LatLngPoint {
  lat: number;
  lng: number;
}

export function haversineKm(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sin1 = Math.sin(dLat / 2);
  const sin2 = Math.sin(dLng / 2);
  const h =
    sin1 * sin1 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sin2 * sin2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistanceKm(km: number): string {
  if (!Number.isFinite(km)) return "—";
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(2).replace(".", ",")} km`;
}

export function formatAreaKm2(m2: number): string {
  const km2 = m2 / 1_000_000;
  return `${km2.toFixed(1).replace(".", ",")} km²`;
}

export function estimateMinutes(km: number, speedKmh = 32): number {
  return Math.max(1, Math.round((km / speedKmh) * 60));
}

export function buildGoogleMapsUrl(
  dest: LatLngPoint,
  origin?: LatLngPoint | null
): string {
  const base = `https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}`;
  if (origin) {
    return `${base}&origin=${origin.lat},${origin.lng}`;
  }
  return base;
}

export interface RouteResult {
  coordinates: Array<[number, number]>;
  distanceKm: number;
  durationMin: number;
  steps: string[];
  source: "OSRM" | "Estimasi";
}

export async function fetchRoadRoute(
  origin: LatLngPoint,
  dest: LatLngPoint
): Promise<RouteResult> {
  const fallbackKm = Number((haversineKm(origin, dest) * 1.24).toFixed(2));
  const fallback: RouteResult = {
    coordinates: [
      [origin.lat, origin.lng],
      [dest.lat, dest.lng],
    ],
    distanceKm: fallbackKm,
    durationMin: estimateMinutes(fallbackKm),
    steps: [
      "Menuju titik tujuan mengikuti jalur utama Kabupaten Klaten.",
      "Gunakan tombol Google Maps untuk navigasi belokan suara real-time.",
    ],
    source: "Estimasi",
  };

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${dest.lng},${dest.lat}?overview=full&geometries=geojson&steps=true`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5500) });
    if (!res.ok) return fallback;
    const json = await res.json();
    const route = json?.routes?.[0];
    if (!route?.geometry?.coordinates?.length) return fallback;

    const coords: Array<[number, number]> = route.geometry.coordinates.map(
      ([lng, lat]: [number, number]) => [lat, lng]
    );
    const steps: string[] = [];
    const legs = route.legs ?? [];
    for (const leg of legs) {
      for (const st of leg.steps ?? []) {
        const road = st.name ? ` ke ${st.name}` : "";
        const dist = st.distance ? ` (${Math.round(st.distance)} m)` : "";
        const type = st.maneuver?.type ?? "lanjut";
        if (type === "arrive") {
          steps.push("Tiba di lokasi tujuan.");
        } else if (road) {
          steps.push(`Arahkan${road}${dist}`);
        }
      }
    }

    return {
      coordinates: coords,
      distanceKm: Number((route.distance / 1000).toFixed(2)),
      durationMin: Math.max(1, Math.round(route.duration / 60)),
      steps: steps.length > 0 ? steps.slice(0, 12) : fallback.steps,
      source: "OSRM",
    };
  } catch {
    return fallback;
  }
}
