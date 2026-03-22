import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { supabase } from "../../services/supabase";

const QC_EVAC_CENTERS = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: {
        site_id: "EVAC-DMY-01",
        barangay: "Damayan",
        location: "Cong Calalay Elementary School",
      },
      geometry: { type: "Point", coordinates: [121.0156, 14.6415] },
    },
    {
      type: "Feature",
      properties: {
        site_id: "EVAC-BAGS-01",
        barangay: "Bagong Silangan",
        location: "Bagong Silangan Evacuation Site",
      },
      geometry: { type: "Point", coordinates: [121.1118, 14.7061] },
    },
    {
      type: "Feature",
      properties: {
        site_id: "EVAC-BHLS-01",
        barangay: "Batasan Hills",
        location: "Batasan Hills Covered Court",
      },
      geometry: { type: "Point", coordinates: [121.0921, 14.6931] },
    },
  ],
};

const FIRE_STATIONS = [
  {
    id: "FIRE-001",
    name: "Quezon City Fire District (Main)",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Kalayaan Ave., Diliman",
    lat: 14.6468,
    lng: 121.0506,
  },
  {
    id: "FIRE-002",
    name: "Agham Fire Station",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Agham Road, Brgy. Bagong Pag-asa",
    lat: 14.6545,
    lng: 121.0378,
  },
  {
    id: "FIRE-003",
    name: "Central Fire Station",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Quezon City Hall Compound",
    lat: 14.6433,
    lng: 121.05,
  },
  {
    id: "FIRE-004",
    name: "Novaliches Fire Station",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Quirino Highway, Novaliches",
    lat: 14.7073,
    lng: 121.0381,
  },
  {
    id: "FIRE-005",
    name: "Fairview Fire Station",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Brgy. Fairview",
    lat: 14.6983,
    lng: 121.0664,
  },
  {
    id: "FIRE-006",
    name: "Project 6 Fire Station",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Road 7 cor. Road 8, Brgy. Project 6",
    lat: 14.6657,
    lng: 121.0344,
  },
  {
    id: "FIRE-007",
    name: "San Bartolome Fire Station",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Brgy. San Bartolome",
    lat: 14.7001,
    lng: 121.0267,
  },
  {
    id: "FIRE-008",
    name: "Lagro Fire Station",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Brgy. Lagro",
    lat: 14.7175,
    lng: 121.0617,
  },
  {
    id: "FIRE-009",
    name: "Pinagkaisahan Fire Station",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Aurora Blvd. cor. Balete Drive",
    lat: 14.6202,
    lng: 121.0408,
  },
  {
    id: "FIRE-010",
    name: "Krus na Ligas Fire Station",
    type: "FIRE_STATION",
    status: "AVAILABLE",
    address: "Brgy. Krus na Ligas",
    lat: 14.6406,
    lng: 121.0631,
  },
];

