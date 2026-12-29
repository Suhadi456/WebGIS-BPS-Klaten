"use client";

import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  useMapEvents,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import { KLATEN_CENTER } from "@/lib/mock-data";

interface CoordinatePickerMapProps {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number) => void;
}

const pickerIcon = L.divIcon({
  className: "coordinate-picker-pin",
  iconSize: [34, 34],
  iconAnchor: [17, 34],
  html: `
    <div style="
      width: 34px;
      height: 34px;
      border-radius: 50% 50% 50% 4px;
      transform: rotate(-45deg);
      background: #0F3D6E;
      border: 3px solid #ffffff;
      box-shadow: 0 4px 12px rgba(15,61,110,0.4);
      display: flex;
      align-items: center;
      justify-content: center;
    ">
      <div style="width: 8px; height: 8px; border-radius: 9999px; background: #38BDF8;"></div>
    </div>
  `,
});

function MapClickHandler({
  onSelect,
}: {
  onSelect: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      onSelect(lat, lng);
    },
  });
  return null;
}

function RecenterHelper({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
      map.setView([lat, lng], map.getZoom());
    }
  }, [lat, lng, map]);
  return null;
}

export default function CoordinatePickerMap({
  latitude,
  longitude,
  onChange,
}: CoordinatePickerMapProps) {
  const validLat = Number.isFinite(latitude) ? latitude : KLATEN_CENTER[0];
  const validLng = Number.isFinite(longitude) ? longitude : KLATEN_CENTER[1];

  return (
    <div className="space-y-1.5">
      <div className="h-[260px] w-full rounded-xl overflow-hidden border border-slate-300 bg-slate-100">
        <MapContainer
          center={[validLat, validLng]}
          zoom={12}
          scrollWheelZoom={true}
          className="h-full w-full"
        >
          <TileLayer
            attribution="Tiles &copy; Esri &mdash; Source: Esri, TomTom, Garmin, OSM"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}"
          />
          <MapClickHandler onSelect={onChange} />
          <RecenterHelper lat={validLat} lng={validLng} />
          <Marker position={[validLat, validLng]} icon={pickerIcon} />
        </MapContainer>
      </div>
      <p className="text-[11px] text-slate-500">
        Klik langsung titik lokasi di peta Kabupaten Klaten untuk mengisi{" "}
        <code className="font-mono">latitude</code> dan{" "}
        <code className="font-mono">longitude</code> secara otomatis.
      </p>
    </div>
  );
}
