import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../services/supabase";

const ALLOWED_BRGYS = ["Bagong Silangan", "Batasan Hills", "Damayan"];

let googleMapsLoaderPromise = null;

function formatTime(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString([], {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function getStatusTone(status) {
  const normalized = String(status || "").toUpperCase();

  if (normalized === "VERIFIED") {
    return "text-green-400 border-green-800 bg-green-950/20";
  }

  if (normalized === "FALSE_ALARM") {
    return "text-red-400 border-red-800 bg-red-950/20";
  }

  if (normalized === "RESOLVED") {
    return "text-cyan-400 border-cyan-800 bg-cyan-950/20";
  }

  return "text-yellow-400 border-yellow-800 bg-yellow-950/20";
}

function loadGoogleMapsGeocoder(apiKey) {
  if (window.google?.maps?.Geocoder) {
    return Promise.resolve(window.google.maps);
  }

  if (googleMapsLoaderPromise) {
    return googleMapsLoaderPromise;
  }

  googleMapsLoaderPromise = new Promise((resolve, reject) => {
    const existingScript = document.querySelector(
      'script[data-google-maps-geocoder="true"]'
    );

    const handleReady = () => {
      if (window.google?.maps?.Geocoder) {
        resolve(window.google.maps);
      } else {
        reject(new Error("Google Maps loaded but Geocoder is unavailable."));
      }
    };

    const handleError = () => {
      reject(new Error("Failed to load Google Maps JavaScript API."));
    };

    if (existingScript) {
      existingScript.addEventListener("load", handleReady, { once: true });
      existingScript.addEventListener("error", handleError, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey
    )}&v=weekly`;
    script.async = true;
    script.defer = true;
    script.dataset.googleMapsGeocoder = "true";
    script.addEventListener("load", handleReady, { once: true });
    script.addEventListener("error", handleError, { once: true });

    document.head.appendChild(script);
  });

  return googleMapsLoaderPromise;
}

function geocodeAddressWithGoogle({ apiKey, fullAddress }) {
  return new Promise(async (resolve, reject) => {
    try {
      await loadGoogleMapsGeocoder(apiKey);

      const geocoder = new window.google.maps.Geocoder();

      geocoder.geocode(
        {
          address: fullAddress,
          componentRestrictions: { country: "PH" },
          region: "PH",
        },
        (results, status) => {
          if (status !== "OK" || !results?.length) {
            reject(
              new Error(
                status === "ZERO_RESULTS"
                  ? "Address not found. Try a more specific Quezon City address."
                  : `Geocoding failed: ${status}`
              )
            );
            return;
          }

          const best = results[0];
          const location = best.geometry?.location;

          if (!location) {
            reject(new Error("No coordinates returned for this address."));
            return;
          }

          resolve({
            formattedAddress: best.formatted_address || fullAddress,
            latitude: location.lat(),
            longitude: location.lng(),
          });
        }
      );
    } catch (error) {
      reject(error);
    }
  });
}

export default function BrgyView({
  onSubmitIncident,
  currentProfile,
  incidents = [],
}) {
  const googleMapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";

  const roleName = String(currentProfile?.role_name || "").toUpperCase();
  const isSuperAdmin = roleName === "SUPER ADMIN";

  const derivedAssignedBarangay =
    currentProfile?.assigned_barangay ||
    currentProfile?.assigned_brgy ||
    currentProfile?.barangay ||
    currentProfile?.brgy ||
    "";

  const normalizedAssignedBarangay = ALLOWED_BRGYS.includes(
    derivedAssignedBarangay
  )
    ? derivedAssignedBarangay
    : "";

  const barangayLocked = !isSuperAdmin && !!normalizedAssignedBarangay;

  const [activeBrgy, setActiveBrgy] = useState(
    normalizedAssignedBarangay || ALLOWED_BRGYS[0]
  );
  const [barangayCenters, setBarangayCenters] = useState([]);
  const [centersLoading, setCentersLoading] = useState(true);
  const [centerActionLoading, setCenterActionLoading] = useState(false);

  const [actionLogs, setActionLogs] = useState([]);
  const [incidentType, setIncidentType] = useState("FIRE");
  const [incidentSeverity, setIncidentSeverity] = useState("HIGH");
  const [incidentDescription, setIncidentDescription] = useState("");
  const [incidentAddress, setIncidentAddress] = useState("");
  const [incidentSubmitting, setIncidentSubmitting] = useState(false);

  const [geocodeLoading, setGeocodeLoading] = useState(false);
  const [geocodeStatus, setGeocodeStatus] = useState("Waiting for address.");
  const [resolvedAddress, setResolvedAddress] = useState("");
  const [resolvedLat, setResolvedLat] = useState("");
  const [resolvedLng, setResolvedLng] = useState("");
  const [lastResolvedQuery, setLastResolvedQuery] = useState("");

  const fullIncidentQuery = useMemo(() => {
    const trimmed = incidentAddress.trim();
    if (!trimmed) return "";
    return `${trimmed}, ${activeBrgy}, Quezon City, Metro Manila, Philippines`;
  }, [incidentAddress, activeBrgy]);

  useEffect(() => {
    if (normalizedAssignedBarangay) {
      setActiveBrgy(normalizedAssignedBarangay);
    }
  }, [normalizedAssignedBarangay]);

  useEffect(() => {
    let mounted = true;

    const loadCenters = async () => {
      const { data, error } = await supabase
        .from("evac_centers")
        .select("id, name, brgy, capacity, is_active")
        .in("brgy", ALLOWED_BRGYS)
        .order("id", { ascending: true });

      if (error) {
        console.error("Failed to load barangay centers:", error);
        if (mounted) setCentersLoading(false);
        return;
      }

      if (mounted) {
        setBarangayCenters(data || []);
        setCentersLoading(false);
      }
    };

    loadCenters();
    const timer = setInterval(loadCenters, 5000);

    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, []);

  const currentBarangayCenters = useMemo(() => {
    return barangayCenters.filter((center) => center.brgy === activeBrgy);
  }, [barangayCenters, activeBrgy]);

  const shelterStatus = useMemo(() => {
    if (currentBarangayCenters.some((center) => center.is_active === true)) {
      return "ACTIVATED";
    }
    return "STANDBY";
  }, [currentBarangayCenters]);

  const recentBarangayIncidents = useMemo(() => {
    return (incidents || [])
      .filter((item) => String(item.brgy || "").trim() === activeBrgy)
      .slice(0, 8);
  }, [incidents, activeBrgy]);

  const logAction = (msg, typeStr, colorClass) => {
    const time = new Date().toLocaleTimeString([], { hour12: false });
    setActionLogs((prev) => [
      { time, type: typeStr, msg, color: colorClass },
      ...prev,
    ]);
  };

  const clearResolvedLocation = () => {
    setResolvedAddress("");
    setResolvedLat("");
    setResolvedLng("");
    setLastResolvedQuery("");
  };

  const reloadCentersForBarangays = async () => {
    const { data, error } = await supabase
      .from("evac_centers")
      .select("id, name, brgy, capacity, is_active")
      .in("brgy", ALLOWED_BRGYS)
      .order("id", { ascending: true });

    if (error) {
      throw error;
    }

    setBarangayCenters(data || []);
  };

  const handleActivateShelters = async () => {
    try {
      setCenterActionLoading(true);

      const { error } = await supabase
        .from("evac_centers")
        .update({ is_active: true })
        .eq("brgy", activeBrgy);

      if (error) throw error;

      await reloadCentersForBarangays();

      logAction(
        `Evacuation shelters ACTIVATED for Brgy. ${activeBrgy}. Evac and Relief modules can now see this center.`,
        "SHELTER_OPS",
        "text-green-400"
      );
    } catch (error) {
      console.error("Failed to activate shelters:", error);
      logAction(
        `[SHELTER ERROR] Failed to activate shelter for Brgy. ${activeBrgy}.`,
        "SYSTEM_ERROR",
        "text-red-500"
      );
    } finally {
      setCenterActionLoading(false);
    }
  };

  const handleDeactivateShelters = async () => {
    try {
      setCenterActionLoading(true);

      const { error } = await supabase
        .from("evac_centers")
        .update({ is_active: false })
        .eq("brgy", activeBrgy);

      if (error) throw error;

      await reloadCentersForBarangays();

      logAction(
        `Evacuation shelters DEACTIVATED for Brgy. ${activeBrgy}. Evac and Relief modules will hide this center.`,
        "SHELTER_OPS",
        "text-orange-400"
      );
    } catch (error) {
      console.error("Failed to deactivate shelters:", error);
      logAction(
        `[SHELTER ERROR] Failed to deactivate shelter for Brgy. ${activeBrgy}.`,
        "SYSTEM_ERROR",
        "text-red-500"
      );
    } finally {
      setCenterActionLoading(false);
    }
  };

  const handleLocateAddress = async () => {
    if (!incidentAddress.trim()) {
      setGeocodeStatus("Type the incident address first.");
      clearResolvedLocation();
      return null;
    }

    if (!googleMapsApiKey) {
      setGeocodeStatus("Missing VITE_GOOGLE_MAPS_API_KEY in your .env file.");
      clearResolvedLocation();
      return null;
    }

    try {
      setGeocodeLoading(true);
      setGeocodeStatus("Resolving address...");

      const result = await geocodeAddressWithGoogle({
        apiKey: googleMapsApiKey,
        fullAddress: fullIncidentQuery,
      });

      setResolvedAddress(result.formattedAddress);
      setResolvedLat(result.latitude);
      setResolvedLng(result.longitude);
      setLastResolvedQuery(fullIncidentQuery);
      setGeocodeStatus("Address resolved successfully.");

      logAction(
        `[ADDRESS GEOLOCATED] ${activeBrgy} -> ${
          result.formattedAddress
        } (${result.latitude.toFixed(6)}, ${result.longitude.toFixed(6)})`,
        "GEOLOCATION",
        "text-cyan-400"
      );

      return result;
    } catch (error) {
      console.error("Geocoding failed:", error);
      clearResolvedLocation();
      setGeocodeStatus(error.message || "Failed to geocode address.");
      return null;
    } finally {
      setGeocodeLoading(false);
    }
  };

  const handleSubmitIncident = async (e) => {
    e.preventDefault();

    if (!incidentDescription.trim() || !incidentAddress.trim()) return;

    if (!onSubmitIncident) {
      logAction(
        `[SYSTEM ERROR] Incident submission route is not connected.`,
        "SYSTEM_ERROR",
        "text-red-500"
      );
      return;
    }

    try {
      setIncidentSubmitting(true);

      let locationResult = null;

      if (
        lastResolvedQuery === fullIncidentQuery &&
        resolvedLat !== "" &&
        resolvedLng !== ""
      ) {
        locationResult = {
          formattedAddress: resolvedAddress || incidentAddress.trim(),
          latitude: Number(resolvedLat),
          longitude: Number(resolvedLng),
        };
      } else {
        locationResult = await handleLocateAddress();
      }

      if (!locationResult) {
        setIncidentSubmitting(false);
        return;
      }

      const created = await onSubmitIncident({
        type: incidentType,
        severity: incidentSeverity,
        description: incidentDescription,
        latitude: Number(locationResult.latitude),
        longitude: Number(locationResult.longitude),
        barangay: activeBrgy,
        address: locationResult.formattedAddress || incidentAddress.trim(),
      });

      logAction(
        `[INCIDENT INTAKE] ${created.id} submitted from Brgy. ${activeBrgy}. Routed to Logs for verification.`,
        "INCIDENT_INTAKE",
        "text-yellow-400"
      );

      setIncidentType("FIRE");
      setIncidentSeverity("HIGH");
      setIncidentDescription("");
      setIncidentAddress("");
      setGeocodeStatus("Waiting for address.");
      clearResolvedLocation();
    } catch (error) {
      console.error("Incident submit failed:", error);
      logAction(
        `[INCIDENT ERROR] Failed to submit incident from Brgy. ${activeBrgy}. ${
          error.message || ""
        }`,
        "SYSTEM_ERROR",
        "text-red-500"
      );
    } finally {
      setIncidentSubmitting(false);
    }
  };

  return (
    <div className="w-full h-full p-6 flex flex-col overflow-hidden">
      <h2 className="text-xl font-bold text-gray-400 mb-4 border-b border-gray-800 pb-2 flex-shrink-0">
        BARANGAY DRRM COORDINATION TOOL
      </h2>

      <div className="mb-4 grid grid-cols-1 lg:grid-cols-4 gap-3 flex-shrink-0">
        <div className="bg-black/80 border border-gray-700 p-3">
          <div className="text-[10px] text-gray-500 tracking-widest mb-1">
            ROLE
          </div>
          <div className="text-sm font-bold text-cyan-300">
            {currentProfile?.role_name || "UNASSIGNED"}
          </div>
        </div>

        <div className="bg-black/80 border border-gray-700 p-3">
          <div className="text-[10px] text-gray-500 tracking-widest mb-1">
            OPERATING BARANGAY
          </div>
          <div className="text-sm font-bold text-white">{activeBrgy}</div>
        </div>

        <div className="bg-black/80 border border-gray-700 p-3">
          <div className="text-[10px] text-gray-500 tracking-widest mb-1">
            ACCESS MODE
          </div>
          <div className="text-sm font-bold text-yellow-300">
            {barangayLocked ? "LOCKED TO ASSIGNED BARANGAY" : "SELECTABLE"}
          </div>
        </div>

        <div className="bg-black/80 border border-gray-700 p-3">
          <div className="text-[10px] text-gray-500 tracking-widest mb-1">
            SHELTER STATUS
          </div>
          <div
            className={`text-sm font-bold ${
              shelterStatus === "ACTIVATED" ? "text-green-400" : "text-gray-300"
            }`}
          >
            {centersLoading ? "LOADING..." : shelterStatus}
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col md:flex-row gap-6 overflow-hidden">
        <div className="w-full md:w-1/2 flex flex-col gap-4 overflow-y-auto pr-2">
          <div className="bg-black/80 border border-gray-700 p-4">
            <div className="text-xs text-gray-500 font-bold mb-3 tracking-widest">
              1. INCIDENT INTAKE (FOR VERIFICATION)
            </div>

            <form onSubmit={handleSubmitIncident} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <select
                  className="bg-gray-900 border border-gray-700 text-white text-xs p-2 outline-none"
                  value={incidentType}
                  onChange={(e) => setIncidentType(e.target.value)}
                >
                  <option value="FIRE">FIRE</option>
                  <option value="FLOOD">FLOOD</option>
                  <option value="MEDICAL">MEDICAL</option>
                  <option value="TRAFFIC">TRAFFIC</option>
                </select>

                <select
                  className="bg-gray-900 border border-gray-700 text-white text-xs p-2 outline-none"
                  value={incidentSeverity}
                  onChange={(e) => setIncidentSeverity(e.target.value)}
                >
                  <option value="CRITICAL">CRITICAL</option>
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                </select>
              </div>

              <textarea
                value={incidentDescription}
                onChange={(e) => setIncidentDescription(e.target.value)}
                rows={3}
                placeholder="Describe the incident..."
                className="w-full bg-gray-900 border border-gray-700 p-2 text-xs text-white outline-none focus:border-yellow-500 resize-none"
              />

              <textarea
                value={incidentAddress}
                onChange={(e) => {
                  setIncidentAddress(e.target.value);
                  setGeocodeStatus("Waiting for address.");
                  clearResolvedLocation();
                }}
                rows={3}
                placeholder="Type the exact incident address. Example: Cong. Calalay Elementary School F. Bautista Street"
                className="w-full bg-gray-900 border border-gray-700 p-2 text-xs text-white outline-none focus:border-cyan-500 resize-none"
              />

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleLocateAddress}
                  disabled={geocodeLoading}
                  className="bg-cyan-900/30 hover:bg-cyan-900/60 border border-cyan-800 text-cyan-400 text-[10px] font-bold px-4 py-2 transition-colors disabled:opacity-50"
                >
                  {geocodeLoading ? "LOCATING..." : "LOCATE ADDRESS"}
                </button>

                <div className="flex-1 text-[10px] text-gray-400 border border-gray-800 bg-gray-950/40 px-3 py-2">
                  {geocodeStatus}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2">
                <div className="bg-gray-950/40 border border-gray-800 px-3 py-2 text-[10px] text-gray-400">
                  <span className="text-gray-500">Resolved Address:</span>{" "}
                  <span className="text-white">
                    {resolvedAddress || "NOT RESOLVED YET"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-gray-950/40 border border-gray-800 px-3 py-2 text-[10px] text-gray-400">
                    <span className="text-gray-500">Latitude:</span>{" "}
                    <span className="text-cyan-300">
                      {resolvedLat !== ""
                        ? Number(resolvedLat).toFixed(6)
                        : "-"}
                    </span>
                  </div>

                  <div className="bg-gray-950/40 border border-gray-800 px-3 py-2 text-[10px] text-gray-400">
                    <span className="text-gray-500">Longitude:</span>{" "}
                    <span className="text-cyan-300">
                      {resolvedLng !== ""
                        ? Number(resolvedLng).toFixed(6)
                        : "-"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="text-[10px] text-yellow-500">
                  NEW INCIDENTS GO TO LOGS FIRST
                </div>
                <button
                  type="submit"
                  disabled={incidentSubmitting}
                  className="bg-yellow-900/30 hover:bg-yellow-900/60 border border-yellow-700 text-yellow-400 text-[10px] font-bold px-4 py-2 transition-colors disabled:opacity-50"
                >
                  {incidentSubmitting ? "SUBMITTING..." : "SUBMIT INCIDENT"}
                </button>
              </div>
            </form>
          </div>

          <div className="bg-black/80 border border-gray-700 p-4">
            <div className="text-xs text-gray-500 font-bold mb-3 tracking-widest">
              2. BARANGAY EVACUATION CONTROL
            </div>

            <div className="flex gap-2 mb-4">
              <select
                className="flex-1 bg-gray-900 border border-gray-600 text-white text-sm p-2 outline-none disabled:opacity-60"
                value={activeBrgy}
                disabled={barangayLocked}
                onChange={(e) => {
                  setActiveBrgy(e.target.value);
                  setGeocodeStatus("Waiting for address.");
                  clearResolvedLocation();
                }}
              >
                {ALLOWED_BRGYS.map((b) => (
                  <option key={b} value={b}>
                    Brgy. {b}
                  </option>
                ))}
              </select>

              <button
                onClick={handleActivateShelters}
                disabled={centerActionLoading || shelterStatus === "ACTIVATED"}
                className="px-4 py-2 text-xs font-bold bg-green-900/30 hover:bg-green-900/60 border border-green-700 text-green-400 disabled:opacity-50"
              >
                ACTIVATE
              </button>

              <button
                onClick={handleDeactivateShelters}
                disabled={centerActionLoading || shelterStatus !== "ACTIVATED"}
                className="px-4 py-2 text-xs font-bold bg-orange-900/30 hover:bg-orange-900/60 border border-orange-700 text-orange-400 disabled:opacity-50"
              >
                DEACTIVATE
              </button>
            </div>

            <div className="space-y-2">
              {currentBarangayCenters.length === 0 ? (
                <div className="text-[11px] text-gray-500 border border-gray-800 bg-gray-950/30 px-3 py-3">
                  No evacuation center linked to this barangay yet.
                </div>
              ) : (
                currentBarangayCenters.map((center) => (
                  <div
                    key={center.id}
                    className="border border-gray-800 bg-gray-950/30 px-3 py-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-white">
                          {center.name}
                        </div>
                        <div className="text-[11px] text-gray-500 mt-1">
                          {center.id} • Capacity: {center.capacity}
                        </div>
                      </div>

                      <div
                        className={`text-[10px] font-bold px-2 py-1 border ${
                          center.is_active
                            ? "border-green-700 bg-green-900/20 text-green-300"
                            : "border-gray-700 bg-gray-900/20 text-gray-400"
                        }`}
                      >
                        {center.is_active ? "ACTIVE" : "INACTIVE"}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="text-[10px] text-gray-500 mt-3">
              Only active centers are visible in the Evac and Relief modules.
            </div>
          </div>
        </div>

        <div className="w-full md:w-1/2 flex flex-col gap-4 overflow-hidden">
          <div className="flex-1 min-h-0 flex flex-col border border-gray-800 bg-black/50">
            <div className="bg-gray-900/50 p-2 border-b border-gray-800 text-xs font-bold text-gray-500 tracking-widest text-center">
              RECENT SUBMITTED REPORTS
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {recentBarangayIncidents.length === 0 ? (
                <div className="text-center text-gray-600 text-xs mt-10">
                  NO INCIDENT REPORTS FOR THIS BARANGAY YET
                </div>
              ) : (
                recentBarangayIncidents.map((item) => (
                  <div
                    key={item.dbId || item.id}
                    className="flex flex-col bg-gray-900/30 border border-gray-800/50 p-3 rounded"
                  >
                    <div className="flex justify-between items-start gap-3">
                      <div>
                        <div className="text-cyan-400 font-bold text-xs">
                          {item.id}
                        </div>
                        <div className="text-white text-sm mt-1">
                          {item.type}
                        </div>
                      </div>

                      <div
                        className={`text-[10px] font-bold px-2 py-1 border ${getStatusTone(
                          item.status
                        )}`}
                      >
                        {String(item.status || "").toUpperCase()}
                      </div>
                    </div>

                    <div className="text-[11px] text-gray-400 mt-2">
                      Severity:{" "}
                      <span className="text-yellow-300">{item.severity}</span>
                    </div>

                    <div className="text-[11px] text-gray-400 mt-1 whitespace-pre-line">
                      {item.description}
                    </div>

                    <div className="text-[10px] text-gray-500 mt-2">
                      {formatTime(item.reported_at)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="flex-1 min-h-0 flex flex-col border border-gray-800 bg-black/50">
            <div className="bg-gray-900/50 p-2 border-b border-gray-800 text-xs font-bold text-gray-500 tracking-widest text-center">
              GROUND OPERATIONS LOG
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {actionLogs.length === 0 ? (
                <div className="text-center text-gray-600 text-xs mt-10">
                  NO GROUND ACTIONS RECORDED
                </div>
              ) : (
                actionLogs.map((log, i) => (
                  <div
                    key={i}
                    className="flex flex-col bg-gray-900/30 border border-gray-800/50 p-2 rounded hover:bg-gray-800/50 transition-colors"
                  >
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-cyan-500 font-bold font-mono text-[10px]">
                        [{log.time}]
                      </span>
                      <span className="text-[9px] bg-gray-800 px-1 text-gray-400 border border-gray-700">
                        {log.type}
                      </span>
                    </div>
                    <span className={`text-xs font-mono ${log.color}`}>
                      {log.msg}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
