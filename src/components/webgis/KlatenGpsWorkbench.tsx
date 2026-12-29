"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import L from "leaflet";
import { MarkerClusterGroup } from "leaflet.markercluster";
import { HeatLayer } from "leaflet.heat";
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";
import {
  ArrowLeft,
  Check,
  Compass,
  Crosshair,
  Download,
  ExternalLink,
  Layers,
  MapPin,
  Navigation,
  Radar,
  Route,
  Search,
  Share2,
  Trash2,
} from "lucide-react";
import type { KategoriLokasi, LokasiPotensi } from "@/types/database";
import {
  fetchGeoJsonCached,
  fetchLokasiDataset,
  getSyncLokasiInitial,
} from "@/lib/data-service";
import {
  KATEGORI_LOKASI_LIST,
  KECAMATAN_KLATEN,
  KLATEN_CENTER,
  KLATEN_KECAMATAN_STATS,
} from "@/lib/mock-data";
import { BASEMAP_OPTIONS, type BasemapKey } from "@/lib/map-tiles";
import {
  buildGoogleMapsUrl,
  estimateMinutes,
  fetchRoadRoute,
  formatAreaKm2,
  formatDistanceKm,
  haversineKm,
  type LatLngPoint,
  type RouteResult,
} from "@/lib/geo-utils";
import { downloadCsvFile, getKecamatanChoroplethColor } from "@/lib/analytics";

type AppMode = "lbs" | "geoint";
type ChoroplethMetric = "none" | "kepadatan" | "penduduk" | "luas_km2" | "titik";
type StatusTone = "info" | "success" | "warning" | "error";

interface KecProps {
  kode_kec?: string;
  kecamatan: string;
  jumlah_desa?: number;
}

interface GeointMetrics {
  totalAreaM2: number;
  coveredAreaM2: number;
  blankAreaM2: number;
  coveredPct: number;
  blankPct: number;
  kecCoverage: Array<{
    kecamatan: string;
    titik: number;
    kepadatan: number;
    blankPct: number;
  }>;
}

const CAT_PIN_META: Record<
  KategoriLokasi,
  { code: string; cls: "pw" | "ps" | "um"; color: string; short: string }
> = {
  Pariwisata: { code: "PW", cls: "pw", color: "#16A34A", short: "Pariwisata" },
  "Pasar/Perdagangan": { code: "PS", cls: "ps", color: "#005BAA", short: "Pasar" },
  "Sentra UMKM/Industri": {
    code: "UM",
    cls: "um",
    color: "#EA580C",
    short: "UMKM",
  },
};

type PolyFeature = Feature<Polygon | MultiPolygon>;

interface CachedGeointResult {
  pwUnion: PolyFeature | null;
  psUnion: PolyFeature | null;
  umUnion: PolyFeature | null;
  blankSpotPoly: PolyFeature | null;
  metrics: GeointMetrics;
}

function thinPointsForBuffer(pts: LokasiPotensi[], minDistKm: number): LokasiPotensi[] {
  const kept: LokasiPotensi[] = [];
  const minSq = minDistKm * minDistKm;
  for (const p of pts) {
    let close = false;
    for (const k of kept) {
      const dLat = (p.latitude - k.latitude) * 111.32;
      const dLon = (p.longitude - k.longitude) * 110.2;
      if (dLat * dLat + dLon * dLon < minSq) {
        close = true;
        break;
      }
    }
    if (!close) kept.push(p);
  }
  return kept;
}

type TurfModule = typeof import("@turf/turf");

function safeUnion(turf: TurfModule, features: PolyFeature[]): PolyFeature | null {
  if (features.length === 0) return null;
  if (features.length === 1) return features[0];
  let cur = features;
  while (cur.length > 1) {
    const next: PolyFeature[] = [];
    for (let i = 0; i < cur.length; i += 2) {
      if (i + 1 < cur.length) {
        try {
          const merged = turf.union(turf.featureCollection([cur[i], cur[i + 1]]));
          next.push((merged as PolyFeature) ?? cur[i]);
        } catch {
          next.push(cur[i]);
        }
      } else {
        next.push(cur[i]);
      }
    }
    cur = next;
  }
  return cur[0];
}

function safeIntersect(
  turf: TurfModule,
  a: PolyFeature | null,
  b: PolyFeature | null
): PolyFeature | null {
  if (!a || !b) return null;
  try {
    return turf.intersect(turf.featureCollection([a, b])) as PolyFeature | null;
  } catch {
    return null;
  }
}

function safeDifference(
  turf: TurfModule,
  a: PolyFeature | null,
  b: PolyFeature | null
): PolyFeature | null {
  if (!a) return null;
  if (!b) return a;
  try {
    return turf.difference(turf.featureCollection([a, b])) as PolyFeature | null;
  } catch {
    return null;
  }
}

