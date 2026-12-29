export type BasemapKey = "esri-gray" | "esri-street" | "osm" | "esri-satellite";

export interface BasemapOption {
  key: BasemapKey;
  label: string;
  url: string;
  attribution: string;
  maxZoom: number;
}

export const BASEMAP_OPTIONS: Record<BasemapKey, BasemapOption> = {
  "esri-gray": {
    key: "esri-gray",
    label: "Kanvas Terang",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ",
    maxZoom: 16,
  },
  "esri-street": {
    key: "esri-street",
    label: "Peta Jalan",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri &mdash; Source: Esri, TomTom, Garmin, OSM",
    maxZoom: 18,
  },
  osm: {
    key: "osm",
    label: "OpenStreetMap",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  },
  "esri-satellite": {
    key: "esri-satellite",
    label: "Satelit",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics",
    maxZoom: 18,
  },
};
