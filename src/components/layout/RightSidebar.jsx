import { useEffect, useMemo, useState } from "react";

function getRecommendationLabel(responseType) {
  if (responseType === "FIRE") return "CONTACT BFP / FIRE STATION";
  if (responseType === "MEDICAL") return "CONTACT HOSPITAL / EMS";
  if (responseType === "RESCUE") return "COORDINATE QC DRRMO RESCUE UNIT";
  return "SELECT RESPONSE TYPE";
}

function getEstimatedTime(distanceKm) {
  if (!distanceKm && distanceKm !== 0) return null;

  const avgCitySpeedKmH = 25;
  const etaMinutes = Math.max(
    1,
    Math.round((distanceKm / avgCitySpeedKmH) * 60)
  );
  return etaMinutes;
}

function formatDateTime(value) {
  if (!value) return "N/A";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return String(value);
  }
}

function formatCoords(lat, lng) {
  const hasLat = lat !== undefined && lat !== null && lat !== "";
  const hasLng = lng !== undefined && lng !== null && lng !== "";
  if (!hasLat || !hasLng) return "N/A";
  return `${lat}, ${lng}`;
}

function Detail({ label, value }) {
  return (
    <div className="mb-3 border-b border-gray-800 pb-2">
      <div className="text-[10px] tracking-widest text-gray-500">{label}</div>
      <div className="text-sm text-white mt-1 break-all">{value ?? "-"}</div>
    </div>
  );
}

function PageSection({ title, children }) {
  return (
    <div className="pb-4">
      <div className="text-[10px] tracking-[0.2em] text-cyan-400 font-bold mb-4">
        {title}
      </div>
      {children}
    </div>
  );
}