const HOSPITALS = [
  {
    id: "MED-001",
    name: "East Avenue Medical Center",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "Government (Tertiary)",
    address: "East Avenue, Diliman",
    lat: 14.641944,
    lng: 121.048056,
  },
  {
    id: "MED-002",
    name: "St. Luke's Medical Center - QC",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "Private",
    address: "279 E. Rodriguez Sr. Ave.",
    lat: 14.622778,
    lng: 121.023333,
  },
  {
    id: "MED-003",
    name: "Philippine Heart Center",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "Gov't (Specialized)",
    address: "East Avenue, Diliman",
    lat: 14.643889,
    lng: 121.048333,
  },
  {
    id: "MED-004",
    name: "Lung Center of the Philippines",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "Gov't (Specialized)",
    address: "Quezon Avenue",
    lat: 14.6475,
    lng: 121.045833,
  },
  {
    id: "MED-005",
    name: "National Kidney & Transplant Institute",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "Gov't (Specialized)",
    address: "East Avenue, Diliman",
    lat: 14.647222,
    lng: 121.047222,
  },
  {
    id: "MED-006",
    name: "Capitol Medical Center",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "Private",
    address: "Quezon Ave. cor. Scout Magbanua",
    lat: 14.634306,
    lng: 121.022694,
  },
  {
    id: "MED-007",
    name: "Philippine Children's Medical Center",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "Gov't (Pediatric)",
    address: "Quezon Avenue",
    lat: 14.6475,
    lng: 121.041389,
  },
  {
    id: "MED-008",
    name: "National Children's Hospital",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "Gov't (Pediatric)",
    address: "E. Rodriguez Sr. Avenue",
    lat: 14.620278,
    lng: 121.020833,
  },
  {
    id: "MED-009",
    name: "Philippine Orthopedic Center",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "Gov't (Specialized)",
    address: "Banawe cor. Maria Clara St.",
    lat: 14.6275,
    lng: 121.003333,
  },
  {
    id: "MED-010",
    name: "Quezon City General Hospital",
    type: "HOSPITAL",
    status: "AVAILABLE",
    category: "City Government",
    address: "Seminary Road, Bahay Toro",
    lat: 14.66,
    lng: 121.02,
  },
];