export default function KlatenGpsWorkbench() {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const boundaryLayerRef = useRef<L.GeoJSON | null>(null);
  const clusterLayerRef = useRef<L.FeatureGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const radiusLayerRef = useRef<L.LayerGroup | null>(null);
  const geointLayersRef = useRef<{
    heat: L.Layer | null;
    bufPw: L.LayerGroup;
    bufPs: L.LayerGroup;
    bufUm: L.LayerGroup;
    blankSpot: L.LayerGroup;
  } | null>(null);
  const markerMapRef = useRef<Map<number, L.Marker>>(new Map());
  const boundariesFcRef = useRef<FeatureCollection<Polygon | MultiPolygon, KecProps> | null>(null);
  const klatenUnionRef = useRef<PolyFeature | null>(null);
  const geointCacheRef = useRef<Map<string, CachedGeointResult>>(new Map());

  // Core Data State (instant initial render from memory/baseline)
  const [locations, setLocations] = useState<LokasiPotensi[]>(() =>
    getSyncLokasiInitial()
  );
  const [geoLoaded, setGeoLoaded] = useState(false);

  // App-Shell UI State
  const [mode, setMode] = useState<AppMode>("lbs");
  const [basemap, setBasemap] = useState<BasemapKey>("osm");
  const [mobileCollapsed, setMobileCollapsed] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [status, setStatus] = useState<{ text: string; tone: StatusTone }>({
    text: "Memuat seluruh titik ekonomi, wisata, pasar & 26 kecamatan Klaten...",
    tone: "info",
  });

  // LBS State
  const [searchQuery, setSearchQuery] = useState("");
  const [catFilter, setCatFilter] = useState<KategoriLokasi | "ALL">("ALL");
  const [kecFilter, setKecFilter] = useState<string>("ALL");
  const [lbsRadiusKm, setLbsRadiusKm] = useState<number>(6);
  const [visibleListCount, setVisibleListCount] = useState<number>(40);
  const [manualPinMode, setManualPinMode] = useState(false);
  const [userLoc, setUserLoc] = useState<LatLngPoint | null>(null);
  const [userSource, setUserSource] = useState<string>("");
  const [selectedLocId, setSelectedLocId] = useState<number | null>(null);
  const [activeRoute, setActiveRoute] = useState<{
    targetName: string;
    data: RouteResult;
  } | null>(null);

  // GEOINT State
  const [heatFilter, setHeatFilter] = useState<KategoriLokasi | "ALL" | "NONE">("ALL");
  const [choroplethMetric, setChoroplethMetric] = useState<ChoroplethMetric>("kepadatan");
  const [bufferRadiusKm, setBufferRadiusKm] = useState<number>(2.5);
  const [debouncedBufferKm, setDebouncedBufferKm] = useState<number>(2.5);
  const [layerFlags, setLayerFlags] = useState({
    pw: true,
    ps: true,
    um: true,
    blankSpot: true,
  });
  const [geointMetrics, setGeointMetrics] = useState<GeointMetrics | null>(null);

  // Debounce GEOINT buffer slider for 60fps interaction
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedBufferKm(bufferRadiusKm), 180);
    return () => window.clearTimeout(t);
  }, [bufferRadiusKm]);

  // Reset sidebar pagination when filters change
  useEffect(() => {
    setVisibleListCount(40);
  }, [searchQuery, catFilter, kecFilter, userLoc, lbsRadiusKm]);

  // Dynamic category counts (zero hardcoded numbers)
  const catCounts = useMemo(() => {
    let pw = 0;
    let ps = 0;
    let um = 0;
    for (const l of locations) {
      if (l.kategori === "Pariwisata") pw++;
      else if (l.kategori === "Pasar/Perdagangan") ps++;
      else um++;
    }
    return { pw, ps, um };
  }, [locations]);

  // Keep refs of latest state for Leaflet event closures
  const manualPinRef = useRef(manualPinMode);
  manualPinRef.current = manualPinMode;

  const statByKec = useMemo(() => {
    const m = new Map<string, (typeof KLATEN_KECAMATAN_STATS)[number]>();
    KLATEN_KECAMATAN_STATS.forEach((s) => m.set(s.kecamatan, s));
    return m;
  }, []);

  const countByKec = useMemo(() => {
    const m = new Map<string, number>();
    locations.forEach((l) => m.set(l.kecamatan, (m.get(l.kecamatan) ?? 0) + 1));
    return m;
  }, [locations]);

  // Read optional URL params (?kategori=...&kecamatan=...&mode=geoint)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const k = params.get("kategori") as KategoriLokasi | null;
    const kec = params.get("kecamatan");
    const m = params.get("mode");
    if (k && KATEGORI_LOKASI_LIST.includes(k)) setCatFilter(k);
    if (kec && KECAMATAN_KLATEN.includes(kec)) setKecFilter(kec);
    if (m === "geoint") setMode("geoint");
  }, []);

  // Load locations + cached 34.5 KB 26-kecamatan GeoJSON (Turf.js stays lazy until GEOINT!)
  useEffect(() => {
    let active = true;
    Promise.all([
      fetchLokasiDataset(),
      fetchGeoJsonCached<FeatureCollection<Polygon | MultiPolygon, KecProps>>(
        "/geojson/klaten_kecamatan.geojson"
      ),
    ])
      .then(([lokRes, geoJson]) => {
        if (!active) return;
        setLocations(lokRes.lokasi);
        boundariesFcRef.current = geoJson;
        setGeoLoaded(true);
        setStatus({
          text: `Siap. ${lokRes.lokasi.length} titik ekonomi & 26 kecamatan Kabupaten Klaten dimuat.`,
          tone: "success",
        });
      })
      .catch(() => {
        if (active) {
          setStatus({
            text: "Gagal memuat sebagian dataset peta. Muat ulang halaman.",
            tone: "error",
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // 1. Initialize Native Imperative Leaflet Map ONCE (zero React-Leaflet crashes!)
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      center: KLATEN_CENTER,
      zoom: 11,
      preferCanvas: true,
      zoomControl: true,
    });

    const initialTile = BASEMAP_OPTIONS["osm"];
    tileLayerRef.current = L.tileLayer(initialTile.url, {
      attribution: initialTile.attribution,
      maxZoom: initialTile.maxZoom,
    }).addTo(map);

    const cluster = new MarkerClusterGroup({
      maxClusterRadius: 42,
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false,
    }) as unknown as L.FeatureGroup;
    cluster.addTo(map);
    clusterLayerRef.current = cluster;

    userLayerRef.current = L.layerGroup().addTo(map);
    radiusLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    geointLayersRef.current = {
      heat: null,
      bufPw: L.layerGroup(),
      bufPs: L.layerGroup(),
      bufUm: L.layerGroup(),
      blankSpot: L.layerGroup(),
    };

    map.on("click", (e: L.LeafletMouseEvent) => {
      if (!manualPinRef.current) return;
      const pt = {
        lat: Number(e.latlng.lat.toFixed(5)),
        lng: Number(e.latlng.lng.toFixed(5)),
      };
      setUserLoc(pt);
      setUserSource("Pin Manual");
      setManualPinMode(false);
      setStatus({
        text: `Pin lokasi disetel di ${pt.lat}, ${pt.lng}. Menampilkan lokasi terdekat.`,
        tone: "success",
      });
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      boundaryLayerRef.current = null;
      clusterLayerRef.current = null;
      userLayerRef.current = null;
      radiusLayerRef.current = null;
      routeLayerRef.current = null;
      geointLayersRef.current = null;
    };
  }, []);

  // 2. Switch Basemap Tiles in-place
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) map.removeLayer(tileLayerRef.current);
    const cfg = BASEMAP_OPTIONS[basemap];
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);
    tileLayerRef.current.bringToBack();
  }, [basemap]);

  // 3. Mount 26-Kecamatan GeoJSON Layer ONCE when loaded (never remounted!)
  useEffect(() => {
    const map = mapRef.current;
    const fc = boundariesFcRef.current;
    if (!map || !fc || !geoLoaded) return;

    if (boundaryLayerRef.current) {
      map.removeLayer(boundaryLayerRef.current);
    }

    const layer = L.geoJSON(fc, {
      style: {
        color: "#0F3D6E",
        weight: 1.2,
        dashArray: "4 4",
        fillColor: "#005BAA",
        fillOpacity: 0.04,
      },
      onEachFeature: (feat, lyr) => {
        const name = (feat.properties as KecProps)?.kecamatan ?? "";
        const st = statByKec.get(name);
        const pts = countByKec.get(name) ?? 0;
        lyr.bindTooltip(
          `<div style="min-width:170px;">
            <strong style="color:#0F3D6E;">Kec. ${name}</strong>
            ${
              st
                ? `<div style="font-size:11px;color:#334155;margin-top:3px;">
                    ${st.penduduk.toLocaleString("id-ID")} jiwa · ${st.kepadatan.toLocaleString("id-ID")}/km²
                  </div>
                  <div style="font-size:11px;color:#64748B;">
                    ${st.luas_km2} km² · ${st.jumlah_desa} desa · <strong>${pts} titik</strong>
                  </div>`
                : ""
            }
          </div>`,
          { sticky: true }
        );
        lyr.on("click", () => {
          if (manualPinRef.current) return;
          setKecFilter((prev) => (prev === name ? "ALL" : name));
        });
      },
    }).addTo(map);

    boundaryLayerRef.current = layer;

    try {
      const b = layer.getBounds();
      if (b.isValid()) map.fitBounds(b, { padding: [18, 18] });
    } catch {
      // ignore
    }
  }, [geoLoaded, statByKec, countByKec]);

  // 4. Update 26-Kecamatan Choropleth & Highlight Style IN-PLACE (<2ms, ZERO DOM lag!)
  useEffect(() => {
    const layer = boundaryLayerRef.current;
    if (!layer) return;

    const showChoropleth = mode === "geoint" && choroplethMetric !== "none";
    let minV = 0;
    let maxV = 1;

    if (showChoropleth) {
      const vals = KLATEN_KECAMATAN_STATS.map((s) =>
        choroplethMetric === "titik"
          ? countByKec.get(s.kecamatan) ?? 0
          : s[choroplethMetric]
      );
      minV = Math.min(...vals);
      maxV = Math.max(...vals);
    }

    layer.eachLayer((sub) => {
      const pathLayer = sub as L.Path & {
        feature?: Feature<Polygon | MultiPolygon, KecProps>;
        getBounds?: () => L.LatLngBounds;
      };
      const name = pathLayer.feature?.properties?.kecamatan ?? "";
      const isSelected = kecFilter !== "ALL" && name === kecFilter;
      const st = statByKec.get(name);

      if (isSelected && mapRef.current && pathLayer.getBounds) {
        try {
          const b = pathLayer.getBounds();
          if (b.isValid()) {
            mapRef.current.fitBounds(b, { padding: [48, 48], maxZoom: 13 });
          }
        } catch {
          // ignore
        }
      }

      if (showChoropleth && st) {
        const val =
          choroplethMetric === "titik"
            ? countByKec.get(name) ?? 0
            : st[choroplethMetric];
        pathLayer.setStyle({
          color: isSelected ? "#F7941D" : "#FFFFFF",
          weight: isSelected ? 2.6 : 1.1,
          dashArray: undefined,
          fillColor: getKecamatanChoroplethColor(val, minV, maxV),
          fillOpacity: isSelected ? 0.72 : 0.48,
        });
      } else {
        pathLayer.setStyle({
          color: isSelected
            ? "#F7941D"
            : basemap === "esri-satellite"
            ? "#E2E8F0"
            : "#0F3D6E",
          weight: isSelected ? 2.6 : 1.15,
          dashArray: isSelected ? undefined : "4 4",
          fillColor: isSelected ? "#005BAA" : "#0F3D6E",
          fillOpacity: isSelected ? 0.16 : 0.03,
        });
      }
    });
  }, [mode, choroplethMetric, kecFilter, basemap, statByKec, countByKec, geoLoaded]);

  // Filtered + Distance-Ranked Locations for LBS
  const filteredLocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = locations.filter((loc) => {
      if (catFilter !== "ALL" && loc.kategori !== catFilter) return false;
      if (kecFilter !== "ALL" && loc.kecamatan !== kecFilter) return false;
      if (q) {
        const hay = `${loc.nama_lokasi} ${loc.kecamatan} ${loc.alamat} ${loc.deskripsi}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!userLoc) {
      return base.map((loc) => ({ loc, distKm: null as number | null }));
    }

    const withDist = base
      .map((loc) => ({
        loc,
        distKm: Number(
          haversineKm(userLoc, { lat: loc.latitude, lng: loc.longitude }).toFixed(2)
        ),
      }))
      .sort((a, b) => a.distKm - b.distKm);

    const inside = withDist.filter((x) => x.distKm <= lbsRadiusKm);
    return inside.length > 0 ? inside : withDist.slice(0, 8);
  }, [locations, catFilter, kecFilter, searchQuery, userLoc, lbsRadiusKm]);

  // Route Drawing Handler
  const handleShowRoute = async (loc: LokasiPotensi) => {
    const map = mapRef.current;
    const routeLayer = routeLayerRef.current;
    if (!map || !routeLayer) return;

    const origin = userLoc ?? { lat: KLATEN_CENTER[0], lng: KLATEN_CENTER[1] };
    if (!userLoc) {
      setUserLoc(origin);
      setUserSource("Pusat Kota Klaten");
    }

    setSelectedLocId(loc.id);
    setMode("lbs");
    setStatus({
      text: `Menghitung rute jalan ke ${loc.nama_lokasi}...`,
      tone: "info",
    });

    const route = await fetchRoadRoute(origin, {
      lat: loc.latitude,
      lng: loc.longitude,
    });

    routeLayer.clearLayers();
    const poly = L.polyline(route.coordinates, {
      color: "#005BAA",
      weight: 5,
      opacity: 0.9,
      dashArray: route.source === "Estimasi" ? "8 6" : undefined,
    }).addTo(routeLayer);

    map.fitBounds(poly.getBounds(), { padding: [45, 45] });
    setActiveRoute({ targetName: loc.nama_lokasi, data: route });
    setStatus({
      text: `Rute ke ${loc.nama_lokasi}: ${formatDistanceKm(route.distanceKm)} (~${route.durationMin} menit, ${route.source}).`,
      tone: "success",
    });
  };

  // 5. Render Clustered Circular Code Markers (exact project_gps style!)
  useEffect(() => {
    const cluster = clusterLayerRef.current;
    const map = mapRef.current;
    if (!cluster || !map) return;

    cluster.clearLayers();
    markerMapRef.current.clear();

    const listToShow =
      mode === "lbs" ? filteredLocations.map((x) => x.loc) : locations;

    for (const loc of listToShow) {
      const meta = CAT_PIN_META[loc.kategori];
      const icon = L.divIcon({
        className: "",
        html: `<div class="gps-pin ${meta.cls}">${meta.code}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const marker = L.marker([loc.latitude, loc.longitude], { icon });
      marker.on("click", () => {
        setSelectedLocId(loc.id);
        const distHtml = userLoc
          ? `<div style="margin-top:4px;font-family:monospace;color:#005BAA;font-weight:700;">
               Jarak: ${formatDistanceKm(haversineKm(userLoc, { lat: loc.latitude, lng: loc.longitude }))}
             </div>`
          : "";

        const wrap = document.createElement("div");
        wrap.style.padding = "13px 14px";
        wrap.innerHTML = `
          <div style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;color:#fff;background:${meta.color};margin-bottom:6px;">
            ${loc.kategori}
          </div>
          <div style="font-weight:800;font-size:14px;color:#081421;line-height:1.3;">${loc.nama_lokasi}</div>
          <div style="font-size:11.5px;color:#475569;margin-top:4px;">Kec. ${loc.kecamatan} · ${loc.alamat}</div>
          ${distHtml}
          <p style="font-size:11.5px;color:#334155;margin:8px 0 10px;line-height:1.45;">${loc.deskripsi}</p>
          <div style="display:flex;gap:6px;">
            <button type="button" class="popup-route-btn" style="flex:1;padding:7px 10px;border-radius:8px;border:none;background:#005BAA;color:#fff;font-size:11.5px;font-weight:700;cursor:pointer;">
              Tampilkan Rute
            </button>
            <a href="${buildGoogleMapsUrl({ lat: loc.latitude, lng: loc.longitude }, userLoc)}" target="_blank" rel="noopener noreferrer" style="padding:7px 10px;border-radius:8px;border:1px solid #cbd5e1;color:#081421;font-size:11.5px;font-weight:700;text-decoration:none;">
              Maps ↗
            </a>
          </div>
        `;
        const btn = wrap.querySelector(".popup-route-btn");
        if (btn) {
          btn.addEventListener("click", () => handleShowRoute(loc));
        }
        marker.bindPopup(wrap, { maxWidth: 290 }).openPopup();
      });

      cluster.addLayer(marker);
      markerMapRef.current.set(loc.id, marker);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredLocations, locations, mode, userLoc]);

  // 6. Render User Pin & LBS Search Radius Circle
  useEffect(() => {
    const userLayer = userLayerRef.current;
    const radiusLayer = radiusLayerRef.current;
    if (!userLayer || !radiusLayer) return;

    userLayer.clearLayers();
    radiusLayer.clearLayers();

    if (mode !== "lbs" || !userLoc) return;

    const icon = L.divIcon({
      className: "",
      html: `<div class="gps-user-pin"></div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });
    L.marker([userLoc.lat, userLoc.lng], { icon })
      .bindTooltip(`Posisi Anda (${userSource})`)
      .addTo(userLayer);

    L.circle([userLoc.lat, userLoc.lng], {
      radius: lbsRadiusKm * 1000,
      color: "#005BAA",
      weight: 1.6,
      dashArray: "6 5",
      fillColor: "#0284C7",
      fillOpacity: 0.07,
      interactive: false,
    }).addTo(radiusLayer);
  }, [mode, userLoc, userSource, lbsRadiusKm]);

  // 7a. GEOINT Heatmap Engine (decoupled, <2ms instant update)
  useEffect(() => {
    const map = mapRef.current;
    const gLayers = geointLayersRef.current;
    if (!map || !gLayers || !geoLoaded) return;

    if (gLayers.heat && map.hasLayer(gLayers.heat)) {
      map.removeLayer(gLayers.heat);
      gLayers.heat = null;
    }

    if (mode !== "geoint" || heatFilter === "NONE") return;

    const pts = locations
      .filter((l) => heatFilter === "ALL" || l.kategori === heatFilter)
      .map((l) => [l.latitude, l.longitude, 0.85] as [number, number, number]);

    if (pts.length > 0) {
      const heat = new HeatLayer(pts, {
        radius: 26,
        blur: 18,
        maxZoom: 13,
        gradient: { 0.25: "#005BAA", 0.55: "#68B92E", 0.8: "#F7941D", 1.0: "#DC2626" },
      }) as unknown as L.Layer;
      heat.addTo(map);
      gLayers.heat = heat;
    }
  }, [mode, heatFilter, locations, geoLoaded]);

  // 7b. GEOINT Turf Buffers & Blank Spot Engine (lazy-loads @turf/turf ONLY in GEOINT mode!)
  useEffect(() => {
    const map = mapRef.current;
    const gLayers = geointLayersRef.current;
    const fc = boundariesFcRef.current;
    if (!map || !gLayers || !geoLoaded) return;

    if (mode !== "geoint") {
      if (map.hasLayer(gLayers.bufPw)) map.removeLayer(gLayers.bufPw);
      if (map.hasLayer(gLayers.bufPs)) map.removeLayer(gLayers.bufPs);
      if (map.hasLayer(gLayers.bufUm)) map.removeLayer(gLayers.bufUm);
      if (map.hasLayer(gLayers.blankSpot)) map.removeLayer(gLayers.blankSpot);
      return;
    }

    const cacheKey = `${debouncedBufferKm.toFixed(1)}_${locations.length}`;

    const applyGeometry = (res: CachedGeointResult) => {
      gLayers.bufPw.clearLayers();
      if (res.pwUnion) {
        L.geoJSON(res.pwUnion, {
          style: { color: "#16A34A", weight: 1.4, fillColor: "#22C55E", fillOpacity: 0.16 },
          interactive: false,
        }).addTo(gLayers.bufPw);
      }
      gLayers.bufPs.clearLayers();
      if (res.psUnion) {
        L.geoJSON(res.psUnion, {
          style: { color: "#005BAA", weight: 1.4, fillColor: "#0284C7", fillOpacity: 0.16 },
          interactive: false,
        }).addTo(gLayers.bufPs);
      }
      gLayers.bufUm.clearLayers();
      if (res.umUnion) {
        L.geoJSON(res.umUnion, {
          style: { color: "#EA580C", weight: 1.4, fillColor: "#F7941D", fillOpacity: 0.16 },
          interactive: false,
        }).addTo(gLayers.bufUm);
      }
      gLayers.blankSpot.clearLayers();
      if (res.blankSpotPoly) {
        L.geoJSON(res.blankSpotPoly, {
          style: {
            color: "#DC2626",
            weight: 1.3,
            dashArray: "4 4",
            fillColor: "#1E293B",
            fillOpacity: 0.24,
          },
          interactive: false,
        }).addTo(gLayers.blankSpot);
      }
      setGeointMetrics(res.metrics);
    };

    const cached = geointCacheRef.current.get(cacheKey);
    if (cached) {
      applyGeometry(cached);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      const turf = await import("@turf/turf");
      if (cancelled) return;

      if (!klatenUnionRef.current && fc?.features) {
        klatenUnionRef.current = safeUnion(
          turf,
          fc.features as PolyFeature[]
        );
      }
      const klatenUnion = klatenUnionRef.current;

      const thinDist = Math.max(0.45, debouncedBufferKm * 0.28);
      const toBuffers = (cat: KategoriLokasi) =>
        thinPointsForBuffer(
          locations.filter((l) => l.kategori === cat),
          thinDist
        ).map(
          (l) =>
            turf.truncate(
              turf.buffer(turf.point([l.longitude, l.latitude]), debouncedBufferKm, {
                units: "kilometers",
                steps: 8,
              }) as PolyFeature,
              { precision: 4, mutate: true }
            ) as PolyFeature
        );

      const pwUnion = safeUnion(turf, toBuffers("Pariwisata"));
      const psUnion = safeUnion(turf, toBuffers("Pasar/Perdagangan"));
      const umUnion = safeUnion(turf, toBuffers("Sentra UMKM/Industri"));
      const allUnion = safeUnion(
        turf,
        [pwUnion, psUnion, umUnion].filter((x): x is PolyFeature => Boolean(x))
      );

      const coveredInKlaten = safeIntersect(turf, klatenUnion, allUnion);
      const blankSpotPoly = safeDifference(turf, klatenUnion, coveredInKlaten);

      const totalAreaM2 = klatenUnion ? turf.area(klatenUnion) : 0;
      const coveredAreaM2 = coveredInKlaten ? turf.area(coveredInKlaten) : 0;
      const blankAreaM2 = blankSpotPoly ? turf.area(blankSpotPoly) : totalAreaM2;
      const coveredPct = totalAreaM2 > 0 ? (coveredAreaM2 / totalAreaM2) * 100 : 0;
      const blankPct = totalAreaM2 > 0 ? (blankAreaM2 / totalAreaM2) * 100 : 0;

      const kecCoverage = (fc?.features ?? [])
        .map((f) => {
          const name = f.properties.kecamatan;
          const kArea = turf.area(f);
          const kCov = safeIntersect(turf, f as PolyFeature, coveredInKlaten);
          const kCovArea = kCov ? turf.area(kCov) : 0;
          const kBlankPct = kArea > 0 ? Math.max(0, 100 - (kCovArea / kArea) * 100) : 100;
          const st = statByKec.get(name);
          return {
            kecamatan: name,
            titik: countByKec.get(name) ?? 0,
            kepadatan: st?.kepadatan ?? 0,
            blankPct: Number(kBlankPct.toFixed(1)),
          };
        })
        .sort((a, b) => b.blankPct - a.blankPct);

      const result: CachedGeointResult = {
        pwUnion,
        psUnion,
        umUnion,
        blankSpotPoly,
        metrics: {
          totalAreaM2,
          coveredAreaM2,
          blankAreaM2,
          coveredPct,
          blankPct,
          kecCoverage,
        },
      };
      geointCacheRef.current.set(cacheKey, result);
      if (!cancelled) applyGeometry(result);
    }, 16);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mode, debouncedBufferKm, locations, geoLoaded, statByKec, countByKec]);

  // 7c. GEOINT Layer Checkbox Visibility (0ms instant toggle without recomputing!)
  useEffect(() => {
    const map = mapRef.current;
    const gLayers = geointLayersRef.current;
    if (!map || !gLayers || mode !== "geoint") return;

    if (layerFlags.pw) gLayers.bufPw.addTo(map);
    else if (map.hasLayer(gLayers.bufPw)) map.removeLayer(gLayers.bufPw);

    if (layerFlags.ps) gLayers.bufPs.addTo(map);
    else if (map.hasLayer(gLayers.bufPs)) map.removeLayer(gLayers.bufPs);

    if (layerFlags.um) gLayers.bufUm.addTo(map);
    else if (map.hasLayer(gLayers.bufUm)) map.removeLayer(gLayers.bufUm);

    if (layerFlags.blankSpot) gLayers.blankSpot.addTo(map);
    else if (map.hasLayer(gLayers.blankSpot)) map.removeLayer(gLayers.blankSpot);
  }, [mode, layerFlags, geointMetrics]);

  const handleStartGps = () => {
    if (!navigator.geolocation) {
      setStatus({
        text: "Browser tidak mendukung GPS. Gunakan Pin Manual.",
        tone: "warning",
      });
      return;
    }
    setStatus({ text: "Mengambil lokasi GPS perangkat...", tone: "info" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pt = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        };
        setUserLoc(pt);
        setUserSource("GPS");
        setManualPinMode(false);
        mapRef.current?.flyTo([pt.lat, pt.lng], 13, { duration: 0.6 });
        setStatus({
          text: `GPS aktif (${pt.lat}, ${pt.lng}). Menampilkan titik terdekat.`,
          tone: "success",
        });
      },
      () => {
        setStatus({
          text: "Izin GPS ditolak/gagal. Klik 'Pin Manual' lalu pilih titik di peta Klaten.",
          tone: "warning",
        });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleClearRoute = () => {
    routeLayerRef.current?.clearLayers();
    setActiveRoute(null);
    setStatus({ text: "Rute dibersihkan.", tone: "info" });
  };

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (boundaryLayerRef.current) {
      const b = boundaryLayerRef.current.getBounds();
      if (b.isValid()) {
        map.fitBounds(b, { padding: [18, 18] });
        return;
      }
    }
    map.flyTo(KLATEN_CENTER, 11, { duration: 0.6 });
  };

  const focusLocation = (loc: LokasiPotensi) => {
    setSelectedLocId(loc.id);
    const map = mapRef.current;
    const marker = markerMapRef.current.get(loc.id);
    if (!map) return;
    map.flyTo([loc.latitude, loc.longitude], 14, { duration: 0.6 });
    if (marker) {
      window.setTimeout(() => {
        marker.fire("click");
      }, 360);
    }
  };

  const handleShareMapLink = async () => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.search = "";
    if (mode === "geoint") url.searchParams.set("mode", "geoint");
    if (catFilter !== "ALL") url.searchParams.set("kategori", catFilter);
    if (kecFilter !== "ALL") url.searchParams.set("kecamatan", kecFilter);

    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedLink(true);
      setStatus({
        text: "Tautan tampilan peta & filter aktif berhasil disalin ke clipboard.",
        tone: "success",
      });
      window.setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      window.history.replaceState({}, "", url.toString());
      setStatus({
        text: "URL browser telah diperbarui dengan filter peta aktif. Salin langsung dari bilah alamat.",
        tone: "info",
      });
    }
  };

  const handleExportBlankSpotCsv = () => {
    if (!geointMetrics) return;
    const header = [
      "Kecamatan",
      "Jumlah_Titik",
      "Kepadatan_per_km2",
      `Persen_Blank_Spot_Radius_${bufferRadiusKm.toFixed(1)}km`,
    ];
    const body = geointMetrics.kecCoverage.map((r) =>
      [`"${r.kecamatan}"`, r.titik, r.kepadatan, r.blankPct].join(",")
    );
    downloadCsvFile(
      `bps-klaten-blankspot-${bufferRadiusKm.toFixed(1)}km.csv`,
      [header.join(","), ...body].join("\n")
    );
  };

  const statusClasses: Record<StatusTone, string> = {
    info: "bg-sky-50 border-sky-200 text-sky-900",
    success: "bg-emerald-50 border-emerald-200 text-emerald-900",
    warning: "bg-amber-50 border-amber-200 text-amber-900",
    error: "bg-rose-50 border-rose-200 text-rose-900",
  };

  return (
    <div className="h-dvh w-full grid grid-cols-1 lg:grid-cols-[395px_1fr] overflow-hidden bg-slate-100">
      {/* ================================================================= */}
      {/* LEFT SIDEBAR CONTROL PANEL (project_gps App-Shell Architecture)   */}
      {/* ================================================================= */}
      <aside
        className={`bg-white border-r border-slate-200 flex flex-col z-30 lg:h-dvh lg:relative fixed inset-x-0 bottom-0 h-[66dvh] rounded-t-2xl lg:rounded-none shadow-2xl lg:shadow-none transition-transform duration-200 ${
          mobileCollapsed ? "translate-y-[calc(100%-64px)] lg:translate-y-0" : "translate-y-0"
        }`}
      >
        {/* Sidebar Header Lockup with Official BPS Logo */}
        <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2.5 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-bps.webp"
              alt="Logo Resmi BPS"
              width={36}
              height={29}
              className="h-7 w-auto object-contain shrink-0"
            />
            <div className="min-w-0">
              <p className="font-display text-sm font-extrabold text-[#081421] truncate leading-tight">
                WebGIS Klaten 26 Kecamatan
              </p>
              <p className="font-tech text-[11px] text-slate-500 truncate">
                BPS Kabupaten Klaten · Mode LBS &amp; GEOINT
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileCollapsed((p) => !p)}
            className="lg:hidden px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 shrink-0"
          >
            {mobileCollapsed ? "Buka Panel" : "Tutup"}
          </button>
        </div>

        {/* 2 Mode Tabs (exact project_gps .mode-tabs) */}
        <div className="grid grid-cols-2 gap-1.5 px-4 py-2.5 bg-slate-50 border-b border-slate-200">
          <button
            type="button"
            onClick={() => {
              setMode("lbs");
              setStatus({
                text: "Mode LBS aktif: cari lokasi terdekat, aktifkan GPS/Pin Manual, & tampilkan rute.",
                tone: "info",
              });
            }}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
              mode === "lbs"
                ? "bg-[#005BAA] text-white border-[#005BAA] shadow-2xs"
                : "bg-white text-slate-600 border-slate-200 hover:text-[#081421]"
            }`}
          >
            <Navigation className="size-3.5" />
            Eksplorasi (LBS)
          </button>

          <button
            type="button"
            onClick={() => {
              setMode("geoint");
              setManualPinMode(false);
              handleRecenter();
              setStatus({
                text: "Mode GEOINT aktif: heatmap kepadatan, buffer layanan & zona blank spot 26 kecamatan.",
                tone: "info",
              });
            }}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
              mode === "geoint"
                ? "bg-[#005BAA] text-white border-[#005BAA] shadow-2xs"
                : "bg-white text-slate-600 border-slate-200 hover:text-[#081421]"
            }`}
          >
            <Radar className="size-3.5" />
            Spasial (GEOINT)
          </button>
        </div>

        {/* Scrollable Sidebar Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5">
          {/* Live Status Banner */}
          <div
            className={`rounded-lg border px-3 py-2 text-xs font-medium leading-snug ${statusClasses[status.tone]}`}
          >
            {status.text}
          </div>

          {mode === "lbs" ? (
            /* ==================== PANEL 1: LBS ==================== */
            <div className="space-y-3.5">
              {/* Lokasi Pengguna Controls */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
                <p className="font-tech text-[11px] font-bold uppercase tracking-wider text-[#0F3D6E]">
                  Lokasi Pengguna &amp; Rute
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleStartGps}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-[#005BAA] hover:bg-[#0F3D6E] text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Compass className="size-3.5" />
                    GPS Real-time
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualPinMode((p) => !p)}
                    className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      manualPinMode
                        ? "bg-[#F7941D] text-white border-[#F7941D]"
                        : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                    }`}
                  >
                    <MapPin className="size-3.5" />
                    {manualPinMode ? "Klik Peta..." : "Pin Manual"}
                  </button>
                  <button
                    type="button"
                    onClick={handleRecenter}
                    className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold cursor-pointer"
                  >
                    <Crosshair className="size-3.5" />
                    Pusatkan
                  </button>
                  <button
                    type="button"
                    onClick={handleClearRoute}
                    className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-white hover:bg-rose-50 hover:text-rose-700 text-slate-700 border border-slate-300 text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                    Hapus Rute
                  </button>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
                  <span>Koordinat:</span>
                  <span className="font-mono font-semibold text-slate-700">
                    {userLoc
                      ? `${userLoc.lat}, ${userLoc.lng} (${userSource})`
                      : "Belum disetel"}
                  </span>
                </div>
              </div>

              {/* Filter Kategori, Kecamatan, Search & Radius */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
                <p className="font-tech text-[11px] font-bold uppercase tracking-wider text-[#0F3D6E]">
                  Filter &amp; Radius LBS
                </p>

                <div className="relative">
                  <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama tempat, desa, pasar..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 focus:border-[#005BAA] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      ["ALL", "Semua", "#005BAA"],
                      ["Pariwisata", "Wisata", "#16A34A"],
                      ["Pasar/Perdagangan", "Pasar", "#005BAA"],
                      ["Sentra UMKM/Industri", "UMKM", "#EA580C"],
                    ] as const
                  ).map(([val, label, hex]) => {
                    const active = catFilter === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setCatFilter(val)}
                        style={
                          active
                            ? { backgroundColor: hex, borderColor: hex }
                            : undefined
                        }
                        className={`py-1.5 px-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                          active
                            ? "text-white"
                            : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                <select
                  aria-label="Filter Kecamatan"
                  value={kecFilter}
                  onChange={(e) => setKecFilter(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                >
                  <option value="ALL">Seluruh 26 Kecamatan ({locations.length})</option>
                  {KECAMATAN_KLATEN.map((k) => (
                    <option key={k} value={k}>
                      Kec. {k} ({countByKec.get(k) ?? 0} titik)
                    </option>
                  ))}
                </select>

                <div className="space-y-1 pt-0.5">
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>Radius Pencarian</span>
                    <span className="font-mono text-[#005BAA]">{lbsRadiusKm} km</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={15}
                    step={1}
                    value={lbsRadiusKm}
                    onChange={(e) => setLbsRadiusKm(Number(e.target.value))}
                    className="w-full accent-[#005BAA]"
                  />
                </div>
              </div>

              {/* Route Step-by-Step Box */}
              {activeRoute && (
                <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-tech text-xs font-bold text-[#005BAA] inline-flex items-center gap-1.5">
                      <Route className="size-3.5" />
                      Rute ke {activeRoute.targetName}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                      {formatDistanceKm(activeRoute.data.distanceKm)} · ~
                      {activeRoute.data.durationMin} mnt
                    </span>
                  </div>
                  <ol className="list-decimal list-inside text-[11px] text-slate-700 space-y-1 max-h-32 overflow-y-auto">
                    {activeRoute.data.steps.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Filtered / Nearest Location Cards */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="font-tech text-[11px] font-bold uppercase tracking-wider text-[#0F3D6E]">
                    {userLoc ? "Lokasi Terdekat" : "Daftar Lokasi Klaten"}
                  </p>
                  <span className="font-mono text-xs font-bold text-[#005BAA]">
                    {filteredLocations.length}
                  </span>
                </div>

                <div className="space-y-2">
                  {filteredLocations.slice(0, visibleListCount).map(({ loc, distKm }) => {
                    const meta = CAT_PIN_META[loc.kategori];
                    const selected = selectedLocId === loc.id;
                    return (
                      <div
                        key={loc.id}
                        className={`rounded-xl bg-white border p-2.5 space-y-2 transition-all ${
                          selected
                            ? "border-[#005BAA] ring-2 ring-[#005BAA]/15"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => focusLocation(loc)}
                          className="w-full text-left cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-[#081421] leading-snug">
                              {loc.nama_lokasi}
                            </span>
                            <span
                              style={{ backgroundColor: meta.color }}
                              className="shrink-0 px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold text-white"
                            >
                              {meta.code}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                            <span>Kec. {loc.kecamatan}</span>
                            {distKm !== null && (
                              <span className="font-mono font-bold text-[#005BAA]">
                                {formatDistanceKm(distKm)} · ~
                                {estimateMinutes(distKm)} mnt
                              </span>
                            )}
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 pt-1 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => handleShowRoute(loc)}
                            className="flex-1 py-1.5 px-2 rounded-lg bg-[#005BAA] hover:bg-[#0F3D6E] text-white text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            Rute di Peta
                          </button>
                          <a
                            href={buildGoogleMapsUrl(
                              { lat: loc.latitude, lng: loc.longitude },
                              userLoc
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 py-1.5 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11px] font-semibold"
                          >
                            Maps
                            <ExternalLink className="size-3" />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                  {filteredLocations.length > visibleListCount && (
                    <button
                      type="button"
                      onClick={() => setVisibleListCount((c) => c + 50)}
                      className="w-full py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-tech font-bold text-[#005BAA] transition-colors cursor-pointer"
                    >
                      Muat lebih banyak ({filteredLocations.length - visibleListCount} tersisa)
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* ==================== PANEL 2: GEOINT ==================== */
            <div className="space-y-3.5">
              {/* Heatmap & Choropleth Controls */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
                <p className="font-tech text-[11px] font-bold uppercase tracking-wider text-[#0F3D6E]">
                  Heatmap &amp; Choropleth 26 Kecamatan
                </p>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Sumber Heatmap Kepadatan
                  </label>
                  <select
                    value={heatFilter}
                    onChange={(e) =>
                      setHeatFilter(
                        e.target.value as KategoriLokasi | "ALL" | "NONE"
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                  >
                    <option value="ALL">Gabungan ({locations.length} Titik Ekonomi)</option>
                    <option value="Pariwisata">Khusus Pariwisata ({catCounts.pw})</option>
                    <option value="Pasar/Perdagangan">Khusus Pasar Rakyat ({catCounts.ps})</option>
                    <option value="Sentra UMKM/Industri">Khusus Sentra UMKM ({catCounts.um})</option>
                    <option value="NONE">Nonaktifkan Heatmap</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Pewarnaan Poligon Kecamatan
                  </label>
                  <select
                    value={choroplethMetric}
                    onChange={(e) =>
                      setChoroplethMetric(e.target.value as ChoroplethMetric)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                  >
                    <option value="kepadatan">Kepadatan Penduduk (jiwa/km²)</option>
                    <option value="penduduk">Jumlah Penduduk (jiwa)</option>
                    <option value="luas_km2">Luas Wilayah (km²)</option>
                    <option value="titik">Jumlah Titik Ekonomi</option>
                    <option value="none">Batas Administrasi Saja</option>
                  </select>
                </div>
              </div>

              {/* Buffer Analysis & Blank Spot (exact project_gps!) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
                <p className="font-tech text-[11px] font-bold uppercase tracking-wider text-[#0F3D6E]">
                  Buffer Jangkauan &amp; Blank Spot
                </p>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span>Radius Layanan</span>
                    <span className="font-mono text-[#005BAA]">
                      {bufferRadiusKm.toFixed(1)} km
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    step={0.5}
                    value={bufferRadiusKm}
                    onChange={(e) => setBufferRadiusKm(Number(e.target.value))}
                    className="w-full accent-[#005BAA]"
                  />
                </div>

                <div className="space-y-1.5">
                  {(
                    [
                      ["pw", "Buffer Pariwisata", "#16A34A"],
                      ["ps", "Buffer Pasar Rakyat", "#005BAA"],
                      ["um", "Buffer Sentra UMKM", "#EA580C"],
                      ["blankSpot", "Zona Blank Spot (Belum Terjangkau)", "#DC2626"],
                    ] as const
                  ).map(([key, label, color]) => (
                    <label
                      key={key}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="size-3 rounded-xs shrink-0"
                          style={{ backgroundColor: color }}
                        />
                        {label}
                      </span>
                      <input
                        type="checkbox"
                        checked={layerFlags[key]}
                        onChange={(e) =>
                          setLayerFlags((prev) => ({
                            ...prev,
                            [key]: e.target.checked,
                          }))
                        }
                        className="accent-[#005BAA]"
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Spatial KPI Grid 2x2 with Vivid Semantic Colors */}
              {geointMetrics && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
                  <p className="font-tech text-[11px] font-bold uppercase tracking-wider text-[#0F3D6E]">
                    Ringkasan Spasial Klaten
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-white border border-emerald-200 p-2.5">
                      <p className="text-[11px] font-semibold text-slate-500">
                        Area Terjangkau
                      </p>
                      <p className="font-mono text-lg font-extrabold text-emerald-600 mt-0.5">
                        {geointMetrics.coveredPct.toFixed(1)}%
                      </p>
                      <p className="font-mono text-[10px] text-slate-500">
                        {formatAreaKm2(geointMetrics.coveredAreaM2)}
                      </p>
                    </div>

                    <div className="rounded-lg bg-white border border-rose-200 p-2.5">
                      <p className="text-[11px] font-semibold text-slate-500">
                        Zona Blank Spot
                      </p>
                      <p className="font-mono text-lg font-extrabold text-rose-600 mt-0.5">
                        {geointMetrics.blankPct.toFixed(1)}%
                      </p>
                      <p className="font-mono text-[10px] text-slate-500">
                        {formatAreaKm2(geointMetrics.blankAreaM2)}
                      </p>
                    </div>

                    <div className="rounded-lg bg-white border border-slate-200 p-2.5">
                      <p className="text-[11px] font-semibold text-slate-500">
                        Luas Poligon Klaten
                      </p>
                      <p className="font-mono text-base font-extrabold text-[#005BAA] mt-0.5">
                        {formatAreaKm2(geointMetrics.totalAreaM2)}
                      </p>
                      <p className="font-mono text-[10px] text-slate-500">
                        26 Kecamatan
                      </p>
                    </div>

                    <div className="rounded-lg bg-white border border-slate-200 p-2.5">
                      <p className="text-[11px] font-semibold text-slate-500">
                        Total Titik Aktif
                      </p>
                      <p className="font-mono text-base font-extrabold text-[#081421] mt-0.5">
                        {locations.length} Titik
                      </p>
                      <p className="font-mono text-[10px] text-slate-500">
                        PW {catCounts.pw} · PS {catCounts.ps} · UM {catCounts.um}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Per-Kecamatan Blank Spot Table with Red/Amber/Green Contrast */}
              {geointMetrics && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-tech text-[11px] font-bold uppercase tracking-wider text-[#0F3D6E]">
                      Prioritas Blank Spot per Kecamatan
                    </p>
                    <button
                      type="button"
                      onClick={handleExportBlankSpotCsv}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white hover:bg-[#005BAA] border border-slate-300 text-[10px] font-tech font-bold text-[#005BAA] hover:text-white transition-colors cursor-pointer"
                    >
                      <Download className="size-3" />
                      CSV
                    </button>
                  </div>
                  <div className="max-h-56 overflow-y-auto bg-white rounded-lg border border-slate-200">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500 font-tech">
                        <tr>
                          <th className="py-1.5 px-2">Kecamatan</th>
                          <th className="py-1.5 px-2 text-right">Titik</th>
                          <th className="py-1.5 px-2 text-right">Blank Spot</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {geointMetrics.kecCoverage.map((row) => (
                          <tr
                            key={row.kecamatan}
                            onClick={() => setKecFilter(row.kecamatan)}
                            className="hover:bg-sky-50/70 cursor-pointer"
                          >
                            <td className="py-1.5 px-2 font-semibold text-slate-800">
                              {row.kecamatan}
                            </td>
                            <td className="py-1.5 px-2 text-right font-mono text-slate-600">
                              {row.titik}
                            </td>
                            <td className="py-1.5 px-2 text-right font-mono font-bold">
                              <span
                                className={`px-1.5 py-0.5 rounded ${
                                  row.blankPct >= 60
                                    ? "bg-rose-100 text-rose-700"
                                    : row.blankPct >= 30
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-emerald-100 text-emerald-700"
                                }`}
                              >
                                {row.blankPct}%
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* ================================================================= */}
      {/* RIGHT FULL-BLEED LEAFLET MAP STAGE (project_gps .map-stage)       */}
      {/* ================================================================= */}
      <div className="relative h-dvh w-full">
        <div
          ref={mapContainerRef}
          className="h-full w-full"
          role="application"
          aria-label="Peta Interaktif 26 Kecamatan Kabupaten Klaten"
        />

        {/* Top-Left Floating Back-to-Home & Share Map Link Pills */}
        <div className="absolute top-3 left-14 z-[450] flex items-center gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#071320]/90 hover:bg-[#005BAA] text-white text-xs font-tech font-bold shadow-md border border-white/15 backdrop-blur-xs transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            <span>Kembali ke Beranda</span>
          </Link>

          <button
            type="button"
            onClick={handleShareMapLink}
            title="Salin tautan peta beserta filter aktif"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-tech font-bold shadow-md border backdrop-blur-xs transition-colors cursor-pointer ${
              copiedLink
                ? "bg-[#16A34A] text-white border-emerald-300/40"
                : "bg-white/95 hover:bg-[#005BAA] text-[#081421] hover:text-white border-slate-300/80"
            }`}
          >
            {copiedLink ? (
              <>
                <Check className="size-3.5" />
                <span className="hidden sm:inline">Tautan Disalin</span>
              </>
            ) : (
              <>
                <Share2 className="size-3.5" />
                <span className="hidden sm:inline">Salin Tautan</span>
              </>
            )}
          </button>
        </div>

        {/* Top-Right Floating Overlay (Manual Pin Banner + Legend Card) */}
        <div className="absolute top-3 right-3 z-[450] flex flex-col items-end gap-2 pointer-events-none">
          {manualPinMode && (
            <div className="pointer-events-auto bg-[#F7941D] text-white px-3.5 py-2 rounded-lg text-xs font-bold shadow-md">
              Klik titik mana saja di peta Klaten untuk simulasi lokasi Anda
            </div>
          )}

          <div className="pointer-events-auto bg-white/95 backdrop-blur-xs border border-slate-200 rounded-xl p-3 shadow-md min-w-[198px] text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-100">
              <span className="font-tech font-bold text-[#0F3D6E]">
                Legenda Peta Klaten
              </span>
              <a
                href="/api/lokasi?format=geojson"
                download="lokasi-ekonomi-klaten.geojson"
                title={`Unduh GeoJSON ${locations.length} titik`}
                className="text-[#005BAA] hover:text-[#0F3D6E]"
              >
                <Download className="size-3.5" />
              </a>
            </div>

            <div className="flex items-center gap-2 text-slate-700">
              <span className="size-2.5 rounded-full bg-[#16A34A] ring-2 ring-white shadow-xs" />
              <span>PW · Pariwisata ({catCounts.pw})</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700">
              <span className="size-2.5 rounded-full bg-[#005BAA] ring-2 ring-white shadow-xs" />
              <span>PS · Pasar Rakyat ({catCounts.ps})</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700">
              <span className="size-2.5 rounded-full bg-[#EA580C] ring-2 ring-white shadow-xs" />
              <span>UM · Sentra UMKM ({catCounts.um})</span>
            </div>
            {mode === "geoint" && (
              <div className="flex items-center gap-2 text-slate-700 pt-1 border-t border-slate-100">
                <span className="size-3 rounded-xs bg-slate-800/40 border border-rose-600" />
                <span>Zona Blank Spot</span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom-Left Compact Basemap Switcher */}
        <div className="absolute bottom-5 left-3 z-[450] inline-flex items-center gap-1 bg-[#071320]/90 backdrop-blur-xs border border-white/15 rounded-xl p-1 shadow-md">
          <Layers className="size-3.5 text-sky-400 mx-1.5" />
          {(["osm", "esri-street", "esri-gray", "esri-satellite"] as BasemapKey[]).map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() => setBasemap(key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-tech font-semibold transition-colors cursor-pointer ${
                  basemap === key
                    ? "bg-[#005BAA] text-white"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {BASEMAP_OPTIONS[key].label}
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
