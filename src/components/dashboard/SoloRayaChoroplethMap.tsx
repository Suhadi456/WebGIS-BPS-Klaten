"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import type { Indikator } from "@/types/database";
import {
  formatAngka,
  formatNilaiDenganSatuan,
  getChoroplethColor,
  getIndicatorDecimals,
  type RegionComparisonRow,
} from "@/lib/analytics";
import { KLATEN_KODE_BPS, SOLORAYA_CENTER } from "@/lib/mock-data";
import { BASEMAP_OPTIONS, type BasemapKey } from "@/lib/map-tiles";
import { fetchGeoJsonCached } from "@/lib/data-service";

interface SoloRayaProps {
  kode_bps: string;
  nama_wilayah: string;
  nama_singkat?: string;
  centroid?: [number, number];
}

interface SoloRayaChoroplethMapProps {
  rows: RegionComparisonRow[];
  indikator: Indikator;
  tahun: number;
  selectedKode: string;
  onSelectKode: (kode: string) => void;
}

const CHOROPLETH_BASEMAPS: BasemapKey[] = [
  "esri-satellite",
  "esri-street",
  "esri-gray",
];

export default function SoloRayaChoroplethMap({
  rows,
  indikator,
  tahun,
  selectedKode,
  onSelectKode,
}: SoloRayaChoroplethMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const geoLayerRef = useRef<L.GeoJSON | null>(null);
  const labelsLayerRef = useRef<L.LayerGroup | null>(null);
  const geoDataRef = useRef<FeatureCollection<Geometry, SoloRayaProps> | null>(null);

  const [geoReady, setGeoReady] = useState(false);
  const [basemap, setBasemap] = useState<BasemapKey>("esri-satellite");

  const onSelectRef = useRef(onSelectKode);
  onSelectRef.current = onSelectKode;

  const rowMap = useMemo(() => {
    const map = new Map<string, RegionComparisonRow>();
    rows.forEach((r) => map.set(r.kode_bps, r));
    return map;
  }, [rows]);

  const { minVal, maxVal } = useMemo(() => {
    const valid = rows
      .map((r) => r.nilai)
      .filter((v): v is number => v !== null && !Number.isNaN(v));
    if (valid.length === 0) return { minVal: 0, maxVal: 0 };
    return { minVal: Math.min(...valid), maxVal: Math.max(...valid) };
  }, [rows]);

  const dec = getIndicatorDecimals(indikator.kode_indikator);

  // 1. Initialize Native Leaflet Map ONCE
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: SOLORAYA_CENTER,
      zoom: 9,
      scrollWheelZoom: false,
      preferCanvas: true,
    });

    const cfg = BASEMAP_OPTIONS["esri-satellite"];
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);

    labelsLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    fetchGeoJsonCached<FeatureCollection<Geometry, SoloRayaProps>>(
      "/geojson/soloraya.geojson"
    )
      .then((json) => {
        if (!mapRef.current) return;
        geoDataRef.current = json;
        const layer = L.geoJSON(json, {
          style: { color: "#FFFFFF", weight: 1.2, fillOpacity: 0.8 },
          onEachFeature: (feat, lyr) => {
            const kode = (feat.properties as SoloRayaProps)?.kode_bps ?? "";
            lyr.on("click", () => onSelectRef.current(kode));
          },
        }).addTo(mapRef.current);
        geoLayerRef.current = layer;

        const b = layer.getBounds();
        if (b.isValid()) mapRef.current.fitBounds(b, { padding: [20, 20] });
        setGeoReady(true);
      })
      .catch(() => {});

    return () => {
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      geoLayerRef.current = null;
      labelsLayerRef.current = null;
    };
  }, []);

  // 2. Switch Basemap In-Place
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) map.removeLayer(tileRef.current);
    const cfg = BASEMAP_OPTIONS[basemap];
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);
    tileRef.current.bringToBack();
  }, [basemap]);

  // 3. Update Polygon Colors, Tooltips, & Region Labels IN-PLACE (60 FPS, ZERO remount!)
  useEffect(() => {
    const geoLayer = geoLayerRef.current;
    const labelsLayer = labelsLayerRef.current;
    const fc = geoDataRef.current;
    if (!geoLayer || !labelsLayer || !fc || !geoReady) return;

    geoLayer.eachLayer((sub) => {
      const pathLyr = sub as L.Path & {
        feature?: Feature<Geometry, SoloRayaProps>;
      };
      const props = pathLyr.feature?.properties;
      const kode = props?.kode_bps ?? "";
      const nama = props?.nama_wilayah ?? "Wilayah";
      const row = rowMap.get(kode);
      const isKlaten = kode === KLATEN_KODE_BPS;
      const isSelected = kode === selectedKode;

      pathLyr.setStyle({
        fillColor: getChoroplethColor(
          row?.nilai ?? null,
          minVal,
          maxVal,
          indikator.arah_ideal
        ),
        weight: isSelected ? 3 : isKlaten ? 2.2 : 1.1,
        opacity: 1,
        color: isSelected ? "#F7941D" : isKlaten ? "#071320" : "#FFFFFF",
        fillOpacity:
          basemap === "esri-satellite" ? 0.65 : isSelected ? 0.94 : 0.82,
      });

      const nilaiText = formatNilaiDenganSatuan(
        row?.nilai,
        indikator.satuan,
        indikator.kode_indikator
      );
      const rankText = row?.peringkat ? `#${row.peringkat}/7` : "—";
      pathLyr.unbindTooltip();
      pathLyr.bindTooltip(
        `<div style="min-width:155px;">
          <div style="font-weight:700;color:#081421;font-size:12px;">${nama}</div>
          <div style="display:flex;justify-content:space-between;gap:12px;margin-top:4px;font-size:12px;">
            <strong style="color:#005BAA;font-variant-numeric:tabular-nums;">${nilaiText}</strong>
            <span style="color:#64748B;font-size:11px;">${rankText}</span>
          </div>
        </div>`,
        { sticky: true, direction: "top", opacity: 0.98 }
      );
    });

    labelsLayer.clearLayers();
    for (const f of fc.features) {
      if (!Array.isArray(f.properties?.centroid)) continue;
      const kode = f.properties.kode_bps;
      const shortName = f.properties.nama_singkat ?? f.properties.nama_wilayah;
      const isKlaten = kode === KLATEN_KODE_BPS;
      const isSelected = kode === selectedKode;

      const icon = L.divIcon({
        className: "region-map-label",
        iconSize: [76, 22],
        iconAnchor: [38, 11],
        html: `
          <div style="display:flex;justify-content:center;pointer-events:none;">
            <span style="
              font-size:10px;font-weight:700;
              color:${isKlaten ? "#FFFFFF" : "#071320"};
              background:${isKlaten ? "#005BAA" : "rgba(255,255,255,0.92)"};
              border:1.5px solid ${
                isSelected ? "#F7941D" : isKlaten ? "#68B92E" : "rgba(15,23,42,0.18)"
              };
              padding:1px 6px;border-radius:4px;white-space:nowrap;
            ">${shortName}</span>
          </div>
        `,
      });
      L.marker(f.properties.centroid, { icon, interactive: false }).addTo(
        labelsLayer
      );
    }
  }, [geoReady, rowMap, minVal, maxVal, indikator, tahun, selectedKode, basemap]);

  return (
    <div className="space-y-2.5">
      <div className="hud-frame text-sky-400">
        <div className="hud-corners">
          <div className="relative h-[400px] sm:h-[430px] w-full rounded-xl overflow-hidden border border-white/15 bg-[#0D2136]">
            <div ref={containerRef} className="h-full w-full" />

            <div className="absolute bottom-3 left-3 z-[400] inline-flex items-center gap-0.5 bg-[#071320]/90 backdrop-blur-xs border border-white/15 rounded-lg p-1">
              {CHOROPLETH_BASEMAPS.map((key) => {
                const active = basemap === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setBasemap(key)}
                    className={`px-2 py-1 rounded-md text-[10px] font-tech font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-[#005BAA] text-white"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {BASEMAP_OPTIONS[key].label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Single Clean Gradient Bar Scale */}
      <div className="flex items-center justify-between gap-3 text-[11px] font-tech text-slate-400">
        <span className="tabular-nums text-rose-300">
          {indikator.arah_ideal === "naik"
            ? formatAngka(minVal, dec)
            : formatAngka(maxVal, dec)}
        </span>
        <div
          className="h-1.5 flex-1 rounded-full"
          style={{
            background:
              "linear-gradient(90deg, #CBD5E1 0%, #60A5FA 28%, #005BAA 55%, #0284C7 78%, #68B92E 100%)",
          }}
        />
        <span className="tabular-nums text-[#68B92E] font-bold">
          {indikator.arah_ideal === "naik"
            ? formatAngka(maxVal, dec)
            : formatAngka(minVal, dec)}{" "}
          (Terbaik)
        </span>
      </div>
    </div>
  );
}