export default function RightSidebar({
  selectedIncident,
  selectedMapItem,
  responseType,
  setResponseType,
  selectedResponder,
  onResolveIncident,
  isResolvingIncident = false,
  canResolve = false,
}) {
  const [currentPage, setCurrentPage] = useState(0);

  const eta = selectedResponder
    ? getEstimatedTime(selectedResponder.distanceKm)
    : null;

  useEffect(() => {
    setCurrentPage(0);
  }, [selectedMapItem, selectedIncident]);

  const renderEmpty = () => (
    <div className="flex flex-col text-center text-gray-600 text-xs mt-10">
      <div className="text-4xl opacity-30 mb-4">🛡</div>
      CLICK ANY MAP MARKER
      <br />
      FOR INTEL DATA
    </div>
  );

  const incidentPages = useMemo(() => {
    if (!selectedMapItem || selectedMapItem.kind !== "incident") return [];

    return [
      {
        title: "INCIDENT OVERVIEW",
        content: (
          <PageSection title="INCIDENT OVERVIEW">
            <Detail
              label="INCIDENT ID"
              value={selectedIncident?.id || selectedMapItem.id}
            />
            <Detail label="TYPE" value={selectedMapItem.type} />
            <Detail label="BARANGAY" value={selectedMapItem.brgy} />
            <Detail label="SEVERITY" value={selectedMapItem.severity} />
            <Detail label="STATUS" value={selectedMapItem.status} />
            <Detail label="ADDRESS" value={selectedMapItem.address || "N/A"} />
            <Detail
              label="COORDINATES"
              value={formatCoords(selectedMapItem.lat, selectedMapItem.lng)}
            />
            <Detail
              label="DESCRIPTION"
              value={selectedMapItem.description || "N/A"}
            />
          </PageSection>
        ),
      },
      {
        title: "RESPONSE INTEL",
        content: (
          <PageSection title="RESPONSE INTEL">
            <div className="space-y-3 mb-5">
              <button
                onClick={() => setResponseType("FIRE")}
                className={`w-full py-2 text-xs font-bold border transition-all ${
                  responseType === "FIRE"
                    ? "bg-red-700 border-red-500 text-white shadow-[0_0_10px_rgba(239,68,68,0.35)]"
                    : "bg-red-900 hover:bg-red-700 border-red-700 text-white"
                }`}
              >
                NEAREST FIRE RESPONSE
              </button>

              <button
                onClick={() => setResponseType("MEDICAL")}
                className={`w-full py-2 text-xs font-bold border transition-all ${
                  responseType === "MEDICAL"
                    ? "bg-blue-700 border-blue-500 text-white shadow-[0_0_10px_rgba(59,130,246,0.35)]"
                    : "bg-blue-900 hover:bg-blue-700 border-blue-700 text-white"
                }`}
              >
                NEAREST MEDICAL RESPONSE
              </button>

              <button
                onClick={() => setResponseType("RESCUE")}
                className={`w-full py-2 text-xs font-bold border transition-all ${
                  responseType === "RESCUE"
                    ? "bg-yellow-700 border-yellow-500 text-black shadow-[0_0_10px_rgba(234,179,8,0.35)]"
                    : "bg-yellow-900 hover:bg-yellow-700 border-yellow-700 text-white"
                }`}
              >
                NEAREST RESCUE RESPONSE
              </button>
            </div>

            <div className="border border-cyan-900/50 bg-cyan-900/10 p-3 rounded">
              <div className="text-cyan-400 font-bold text-[10px] tracking-widest mb-2">
                RESPONSE DETAILS
              </div>

              {!responseType && (
                <div className="text-gray-400">
                  Select a response type to generate responder details and
                  route.
                </div>
              )}

              {responseType === "RESCUE" && (
                <div className="space-y-2">
                  <div className="text-orange-400 font-bold text-[10px]">
                    RESCUE LAYER NOT YET ADDED
                  </div>
                  <div className="text-gray-300">
                    Rescue center selection can be added next.
                  </div>
                  <div className="text-yellow-400 font-bold">
                    {getRecommendationLabel(responseType)}
                  </div>
                </div>
              )}

              {responseType &&
                responseType !== "RESCUE" &&
                selectedResponder && (
                  <div className="space-y-2">
                    <div className="text-green-400 font-bold text-[10px]">
                      NEAREST MATCH FOUND
                    </div>

                    <Detail label="RESPONDER" value={selectedResponder.name} />
                    <Detail label="TYPE" value={selectedResponder.type} />
                    <Detail label="ADDRESS" value={selectedResponder.address} />
                    <Detail
                      label="DISTANCE"
                      value={`${selectedResponder.distanceKm.toFixed(2)} km`}
                    />
                    <Detail label="EST. TRAVEL TIME" value={`${eta} min`} />
                    <Detail label="STATUS" value={selectedResponder.status} />

                    <div className="pt-2 border-t border-cyan-900/30">
                      <div className="text-gray-500">RECOMMENDED ACTION</div>
                      <div className="text-red-400 font-bold">
                        {getRecommendationLabel(responseType)}
                      </div>
                    </div>
                  </div>
                )}

              {responseType &&
                responseType !== "RESCUE" &&
                !selectedResponder && (
                  <div className="space-y-2">
                    <div className="text-orange-400 font-bold text-[10px]">
                      NO MATCH FOUND
                    </div>
                    <div className="text-gray-300">
                      No responder is currently available for this response
                      type.
                    </div>
                  </div>
                )}
            </div>
          </PageSection>
        ),
      },
      {
        title: "ACTION PANEL",
        content: (
          <PageSection title="ACTION PANEL">
            <button className="w-full bg-red-900 border border-red-700 py-2 text-xs font-bold hover:bg-red-800 transition-all mb-3">
              COORDINATE RESPONSE
            </button>

            {!canResolve && (
              <div className="text-[10px] text-yellow-500 border border-yellow-900 bg-yellow-900/10 px-3 py-2 mb-3">
                Your role can view incidents but cannot resolve them.
              </div>
            )}

            <button
              onClick={() =>
                canResolve && onResolveIncident?.(selectedIncident?.dbId)
              }
              disabled={!canResolve || isResolvingIncident}
              className="w-full bg-green-900 border border-green-700 py-2 text-xs font-bold hover:bg-green-800 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isResolvingIncident ? "RESOLVING..." : "MARK AS RESOLVED"}
            </button>
          </PageSection>
        ),
      },
    ];
  }, [
    selectedMapItem,
    selectedIncident,
    responseType,
    selectedResponder,
    eta,
    canResolve,
    isResolvingIncident,
    onResolveIncident,
    setResponseType,
  ]);

  const pages = useMemo(() => {
    if (!selectedMapItem) return [];

    if (selectedMapItem.kind === "sensor") {
      return [
        {
          title: "SENSOR OVERVIEW",
          content: (
            <PageSection title="SENSOR OVERVIEW">
              <Detail label="SENSOR CODE" value={selectedMapItem.sensor_code} />
              <Detail label="BARANGAY" value={selectedMapItem.barangay} />
              <Detail
                label="STATUS"
                value={
                  selectedMapItem.is_online
                    ? String(
                        selectedMapItem.alert_level || "normal"
                      ).toUpperCase()
                    : "OFFLINE"
                }
              />
              <Detail
                label="UPDATED AT"
                value={formatDateTime(selectedMapItem.updated_at)}
              />
            </PageSection>
          ),
        },
        {
          title: "SENSOR METRICS",
          content: (
            <PageSection title="SENSOR METRICS">
              <Detail
                label="DISTANCE"
                value={`${selectedMapItem.distance_cm ?? "N/A"} cm`}
              />
              <Detail
                label="RISE"
                value={`${selectedMapItem.rise_cm ?? "N/A"} cm`}
              />
              <Detail
                label="LEVEL PERCENT"
                value={`${selectedMapItem.level_percent ?? "N/A"}%`}
              />
              <Detail
                label="COORDINATES"
                value={formatCoords(
                  selectedMapItem.latitude ?? selectedMapItem.lat,
                  selectedMapItem.longitude ?? selectedMapItem.lng
                )}
              />
            </PageSection>
          ),
        },
      ];
    }

    if (selectedMapItem.kind === "evac") {
      return [
        {
          title: "EVAC OVERVIEW",
          content: (
            <PageSection title="EVAC OVERVIEW">
              <Detail label="EVAC SITE ID" value={selectedMapItem.site_id} />
              <Detail label="LOCATION" value={selectedMapItem.location} />
              <Detail label="BARANGAY" value={selectedMapItem.barangay} />
              <Detail
                label="ACTIVE STATUS"
                value={selectedMapItem.is_active ? "ACTIVE" : "INACTIVE"}
              />
              <Detail
                label="CAPACITY"
                value={
                  selectedMapItem.capacity !== undefined
                    ? String(selectedMapItem.capacity)
                    : "N/A"
                }
              />
            </PageSection>
          ),
        },
        {
          title: "MAP DATA",
          content: (
            <PageSection title="MAP DATA">
              <Detail
                label="COORDINATES"
                value={formatCoords(
                  selectedMapItem.latitude ?? selectedMapItem.lat,
                  selectedMapItem.longitude ?? selectedMapItem.lng
                )}
              />
            </PageSection>
          ),
        },
      ];
    }

    if (selectedMapItem.kind === "fire") {
      return [
        {
          title: "FIRE STATION PROFILE",
          content: (
            <PageSection title="FIRE STATION PROFILE">
              <Detail label="FIRE STATION ID" value={selectedMapItem.id} />
              <Detail label="NAME" value={selectedMapItem.name} />
              <Detail label="ADDRESS" value={selectedMapItem.address} />
              <Detail label="STATUS" value={selectedMapItem.status} />
            </PageSection>
          ),
        },
        {
          title: "MAP DATA",
          content: (
            <PageSection title="MAP DATA">
              <Detail
                label="COORDINATES"
                value={formatCoords(selectedMapItem.lat, selectedMapItem.lng)}
              />
            </PageSection>
          ),
        },
      ];
    }

    if (selectedMapItem.kind === "hospital") {
      return [
        {
          title: "HOSPITAL PROFILE",
          content: (
            <PageSection title="HOSPITAL PROFILE">
              <Detail label="HOSPITAL ID" value={selectedMapItem.id} />
              <Detail label="NAME" value={selectedMapItem.name} />
              <Detail label="CATEGORY" value={selectedMapItem.category} />
              <Detail label="ADDRESS" value={selectedMapItem.address} />
              <Detail label="STATUS" value={selectedMapItem.status} />
            </PageSection>
          ),
        },
        {
          title: "MAP DATA",
          content: (
            <PageSection title="MAP DATA">
              <Detail
                label="COORDINATES"
                value={formatCoords(selectedMapItem.lat, selectedMapItem.lng)}
              />
            </PageSection>
          ),
        },
      ];
    }

    if (selectedMapItem.kind === "incident") {
      return incidentPages;
    }

    return [];
  }, [selectedMapItem, incidentPages]);

  const safePageIndex =
    pages.length === 0 ? 0 : Math.min(currentPage, pages.length - 1);

  const currentPageData = pages[safePageIndex];

  const panelTitle = selectedMapItem
    ? `${String(selectedMapItem.kind || "MAP").toUpperCase()} INTEL PANEL`
    : "MAP INTEL PANEL";

  return (
    <div className="w-80 max-w-[40vw] h-[calc(100vh-20rem)] bg-black/90 border-l border-gray-800 flex flex-col overflow-hidden">
      <div className="p-3 border-b border-gray-800 bg-gray-900/30 text-[10px] font-bold tracking-widest text-gray-400 flex justify-between items-center shrink-0">
        <span>{panelTitle}</span>
        <div className="w-2 h-2 bg-red-500 rounded-full"></div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        {!selectedMapItem ? renderEmpty() : currentPageData?.content}
      </div>

      {selectedMapItem && pages.length > 1 && (
        <div className="border-t border-gray-800 bg-gray-950/80 px-3 py-3 flex items-center justify-between shrink-0">
          <button
            onClick={() => setCurrentPage((prev) => Math.max(0, prev - 1))}
            disabled={safePageIndex === 0}
            className="px-3 py-1 text-[10px] font-bold border border-gray-700 text-gray-300 hover:bg-gray-800 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            PREV
          </button>

          <div className="text-center">
            <div className="text-[10px] text-cyan-400 font-bold tracking-widest">
              {currentPageData?.title}
            </div>
            <div className="text-[10px] text-gray-500 mt-1">
              PAGE {safePageIndex + 1} OF {pages.length}
            </div>
          </div>

          <button
            onClick={() =>
              setCurrentPage((prev) => Math.min(pages.length - 1, prev + 1))
            }
            disabled={safePageIndex === pages.length - 1}
            className="px-3 py-1 text-[10px] font-bold border border-gray-700 text-gray-300 hover:bg-gray-800 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            NEXT
          </button>
        </div>
      )}
    </div>
  );
}