export default function MapComponent({
  incidents = [],
  incidentsLoading = false,
  setSelectedIncident,
  setSelectedMapItem,
  selectedIncident,
  selectedResponder,
  showRoutes = true,
  showEvacCenters = true,
  showWeather = false,
  showIncidents = true,
  showSensors = true,
  showResponders = true,
  showMask = true,
}) {
  const mapRef = useRef(null);
  const boundaryLayerRef = useRef(null);
  const maskLayerRef = useRef(null);
  const sensorsLayerRef = useRef(null);
  const evacLayerRef = useRef(null);
  const fireLayerRef = useRef(null);
  const hospitalLayerRef = useRef(null);
  const incidentLayerRef = useRef(null);
  const weatherLayerRef = useRef(null);
  const routeLayerRef = useRef(null);
  const routeAbortRef = useRef(null);

  const [isMapLoading, setIsMapLoading] = useState(true);
  const [floodSensors, setFloodSensors] = useState([]);
  const [sensorsLoading, setSensorsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadFloodSensors() {
      const { data, error } = await supabase
        .from("flood_sensors")
        .select(
          "id, sensor_code, barangay, latitude, longitude, distance_cm, rise_cm, level_percent, alert_level, is_online, updated_at"
        )
        .order("id", { ascending: true });

      if (error) {
        console.error("Flood sensors fetch error:", error);
        if (isMounted) setSensorsLoading(false);
        return;
      }

      if (isMounted) {
        setFloodSensors(data || []);
        setSensorsLoading(false);
      }
    }

    loadFloodSensors();
    const timer = setInterval(loadFloodSensors, 3000);

    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (mapRef.current) return;

    let cancelled = false;

    const map = L.map("map-container", {
      zoomControl: false,
      attributionControl: false,
    }).setView([14.676, 121.0437], 12);

    mapRef.current = map;

    map.on("click", () => {
      setSelectedIncident(null);
      setSelectedMapItem(null);
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    fetch("/data/qc-boundary.geojson")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load qc-boundary.geojson");
        return res.json();
      })
      .then((qcGeoJSON) => {
        if (cancelled || !mapRef.current) return;

        boundaryLayerRef.current = L.geoJSON(qcGeoJSON, {
          style: {
            color: "#d4d4d8",
            weight: 2,
            opacity: 1,
            fillColor: "transparent",
            fillOpacity: 0,
          },
        }).addTo(map);

        const feature = qcGeoJSON.features?.[0];
        const geom = feature?.geometry;

        if (geom) {
          const WORLD_MASK = [
            [180, 90],
            [-180, 90],
            [-180, -90],
            [180, -90],
            [180, 90],
          ];

          let maskCoordinates = null;

          if (geom.type === "Polygon") {
            maskCoordinates = [WORLD_MASK, ...geom.coordinates];
          } else if (geom.type === "MultiPolygon") {
            maskCoordinates = [WORLD_MASK, ...geom.coordinates[0]];
          }

          if (maskCoordinates) {
            const maskGeoJSON = {
              type: "Feature",
              geometry: {
                type: "Polygon",
                coordinates: maskCoordinates,
              },
            };

            maskLayerRef.current = L.geoJSON(maskGeoJSON, {
              style: {
                color: "transparent",
                weight: 0,
                fillColor: "#000000",
                fillOpacity: 0.85,
              },
            }).addTo(map);
          }
        }

        sensorsLayerRef.current = L.layerGroup();

        evacLayerRef.current = L.layerGroup();
        QC_EVAC_CENTERS.features.forEach((feature) => {
          const [lng, lat] = feature.geometry.coordinates;
          const { site_id, location } = feature.properties;

          const evacIcon = L.divIcon({
            className: "",
            html: `
              <div style="
                width:22px;
                height:22px;
                border-radius:9999px;
                background:#22c55e;
                color:white;
                display:flex;
                align-items:center;
                justify-content:center;
                font-size:12px;
                font-weight:bold;
                box-shadow:0 0 12px #22c55e;
                border:2px solid #14532d;
              ">H</div>
            `,
            iconSize: [22, 22],
            iconAnchor: [11, 11],
          });

          const marker = L.marker([lat, lng], { icon: evacIcon }).bindPopup(`
            <div style="font-family: monospace; color: black;">
              <strong>${site_id}</strong><br/>
              ${location}
            </div>
          `);

          marker.on("click", (e) => {
            if (e.originalEvent) L.DomEvent.stopPropagation(e.originalEvent);
            setSelectedIncident(null);
            setSelectedMapItem({
              kind: "evac",
              site_id,
              barangay: feature.properties.barangay,
              location,
              latitude: lat,
              longitude: lng,
            });
          });

          evacLayerRef.current.addLayer(marker);
        });

        fireLayerRef.current = L.layerGroup();
        FIRE_STATIONS.forEach((station) => {
          const fireIcon = L.divIcon({
            className: "",
            html: `
              <div style="
                width:22px;
                height:22px;
                border-radius:9999px;
                background:#f97316;
                color:white;
                display:flex;
                align-items:center;
                justify-content:center;
                font-size:11px;
                font-weight:bold;
                box-shadow:0 0 12px #f97316;
                border:2px solid rgba(255,255,255,0.7);
              ">F</div>
            `,
            iconSize: [22, 22],
            iconAnchor: [11, 11],
          });

          const marker = L.marker([station.lat, station.lng], {
            icon: fireIcon,
          }).bindPopup(`
            <div style="font-family: monospace; color: black;">
              <strong>${station.name}</strong><br/>
              ${station.address}<br/>
              ${station.type}<br/>
              Status: <b>${station.status}</b>
            </div>
          `);

          marker.on("click", (e) => {
            if (e.originalEvent) L.DomEvent.stopPropagation(e.originalEvent);
            setSelectedIncident(null);
            setSelectedMapItem({
              kind: "fire",
              ...station,
            });
          });

          fireLayerRef.current.addLayer(marker);
        });

        hospitalLayerRef.current = L.layerGroup();
        HOSPITALS.forEach((hospital) => {
          const hospitalIcon = L.divIcon({
            className: "",
            html: `
              <div style="
                width:22px;
                height:22px;
                border-radius:9999px;
                background:#3b82f6;
                color:white;
                display:flex;
                align-items:center;
                justify-content:center;
                font-size:11px;
                font-weight:bold;
                box-shadow:0 0 12px #3b82f6;
                border:2px solid rgba(255,255,255,0.7);
              ">M</div>
            `,
            iconSize: [22, 22],
            iconAnchor: [11, 11],
          });

          const marker = L.marker([hospital.lat, hospital.lng], {
            icon: hospitalIcon,
          }).bindPopup(`
            <div style="font-family: monospace; color: black;">
              <strong>${hospital.name}</strong><br/>
              ${hospital.address}<br/>
              ${hospital.category}<br/>
              Status: <b>${hospital.status}</b>
            </div>
          `);

          marker.on("click", (e) => {
            if (e.originalEvent) L.DomEvent.stopPropagation(e.originalEvent);
            setSelectedIncident(null);
            setSelectedMapItem({
              kind: "hospital",
              ...hospital,
            });
          });

          hospitalLayerRef.current.addLayer(marker);
        });

        incidentLayerRef.current = L.layerGroup();

        if (sensorsLayerRef.current) sensorsLayerRef.current.addTo(map);
        if (evacLayerRef.current) evacLayerRef.current.addTo(map);
        if (fireLayerRef.current) fireLayerRef.current.addTo(map);
        if (hospitalLayerRef.current) hospitalLayerRef.current.addTo(map);
        if (incidentLayerRef.current) incidentLayerRef.current.addTo(map);

        if (boundaryLayerRef.current) {
          map.fitBounds(boundaryLayerRef.current.getBounds());
        }

        setIsMapLoading(false);
      })
      .catch((err) => {
        console.error("QC boundary load error:", err);
        setIsMapLoading(false);
      });

    return () => {
      cancelled = true;
      if (routeAbortRef.current) routeAbortRef.current.abort();
      map.remove();
      mapRef.current = null;
    };
  }, [setSelectedIncident, setSelectedMapItem]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !sensorsLayerRef.current || isMapLoading) return;

    sensorsLayerRef.current.clearLayers();

    floodSensors.forEach((sensor) => {
      const lat = Number(sensor.latitude);
      const lng = Number(sensor.longitude);

      if (Number.isNaN(lat) || Number.isNaN(lng)) return;

      const isOnline = sensor.is_online === true;
      const level = (sensor.alert_level || "normal").toLowerCase();
      const isCritical = isOnline && level === "critical";

      let sensorColor = "#ffffff";
      let labelText = "N";
      let textColor = "#111827";

      if (!isOnline) {
        sensorColor = "#9ca3af";
        labelText = "OFF";
        textColor = "#ffffff";
      } else if (level === "alert") {
        sensorColor = "#facc15";
        labelText = "W";
      } else if (level === "alarm") {
        sensorColor = "#fb923c";
        labelText = "A";
      } else if (level === "critical") {
        sensorColor = "#ef4444";
        labelText = "C";
        textColor = "#ffffff";
      }

      const updatedText = sensor.updated_at
        ? new Date(sensor.updated_at).toLocaleString()
        : "N/A";

      const distanceText =
        sensor.distance_cm === null || sensor.distance_cm === undefined
          ? "N/A"
          : Number(sensor.distance_cm).toFixed(1);

      const riseText =
        sensor.rise_cm === null || sensor.rise_cm === undefined
          ? "N/A"
          : Number(sensor.rise_cm).toFixed(1);

      const percentText =
        sensor.level_percent === null || sensor.level_percent === undefined
          ? "N/A"
          : sensor.level_percent;

      const sensorIcon = L.divIcon({
        className: "drrm-marker-shell",
        html: `
          <div class="drrm-sensor-marker ${isCritical ? "is-critical" : ""} ${
          !isOnline ? "is-offline" : ""
        }" style="--marker-color:${sensorColor}; --marker-text:${textColor};">
            <div class="drrm-sensor-pulse pulse-1"></div>
            <div class="drrm-sensor-pulse pulse-2"></div>
            <div class="drrm-sensor-head">
              <span>${labelText}</span>
              <div class="drrm-sensor-gloss"></div>
            </div>
            <div class="drrm-sensor-tip"></div>
          </div>
        `,
        iconSize: [38, 52],
        iconAnchor: [19, 42],
        popupAnchor: [0, -38],
      });

      const marker = L.marker([lat, lng], { icon: sensorIcon }).bindPopup(`
        <div style="font-family: monospace; color: black;">
          <strong>${sensor.sensor_code}</strong><br/>
          Brgy. ${sensor.barangay}<br/>
          Status: <b>${isOnline ? level.toUpperCase() : "OFFLINE"}</b><br/>
          Distance: <b>${distanceText}</b> cm<br/>
          Rise: <b>${riseText}</b> cm<br/>
          Percent: <b>${percentText}</b>%<br/>
          Updated: <b>${updatedText}</b>
        </div>
      `);

      marker.on("click", (e) => {
        if (e.originalEvent) L.DomEvent.stopPropagation(e.originalEvent);
        setSelectedIncident(null);
        setSelectedMapItem({
          kind: "sensor",
          id: sensor.id,
          sensor_code: sensor.sensor_code,
          barangay: sensor.barangay,
          latitude: sensor.latitude,
          longitude: sensor.longitude,
          alert_level: sensor.alert_level,
          distance_cm: sensor.distance_cm,
          rise_cm: sensor.rise_cm,
          level_percent: sensor.level_percent,
          is_online: sensor.is_online,
          updated_at: sensor.updated_at,
        });
      });

      sensorsLayerRef.current.addLayer(marker);
    });

    if (showSensors) {
      if (!map.hasLayer(sensorsLayerRef.current)) {
        sensorsLayerRef.current.addTo(map);
      }
    } else if (map.hasLayer(sensorsLayerRef.current)) {
      map.removeLayer(sensorsLayerRef.current);
    }
  }, [
    floodSensors,
    showSensors,
    isMapLoading,
    setSelectedIncident,
    setSelectedMapItem,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !incidentLayerRef.current || isMapLoading) return;

    incidentLayerRef.current.clearLayers();

    incidents.forEach((incident) => {
      if (
        typeof incident.lat !== "number" ||
        Number.isNaN(incident.lat) ||
        typeof incident.lng !== "number" ||
        Number.isNaN(incident.lng)
      ) {
        return;
      }

      const incidentIcon = L.divIcon({
        className: "drrm-marker-shell",
        html: `
          <div class="drrm-incident-marker">
            <div class="drrm-incident-pulse pulse-1"></div>
            <div class="drrm-incident-pulse pulse-2"></div>
            <div class="drrm-incident-core">
              <div class="drrm-incident-inner"></div>
            </div>
          </div>
        `,
        iconSize: [38, 38],
        iconAnchor: [19, 19],
        popupAnchor: [0, -18],
      });

      const marker = L.marker([incident.lat, incident.lng], {
        icon: incidentIcon,
      }).bindPopup(`
        <div style="font-family: monospace; color: black;">
          <strong>${incident.id}</strong><br/>
          Type: ${incident.type}<br/>
          Barangay: ${incident.brgy}<br/>
          Severity: <b>${incident.severity}</b><br/>
          Status: <b>${incident.status}</b>
        </div>
      `);

      marker.on("click", (e) => {
        if (e.originalEvent) L.DomEvent.stopPropagation(e.originalEvent);
        setSelectedIncident(incident);
        setSelectedMapItem({
          kind: "incident",
          ...incident,
        });
      });

      incidentLayerRef.current.addLayer(marker);
    });

    if (showIncidents) {
      if (!map.hasLayer(incidentLayerRef.current)) {
        incidentLayerRef.current.addTo(map);
      }
    } else if (map.hasLayer(incidentLayerRef.current)) {
      map.removeLayer(incidentLayerRef.current);
    }
  }, [
    incidents,
    showIncidents,
    setSelectedIncident,
    setSelectedMapItem,
    isMapLoading,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (fireLayerRef.current) {
      if (showResponders) {
        if (!map.hasLayer(fireLayerRef.current)) {
          fireLayerRef.current.addTo(map);
        }
      } else if (map.hasLayer(fireLayerRef.current)) {
        map.removeLayer(fireLayerRef.current);
      }
    }

    if (hospitalLayerRef.current) {
      if (showResponders) {
        if (!map.hasLayer(hospitalLayerRef.current)) {
          hospitalLayerRef.current.addTo(map);
        }
      } else if (map.hasLayer(hospitalLayerRef.current)) {
        map.removeLayer(hospitalLayerRef.current);
      }
    }
  }, [showResponders]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !evacLayerRef.current) return;

    if (showEvacCenters) {
      if (!map.hasLayer(evacLayerRef.current)) {
        evacLayerRef.current.addTo(map);
      }
    } else if (map.hasLayer(evacLayerRef.current)) {
      map.removeLayer(evacLayerRef.current);
    }
  }, [showEvacCenters]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !maskLayerRef.current) return;

    maskLayerRef.current.setStyle({
      fillOpacity: showMask ? 0.85 : 0,
    });
  }, [showMask]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (showWeather) {
      if (!weatherLayerRef.current) {
        weatherLayerRef.current = L.circle([14.66, 121.05], {
          radius: 6000,
          color: "#3b82f6",
          weight: 1,
          fillColor: "#3b82f6",
          fillOpacity: 0.08,
        });
      }

      if (!map.hasLayer(weatherLayerRef.current)) {
        weatherLayerRef.current.addTo(map);
      }
    } else if (
      weatherLayerRef.current &&
      map.hasLayer(weatherLayerRef.current)
    ) {
      map.removeLayer(weatherLayerRef.current);
    }
  }, [showWeather]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (routeAbortRef.current) {
      routeAbortRef.current.abort();
      routeAbortRef.current = null;
    }

    if (routeLayerRef.current) {
      map.removeLayer(routeLayerRef.current);
      routeLayerRef.current = null;
    }

    if (!showRoutes || !selectedIncident || !selectedResponder) return;

    const controller = new AbortController();
    routeAbortRef.current = controller;

    const startLng = selectedResponder.lng;
    const startLat = selectedResponder.lat;
    const endLng = selectedIncident.lng;
    const endLat = selectedIncident.lat;

    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;

    fetch(osrmUrl, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error("OSRM route fetch failed");
        return res.json();
      })
      .then((data) => {
        if (!data.routes || data.routes.length === 0) {
          throw new Error("No route returned");
        }

        const routeGeoJSON = data.routes[0].geometry;

        routeLayerRef.current = L.geoJSON(routeGeoJSON, {
          style: {
            color: "#22c55e",
            weight: 4,
            opacity: 0.9,
            dashArray: "10, 10",
          },
        }).addTo(map);

        const bounds = routeLayerRef.current.getBounds();
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [40, 40] });
        }
      })
      .catch((err) => {
        if (err.name === "AbortError") return;

        console.error("Route fetch error:", err);

        routeLayerRef.current = L.polyline(
          [
            [selectedResponder.lat, selectedResponder.lng],
            [selectedIncident.lat, selectedIncident.lng],
          ],
          {
            color: "#22c55e",
            weight: 4,
            opacity: 0.9,
            dashArray: "10, 10",
          }
        ).addTo(map);
      });

    return () => {
      controller.abort();
    };
  }, [selectedIncident, selectedResponder, showRoutes]);

  return (
    <div className="absolute inset-0 z-0 bg-black">
      <style>{`
        .drrm-marker-shell {
          background: transparent !important;
          border: none !important;
        }

        .drrm-sensor-marker {
          position: relative;
          width: 38px;
          height: 52px;
          display: flex;
          align-items: flex-start;
          justify-content: center;
          pointer-events: auto;
        }

        .drrm-sensor-pulse {
          position: absolute;
          top: 0px;
          left: 50%;
          width: 26px;
          height: 26px;
          border-radius: 9999px;
          background: var(--marker-color);
          transform: translateX(-50%) scale(0.8);
          opacity: 0;
        }

        .drrm-sensor-marker.is-critical .drrm-sensor-pulse {
          animation: drrmSensorCriticalPulse 1.7s ease-out infinite;
        }

        .drrm-sensor-marker.is-critical .drrm-sensor-pulse.pulse-2 {
          animation-delay: 0.85s;
        }

        .drrm-sensor-head {
          position: absolute;
          top: 0;
          left: 50%;
          transform: translateX(-50%);
          width: 26px;
          height: 26px;
          border-radius: 9999px;
          background: radial-gradient(circle at 35% 30%, #ffffff 0%, var(--marker-color) 58%, #111827 160%);
          border: 2px solid rgba(255,255,255,0.95);
          box-shadow:
            0 0 12px var(--marker-color),
            0 0 22px color-mix(in srgb, var(--marker-color) 45%, transparent);
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--marker-text);
          font-size: 10px;
          font-weight: 900;
          font-family: Arial, sans-serif;
          letter-spacing: 0.02em;
          z-index: 3;
        }

        .drrm-sensor-gloss {
          position: absolute;
          top: 3px;
          left: 4px;
          width: 10px;
          height: 6px;
          border-radius: 9999px;
          background: rgba(255,255,255,0.55);
          transform: rotate(-18deg);
          filter: blur(0.3px);
        }

        .drrm-sensor-tip {
          position: absolute;
          top: 21px;
          left: 50%;
          transform: translateX(-50%);
          width: 0;
          height: 0;
          border-left: 9px solid transparent;
          border-right: 9px solid transparent;
          border-top: 18px solid var(--marker-color);
          filter: drop-shadow(0 0 8px var(--marker-color));
          z-index: 2;
        }

        .drrm-sensor-marker.is-offline .drrm-sensor-head {
          box-shadow: 0 0 10px rgba(156,163,175,0.45);
        }

        .drrm-incident-marker {
          position: relative;
          width: 38px;
          height: 38px;
          display: flex;
          align-items: center;
          justify-content: center;
          pointer-events: auto;
        }

        .drrm-incident-pulse {
          position: absolute;
          width: 22px;
          height: 22px;
          border-radius: 9999px;
          background: rgba(239,68,68,0.4);
          box-shadow: 0 0 22px rgba(239,68,68,0.85);
          animation: drrmIncidentPulse 1.4s ease-out infinite;
        }

        .drrm-incident-pulse.pulse-2 {
          animation-delay: 0.7s;
        }

        .drrm-incident-core {
          position: relative;
          width: 18px;
          height: 18px;
          transform: rotate(45deg);
          background: linear-gradient(135deg, #ff8a8a 0%, #ef4444 45%, #7f1d1d 100%);
          border: 2px solid rgba(255,255,255,0.95);
          box-shadow:
            0 0 16px rgba(239,68,68,0.95),
            0 0 28px rgba(239,68,68,0.45);
          z-index: 3;
        }

        .drrm-incident-inner {
          position: absolute;
          inset: 3px;
          border-radius: 2px;
          background: rgba(255,255,255,0.22);
        }

        @keyframes drrmSensorCriticalPulse {
          0% {
            transform: translateX(-50%) scale(0.7);
            opacity: 0.55;
          }
          70% {
            transform: translateX(-50%) scale(2.35);
            opacity: 0;
          }
          100% {
            transform: translateX(-50%) scale(2.35);
            opacity: 0;
          }
        }

        @keyframes drrmIncidentPulse {
          0% {
            transform: scale(0.75);
            opacity: 0.7;
          }
          70% {
            transform: scale(2.4);
            opacity: 0;
          }
          100% {
            transform: scale(2.4);
            opacity: 0;
          }
        }
      `}</style>

      {(isMapLoading || incidentsLoading || sensorsLoading) && (
        <div className="absolute inset-0 z-[999] flex items-center justify-center bg-black/80 text-green-500 font-mono text-sm">
          Loading map data...
        </div>
      )}

      <div id="map-container" className="w-full h-full absolute inset-0"></div>
    </div>
  );
}
