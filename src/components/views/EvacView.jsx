import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../services/supabase";

const TABS = [
  { key: "OVERVIEW", label: "Overview" },
  { key: "ISSUE", label: "Issue Card" },
  { key: "INVENTORY", label: "Inventory" },
  { key: "SCANS", label: "Recent Scans" },
];

export default function EvacView({
  canCreate = false,
  canUpdate = false,
  canDelete = false,
}) {
  const [familyCards, setFamilyCards] = useState([]);
  const [recentScans, setRecentScans] = useState([]);
  const [computedCenters, setComputedCenters] = useState([]);

  const [selectedCenterId, setSelectedCenterId] = useState("");
  const [scannerConnected, setScannerConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState("Scanner not connected.");
  const [lastScan, setLastScan] = useState(null);
  const [lastScannedUid, setLastScannedUid] = useState("");

  const [issueCardUid, setIssueCardUid] = useState("");
  const [issueFamilySize, setIssueFamilySize] = useState("");
  const [issueFamilyLabel, setIssueFamilyLabel] = useState("");
  const [issuingCard, setIssuingCard] = useState(false);

  const [activeTab, setActiveTab] = useState("OVERVIEW");
  const [detailModal, setDetailModal] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [showSearchResults, setShowSearchResults] = useState(false);

  const portRef = useRef(null);
  const readerRef = useRef(null);
  const readLoopActiveRef = useRef(false);
  const selectedCenterIdRef = useRef("");
  const searchBoxRef = useRef(null);

  useEffect(() => {
    selectedCenterIdRef.current = selectedCenterId;
  }, [selectedCenterId]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!searchBoxRef.current) return;
      if (!searchBoxRef.current.contains(event.target)) {
        setShowSearchResults(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const computeCenterStats = useCallback((centerRows, familyRows) => {
    const result = (centerRows || []).map((center) => {
      const insideFamilies = (familyRows || []).filter(
        (family) =>
          family.current_center_id === center.id &&
          family.status === "inside_center"
      );

      const currentFamilies = insideFamilies.length;
      const currentPax = insideFamilies.reduce(
        (sum, family) => sum + Number(family.family_size || 0),
        0
      );

      return {
        ...center,
        current_families: currentFamilies,
        current_pax: currentPax,
        remaining_capacity: Math.max(
          Number(center.capacity || 0) - currentPax,
          0
        ),
      };
    });

    setComputedCenters(result);
  }, []);

  const loadEvacData = useCallback(async () => {
    try {
      const [
        { data: centerData, error: centerError },
        { data: familyData, error: familyError },
        { data: scanData, error: scanError },
      ] = await Promise.all([
        supabase
          .from("evac_centers")
          .select("id, name, brgy, capacity, is_active")
          .order("id", { ascending: true }),

        supabase
          .from("evac_family_cards")
          .select(
            "id, card_uid, card_code, assigned_brgy, assigned_center_id, card_color, min_members, max_members, family_name, head_name, family_size, status, current_center_id, is_issued"
          )
          .order("assigned_center_id", { ascending: true }),

        supabase
          .from("evac_scans")
          .select("id, card_uid, center_id, action, family_size, scanned_at")
          .order("scanned_at", { ascending: false })
          .limit(50),
      ]);

      if (centerError) throw centerError;
      if (familyError) throw familyError;
      if (scanError) throw scanError;

      const activeCenters = (centerData || []).filter(
        (center) => center.is_active !== false
      );

      setFamilyCards(familyData || []);
      setRecentScans(scanData || []);
      computeCenterStats(activeCenters, familyData || []);

      if (activeCenters.length === 0) {
        setSelectedCenterId("");
      } else if (
        !selectedCenterIdRef.current ||
        !activeCenters.some(
          (center) => center.id === selectedCenterIdRef.current
        )
      ) {
        setSelectedCenterId(activeCenters[0].id);
      }
    } catch (error) {
      console.error("Failed to load evac data:", error);
      setStatusMessage(error.message || "Failed to load evacuation data.");
    } finally {
      setLoading(false);
    }
  }, [computeCenterStats]);

  useEffect(() => {
    loadEvacData();
    const timer = setInterval(loadEvacData, 3000);
    return () => clearInterval(timer);
  }, [loadEvacData]);

  const processCardScan = useCallback(
    async (cardUid) => {
      if (!canUpdate) {
        setStatusMessage(
          `Your role can view EVAC data but cannot process RFID scans. [UID: ${cardUid}]`
        );
        return;
      }

      const centerId = selectedCenterIdRef.current;

      if (!centerId) {
        setStatusMessage(
          `Select an evacuation center first. [UID: ${cardUid}]`
        );
        return;
      }

      try {
        setStatusMessage(`Processing RFID ${cardUid}...`);

        const { data, error } = await supabase.rpc("process_evac_rfid_scan", {
          p_card_uid: cardUid,
          p_center_id: centerId,
        });

        if (error) throw error;

        setLastScan(data || null);

        if (data?.ok) {
          setStatusMessage(
            `${data.action === "check_in" ? "CHECK-IN" : "CHECK-OUT"}: ${
              data.family_name
            } (${data.family_size}) [UID: ${cardUid}]`
          );
          setActiveTab("OVERVIEW");
        } else {
          setStatusMessage(
            `${data?.message || "RFID scan failed."} [UID: ${cardUid}]`
          );
        }

        await loadEvacData();
      } catch (error) {
        console.error("RFID scan processing failed:", error);
        setStatusMessage(
          `${error.message || "Failed to process RFID scan."} [UID: ${cardUid}]`
        );
      }
    },
    [canUpdate, loadEvacData]
  );

  const handleIssueCard = async (e) => {
    e.preventDefault();

    if (!canCreate) {
      setStatusMessage("Your role cannot issue evacuation cards.");
      return;
    }

    const cardUid = issueCardUid.trim().toUpperCase();
    const familySize = Number(issueFamilySize);
    const centerId = selectedCenterIdRef.current;

    if (!cardUid) {
      setStatusMessage("Card UID is required for issuance.");
      return;
    }

    if (!centerId) {
      setStatusMessage("Select an active evacuation center first.");
      return;
    }

    if (!Number.isInteger(familySize) || familySize <= 0) {
      setStatusMessage("Family size must be a whole number greater than 0.");
      return;
    }

    try {
      setIssuingCard(true);
      setStatusMessage(`Issuing card ${cardUid}...`);

      const { data, error } = await supabase.rpc("issue_evac_card", {
        p_card_uid: cardUid,
        p_family_size: familySize,
        p_center_id: centerId,
        p_family_label: issueFamilyLabel.trim() || null,
      });

      if (error) throw error;

      if (data?.ok) {
        setStatusMessage(
          `ISSUED: ${data.card_code} for ${data.family_size} members [UID: ${cardUid}]`
        );
        setIssueFamilySize("");
        setIssueFamilyLabel("");
        await loadEvacData();
        setActiveTab("INVENTORY");
      } else {
        setStatusMessage(
          `${data?.message || "Card issuance failed."} [UID: ${cardUid}]`
        );
      }
    } catch (error) {
      console.error("Card issuance failed:", error);
      setStatusMessage(
        `${error.message || "Failed to issue card."} [UID: ${cardUid}]`
      );
    } finally {
      setIssuingCard(false);
    }
  };

  const handleUseLastScannedUid = () => {
    if (!canCreate) {
      setStatusMessage("Your role cannot issue evacuation cards.");
      return;
    }

    if (!lastScannedUid) {
      setStatusMessage("No scanned UID yet.");
      return;
    }
    setIssueCardUid(lastScannedUid);
    setStatusMessage(`Loaded UID ${lastScannedUid} into issue form.`);
  };

  const handleSerialLine = useCallback(
    async (line) => {
      if (!line) return;

      const match = line.match(/^RFID:([A-Fa-f0-9]+)$/);
      if (!match) return;

      const cardUid = match[1].toUpperCase();

      console.log("SCANNED RFID UID:", cardUid);
      setLastScannedUid(cardUid);

      if (canCreate) {
        setIssueCardUid(cardUid);
      }

      setStatusMessage(`Scanned UID: ${cardUid}`);

      await processCardScan(cardUid);
    },
    [canCreate, processCardScan]
  );

  const startReading = useCallback(
    async (port) => {
      const decoder = new TextDecoder();
      let buffer = "";

      readLoopActiveRef.current = true;

      while (port.readable && readLoopActiveRef.current) {
        const reader = port.readable.getReader();
        readerRef.current = reader;

        try {
          while (readLoopActiveRef.current) {
            const { value, done } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });

            const lines = buffer.split(/\r?\n/);
            buffer = lines.pop() || "";

            for (const rawLine of lines) {
              const line = rawLine.trim();
              if (line) {
                await handleSerialLine(line);
              }
            }
          }
        } catch (error) {
          if (readLoopActiveRef.current) {
            console.error("Serial read error:", error);
            setStatusMessage(error.message || "Serial read error.");
          }
        } finally {
          try {
            reader.releaseLock();
          } catch {}
          readerRef.current = null;
        }
      }
    },
    [handleSerialLine]
  );

  const connectScanner = async () => {
    if (!canUpdate) {
      setStatusMessage(
        "Your role can view EVAC data but cannot connect or use the scanner."
      );
      return;
    }

    try {
      if (!("serial" in navigator)) {
        setStatusMessage(
          "Web Serial is not supported in this browser. Use Chrome or Edge on localhost."
        );
        return;
      }

      let port = null;
      const rememberedPorts = await navigator.serial.getPorts();

      if (rememberedPorts.length > 0) {
        port = rememberedPorts[0];
      } else {
        try {
          port = await navigator.serial.requestPort();
        } catch (error) {
          if (error.name === "NotFoundError") {
            setStatusMessage(
              "No scanner port selected. Choose your Arduino/RFID COM port in the browser popup."
            );
            return;
          }
          throw error;
        }
      }

      await port.open({ baudRate: 115200 });

      portRef.current = port;
      setScannerConnected(true);
      setStatusMessage("Scanner connected. Waiting for RFID scans...");
      startReading(port);
    } catch (error) {
      console.error("Failed to connect scanner:", error);

      if (error.name === "NetworkError") {
        setStatusMessage(
          "Scanner port is busy or unavailable. Close Arduino Serial Monitor or other apps using the same COM port, then try again."
        );
        return;
      }

      if (error.name === "InvalidStateError") {
        setStatusMessage("Scanner port is already open.");
        return;
      }

      setStatusMessage(error.message || "Failed to connect scanner.");
    }
  };

  const disconnectScanner = async () => {
    readLoopActiveRef.current = false;

    try {
      if (readerRef.current) {
        await readerRef.current.cancel();
      }
    } catch {}

    try {
      if (portRef.current?.readable || portRef.current?.writable) {
        await portRef.current.close();
      }
    } catch {}

    readerRef.current = null;
    portRef.current = null;
    setScannerConnected(false);
    setStatusMessage("Scanner disconnected.");
  };

  useEffect(() => {
    return () => {
      disconnectScanner();
    };
  }, []);

  const centerCards = familyCards.filter(
    (card) => card.assigned_center_id === selectedCenterId
  );

  const insideFamilies = familyCards.filter(
    (card) =>
      card.current_center_id === selectedCenterId &&
      card.status === "inside_center"
  );

  const issuedWaitingCards = familyCards.filter(
    (card) =>
      card.assigned_center_id === selectedCenterId &&
      card.status === "issued" &&
      card.is_issued
  );

  const selectedCenter =
    computedCenters.find((center) => center.id === selectedCenterId) || null;

  const openDetail = (type, payload) => {
    setDetailModal({ type, payload });
  };

  const closeDetail = () => setDetailModal(null);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    const results = [];

    computedCenters.forEach((center) => {
      const haystack = [center.id, center.name, center.brgy]
        .join(" ")
        .toLowerCase();

      if (haystack.includes(q)) {
        results.push({
          id: `center-${center.id}`,
          type: "CENTER",
          title: `${center.id} — ${center.name}`,
          subtitle: `${center.brgy} | Families: ${center.current_families} | PAX: ${center.current_pax}`,
          onClick: () => {
            setSelectedCenterId(center.id);
            setActiveTab("OVERVIEW");
            openDetail("center", center);
            setShowSearchResults(false);
          },
        });
      }
    });

    familyCards.forEach((card) => {
      const haystack = [
        card.card_uid,
        card.card_code,
        card.assigned_brgy,
        card.assigned_center_id,
        card.card_color,
        card.family_name,
        card.family_size,
        card.status,
        card.current_center_id,
      ]
        .join(" ")
        .toLowerCase();

      if (haystack.includes(q)) {
        const detailType = card.status === "inside_center" ? "family" : "card";

        results.push({
          id: `card-${card.id}`,
          type: detailType === "family" ? "ACTIVE FAMILY" : "CARD",
          title: `${card.card_code || "NO CODE"} — ${card.card_uid}`,
          subtitle: `${card.assigned_center_id || "-"} | ${
            card.card_color || "-"
          } | ${card.status || "-"}${
            card.family_name ? ` | ${card.family_name}` : ""
          }`,
          onClick: () => {
            setSelectedCenterId(
              card.assigned_center_id ||
                card.current_center_id ||
                selectedCenterIdRef.current
            );
            setActiveTab(detailType === "family" ? "OVERVIEW" : "INVENTORY");
            openDetail(detailType, card);
            setShowSearchResults(false);
          },
        });
      }
    });

    recentScans.forEach((scan) => {
      const haystack = [
        scan.card_uid,
        scan.center_id,
        scan.action,
        scan.family_size,
        new Date(scan.scanned_at).toLocaleString(),
      ]
        .join(" ")
        .toLowerCase();

      if (haystack.includes(q)) {
        results.push({
          id: `scan-${scan.id}`,
          type: "SCAN",
          title: `${scan.card_uid} — ${scan.action?.toUpperCase()}`,
          subtitle: `${scan.center_id} | Size: ${scan.family_size} | ${new Date(
            scan.scanned_at
          ).toLocaleString()}`,
          onClick: () => {
            setSelectedCenterId(scan.center_id);
            setActiveTab("SCANS");
            openDetail("scan", scan);
            setShowSearchResults(false);
          },
        });
      }
    });

    return results.slice(0, 20);
  }, [searchQuery, computedCenters, familyCards, recentScans]);

  const renderOverviewTab = () => (
    <div className="h-full min-h-0 overflow-y-auto overflow-x-hidden pr-1 pb-6">
      <div className="space-y-6 min-w-0">
        <div className="grid gap-4 lg:grid-cols-4">
          <div className="border border-gray-800 bg-black/70 p-4 rounded-2xl min-w-0">
            <div className="text-[10px] tracking-widest text-gray-500 mb-2">
              SCANNER STATUS
            </div>
            <div
              className={`text-sm font-bold ${
                scannerConnected ? "text-green-400" : "text-gray-300"
              }`}
            >
              {scannerConnected ? "CONNECTED" : "DISCONNECTED"}
            </div>
            <div className="text-xs text-gray-400 mt-2 break-words">
              {statusMessage}
            </div>
          </div>

          <div className="border border-gray-800 bg-black/70 p-4 rounded-2xl min-w-0">
            <div className="text-[10px] tracking-widest text-gray-500 mb-2">
              CURRENT CENTER
            </div>
            <div className="text-sm font-bold text-white break-words">
              {selectedCenterId || "NONE"}
            </div>
            <div className="text-xs text-gray-400 mt-2">
              Click a center card below to view details.
            </div>
          </div>

          <div className="border border-gray-800 bg-black/70 p-4 rounded-2xl min-w-0">
            <div className="text-[10px] tracking-widest text-gray-500 mb-2">
              LAST SCAN RESULT
            </div>
            <div className="text-sm font-bold text-white break-words">
              {lastScan?.family_name || "NO SCAN YET"}
            </div>
            <div className="text-xs text-gray-400 mt-2 break-words">
              {lastScan?.message || "Waiting for RFID card..."}
            </div>
          </div>

          <div className="border border-gray-800 bg-black/70 p-4 rounded-2xl min-w-0">
            <div className="text-[10px] tracking-widest text-gray-500 mb-2">
              LAST SCANNED UID
            </div>
            <div className="text-sm font-bold text-cyan-300 break-all">
              {lastScannedUid || "NO UID YET"}
            </div>
            <div className="text-xs text-gray-400 mt-2">
              This auto-fills the issue form.
            </div>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-bold tracking-widest text-gray-400 mb-3">
            EVACUATION CENTERS
          </h2>
          <div className="grid gap-4 lg:grid-cols-3">
            {loading ? (
              <div className="text-sm text-gray-400">
                Loading evacuation data...
              </div>
            ) : computedCenters.length === 0 ? (
              <div className="text-sm text-gray-500 border border-gray-800 bg-black/70 p-4 rounded-2xl">
                No active evacuation centers. Activate a barangay shelter first
                in the BRGY module.
              </div>
            ) : (
              computedCenters.map((center) => (
                <button
                  key={center.id}
                  onClick={() => {
                    setSelectedCenterId(center.id);
                    openDetail("center", center);
                  }}
                  className={`border p-4 rounded-2xl text-left transition min-w-0 ${
                    selectedCenterId === center.id
                      ? "border-cyan-700 bg-cyan-950/10"
                      : "border-gray-800 bg-black/70 hover:border-gray-600"
                  }`}
                >
                  <div className="text-[10px] tracking-widest text-gray-500 break-words">
                    {center.id}
                  </div>
                  <div className="text-lg font-bold text-white mt-1 break-words">
                    {center.name}
                  </div>
                  <div className="text-sm text-gray-400 break-words">
                    {center.brgy}
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                    <div className="border border-gray-800 bg-gray-950 p-3 rounded-xl min-w-0">
                      <div className="text-[10px] text-gray-500">FAMILIES</div>
                      <div className="text-xl font-bold text-cyan-300">
                        {center.current_families}
                      </div>
                    </div>
                    <div className="border border-gray-800 bg-gray-950 p-3 rounded-xl min-w-0">
                      <div className="text-[10px] text-gray-500">PAX</div>
                      <div className="text-xl font-bold text-green-300">
                        {center.current_pax}
                      </div>
                    </div>
                    <div className="border border-gray-800 bg-gray-950 p-3 rounded-xl min-w-0">
                      <div className="text-[10px] text-gray-500">REMAINING</div>
                      <div className="text-xl font-bold text-yellow-300">
                        {center.remaining_capacity}
                      </div>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2 min-w-0">
          <div className="min-w-0">
            <h2 className="text-sm font-bold tracking-widest text-gray-400 mb-3">
              ACTIVE FAMILIES INSIDE CENTER
            </h2>
            <div className="min-h-[320px] max-h-[420px] flex flex-col border border-gray-800 bg-black/70 rounded-2xl overflow-hidden">
              <div className="flex-1 min-h-0 overflow-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-950 text-gray-400 sticky top-0 z-10">
                    <tr>
                      <th className="text-left px-4 py-3">Card Code</th>
                      <th className="text-left px-4 py-3">Label</th>
                      <th className="text-left px-4 py-3">Size</th>
                      <th className="text-left px-4 py-3">Color</th>
                    </tr>
                  </thead>
                  <tbody>
                    {insideFamilies.map((family) => (
                      <tr
                        key={family.id}
                        onClick={() => openDetail("family", family)}
                        className="border-t border-gray-800 cursor-pointer hover:bg-gray-900/60"
                      >
                        <td className="px-4 py-3 text-white">
                          {family.card_code}
                        </td>
                        <td className="px-4 py-3 text-gray-300">
                          {family.family_name || "-"}
                        </td>
                        <td className="px-4 py-3 text-gray-300">
                          {family.family_size || "-"}
                        </td>
                        <td className="px-4 py-3 text-gray-300 uppercase">
                          {family.card_color}
                        </td>
                      </tr>
                    ))}

                    {insideFamilies.length === 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-4 py-6 text-center text-gray-500"
                        >
                          No active families inside this center.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="min-w-0">
            <h2 className="text-sm font-bold tracking-widest text-gray-400 mb-3">
              ISSUED CARDS WAITING FOR CHECK-IN
            </h2>
            <div className="min-h-[320px] max-h-[420px] flex flex-col border border-gray-800 bg-black/70 rounded-2xl overflow-hidden">
              <div className="flex-1 min-h-0 overflow-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-950 text-gray-400 sticky top-0 z-10">
                    <tr>
                      <th className="text-left px-4 py-3">Card Code</th>
                      <th className="text-left px-4 py-3">Label</th>
                      <th className="text-left px-4 py-3">Size</th>
                      <th className="text-left px-4 py-3">UID</th>
                    </tr>
                  </thead>
                  <tbody>
                    {issuedWaitingCards.map((card) => (
                      <tr
                        key={card.id}
                        onClick={() => openDetail("card", card)}
                        className="border-t border-gray-800 cursor-pointer hover:bg-gray-900/60"
                      >
                        <td className="px-4 py-3 text-white">
                          {card.card_code}
                        </td>
                        <td className="px-4 py-3 text-gray-300">
                          {card.family_name || "-"}
                        </td>
                        <td className="px-4 py-3 text-gray-300">
                          {card.family_size || "-"}
                        </td>
                        <td className="px-4 py-3 text-cyan-300 font-mono">
                          {card.card_uid}
                        </td>
                      </tr>
                    ))}

                    {issuedWaitingCards.length === 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-4 py-6 text-center text-gray-500"
                        >
                          No issued cards waiting for check-in.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderIssueTab = () => (
    <div className="h-full min-h-0 overflow-hidden">
      <div className="h-full border border-gray-800 bg-black/70 p-4 rounded-2xl overflow-auto">
        {!canCreate && (
          <div className="mb-4 text-[11px] text-yellow-500 border border-yellow-900 bg-yellow-900/10 px-3 py-2 rounded-xl">
            Your role can view EVAC data but cannot issue evacuation cards.
          </div>
        )}

        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <div className="text-sm font-bold text-white">
              ISSUE CARD TO FAMILY
            </div>
            <div className="text-xs text-gray-400 mt-1">
              Scan a blank card, enter family size, then issue it before
              check-in.
            </div>
          </div>
          <button
            type="button"
            onClick={handleUseLastScannedUid}
            disabled={!canCreate}
            className="border border-cyan-700 bg-cyan-900/20 hover:bg-cyan-900/40 px-3 py-2 text-xs font-bold text-cyan-200 rounded-xl disabled:opacity-50"
          >
            USE LAST SCANNED UID
          </button>
        </div>

        <form onSubmit={handleIssueCard} className="grid gap-4 lg:grid-cols-4">
          <div>
            <label className="block text-[10px] tracking-widest text-gray-500 mb-2">
              CARD UID
            </label>
            <input
              type="text"
              value={issueCardUid}
              onChange={(e) => setIssueCardUid(e.target.value.toUpperCase())}
              placeholder="Scan or enter UID"
              disabled={!canCreate}
              className="w-full bg-gray-950 border border-gray-800 px-3 py-3 text-sm text-white outline-none rounded-xl disabled:opacity-50"
            />
          </div>

          <div>
            <label className="block text-[10px] tracking-widest text-gray-500 mb-2">
              FAMILY SIZE
            </label>
            <input
              type="number"
              min="1"
              value={issueFamilySize}
              onChange={(e) => setIssueFamilySize(e.target.value)}
              placeholder="e.g. 5"
              disabled={!canCreate}
              className="w-full bg-gray-950 border border-gray-800 px-3 py-3 text-sm text-white outline-none rounded-xl disabled:opacity-50"
            />
          </div>

          <div>
            <label className="block text-[10px] tracking-widest text-gray-500 mb-2">
              OPTIONAL LABEL
            </label>
            <input
              type="text"
              value={issueFamilyLabel}
              onChange={(e) => setIssueFamilyLabel(e.target.value)}
              placeholder="Optional family label"
              disabled={!canCreate}
              className="w-full bg-gray-950 border border-gray-800 px-3 py-3 text-sm text-white outline-none rounded-xl disabled:opacity-50"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={!canCreate || issuingCard}
              className="w-full border border-green-700 bg-green-900/20 hover:bg-green-900/40 px-4 py-3 text-sm font-bold text-green-200 disabled:opacity-50 rounded-xl"
            >
              {issuingCard ? "ISSUING..." : "ISSUE CARD"}
            </button>
          </div>
        </form>

        <div className="mt-4 grid gap-3 lg:grid-cols-3">
          <div className="border border-blue-800 bg-blue-950/10 p-3 rounded-2xl">
            <div className="text-sm font-bold text-blue-300">BLUE</div>
            <div className="text-xs text-gray-400 mt-1">1 to 8 members</div>
          </div>
          <div className="border border-green-800 bg-green-950/10 p-3 rounded-2xl">
            <div className="text-sm font-bold text-green-300">GREEN</div>
            <div className="text-xs text-gray-400 mt-1">9 to 16 members</div>
          </div>
          <div className="border border-yellow-800 bg-yellow-950/10 p-3 rounded-2xl">
            <div className="text-sm font-bold text-yellow-300">YELLOW</div>
            <div className="text-xs text-gray-400 mt-1">17 and above</div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderInventoryTab = () => (
    <div className="h-full min-h-0">
      <div className="h-full flex flex-col border border-gray-800 bg-black/70 rounded-2xl overflow-hidden">
        <div className="px-4 py-4 border-b border-gray-800 shrink-0">
          <div className="text-sm font-bold text-white">
            CARD INVENTORY FOR SELECTED CENTER
          </div>
          <div className="text-xs text-gray-400 mt-1">
            Click a row to view full card details.
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-950 text-gray-400 sticky top-0 z-10">
              <tr>
                <th className="text-left px-4 py-3">Card Code</th>
                <th className="text-left px-4 py-3">UID</th>
                <th className="text-left px-4 py-3">Color</th>
                <th className="text-left px-4 py-3">Allowed Members</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-left px-4 py-3">Issued</th>
              </tr>
            </thead>
            <tbody>
              {centerCards.map((card) => (
                <tr
                  key={card.id}
                  onClick={() => openDetail("card", card)}
                  className="border-t border-gray-800 cursor-pointer hover:bg-gray-900/60"
                >
                  <td className="px-4 py-3 text-white">{card.card_code}</td>
                  <td className="px-4 py-3 text-cyan-300 font-mono">
                    {card.card_uid}
                  </td>
                  <td className="px-4 py-3 text-gray-300 uppercase">
                    {card.card_color}
                  </td>
                  <td className="px-4 py-3 text-gray-300">
                    {card.max_members >= 999
                      ? `${card.min_members}+`
                      : `${card.min_members}-${card.max_members}`}
                  </td>
                  <td className="px-4 py-3 text-gray-300 uppercase">
                    {card.status}
                  </td>
                  <td className="px-4 py-3 text-gray-300">
                    {card.is_issued ? "YES" : "NO"}
                  </td>
                </tr>
              ))}

              {centerCards.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-6 text-center text-gray-500"
                  >
                    No cards found for this center.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderScansTab = () => (
    <div className="h-full min-h-0">
      <div className="h-full flex flex-col border border-gray-800 bg-black/70 rounded-2xl overflow-hidden">
        <div className="px-4 py-4 border-b border-gray-800 shrink-0">
          <div className="text-sm font-bold text-white">RECENT SCANS</div>
          <div className="text-xs text-gray-400 mt-1">
            Click a scan row to view details.
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-950 text-gray-400 sticky top-0 z-10">
              <tr>
                <th className="text-left px-4 py-3">Time</th>
                <th className="text-left px-4 py-3">Card UID</th>
                <th className="text-left px-4 py-3">Center</th>
                <th className="text-left px-4 py-3">Action</th>
                <th className="text-left px-4 py-3">Family Size</th>
              </tr>
            </thead>
            <tbody>
              {recentScans.map((scan) => (
                <tr
                  key={scan.id}
                  onClick={() => openDetail("scan", scan)}
                  className="border-t border-gray-800 cursor-pointer hover:bg-gray-900/60"
                >
                  <td className="px-4 py-3 text-gray-300">
                    {new Date(scan.scanned_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-white font-mono">
                    {scan.card_uid}
                  </td>
                  <td className="px-4 py-3 text-gray-300">{scan.center_id}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-1 text-xs font-bold border rounded-lg ${
                        scan.action === "check_in"
                          ? "border-green-700 text-green-300 bg-green-900/20"
                          : "border-yellow-700 text-yellow-300 bg-yellow-900/20"
                      }`}
                    >
                      {scan.action.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-300">
                    {scan.family_size}
                  </td>
                </tr>
              ))}

              {recentScans.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-6 text-center text-gray-500"
                  >
                    No scans yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderDetailContent = () => {
    if (!detailModal) return null;

    const { type, payload } = detailModal;

    if (type === "center") {
      return (
        <>
          <h3 className="text-lg font-bold text-white mb-4">Center Details</h3>
          <DetailRow label="Center ID" value={payload.id} mono />
          <DetailRow label="Name" value={payload.name} />
          <DetailRow label="Barangay" value={payload.brgy} />
          <DetailRow label="Capacity" value={payload.capacity} />
          <DetailRow
            label="Current Families"
            value={payload.current_families}
          />
          <DetailRow label="Current PAX" value={payload.current_pax} />
          <DetailRow
            label="Remaining Capacity"
            value={payload.remaining_capacity}
          />
          <DetailRow label="Active" value={payload.is_active ? "YES" : "NO"} />
        </>
      );
    }

    if (type === "card") {
      return (
        <>
          <h3 className="text-lg font-bold text-white mb-4">Card Details</h3>
          <DetailRow label="Card Code" value={payload.card_code} />
          <DetailRow label="UID" value={payload.card_uid} mono />
          <DetailRow label="Assigned Barangay" value={payload.assigned_brgy} />
          <DetailRow
            label="Assigned Center"
            value={payload.assigned_center_id}
          />
          <DetailRow label="Color" value={payload.card_color?.toUpperCase()} />
          <DetailRow
            label="Allowed Members"
            value={
              payload.max_members >= 999
                ? `${payload.min_members}+`
                : `${payload.min_members}-${payload.max_members}`
            }
          />
          <DetailRow label="Family Label" value={payload.family_name || "-"} />
          <DetailRow label="Family Size" value={payload.family_size || "-"} />
          <DetailRow label="Status" value={payload.status?.toUpperCase()} />
          <DetailRow label="Issued" value={payload.is_issued ? "YES" : "NO"} />
          <DetailRow
            label="Current Center"
            value={payload.current_center_id || "-"}
          />
        </>
      );
    }

    if (type === "scan") {
      return (
        <>
          <h3 className="text-lg font-bold text-white mb-4">Scan Details</h3>
          <DetailRow
            label="Scanned At"
            value={new Date(payload.scanned_at).toLocaleString()}
          />
          <DetailRow label="Card UID" value={payload.card_uid} mono />
          <DetailRow label="Center ID" value={payload.center_id} />
          <DetailRow label="Action" value={payload.action?.toUpperCase()} />
          <DetailRow label="Family Size" value={payload.family_size} />
        </>
      );
    }

    if (type === "family") {
      return (
        <>
          <h3 className="text-lg font-bold text-white mb-4">Family Details</h3>
          <DetailRow label="Card Code" value={payload.card_code} />
          <DetailRow label="Card UID" value={payload.card_uid} mono />
          <DetailRow label="Label" value={payload.family_name || "-"} />
          <DetailRow label="Family Size" value={payload.family_size || "-"} />
          <DetailRow label="Color" value={payload.card_color?.toUpperCase()} />
          <DetailRow label="Assigned Barangay" value={payload.assigned_brgy} />
          <DetailRow
            label="Assigned Center"
            value={payload.assigned_center_id}
          />
          <DetailRow
            label="Current Center"
            value={payload.current_center_id || "-"}
          />
          <DetailRow label="Status" value={payload.status?.toUpperCase()} />
        </>
      );
    }

    return null;
  };

  return (
    <div className="h-full min-h-0 overflow-hidden bg-[#09090b] text-white p-6 relative flex flex-col">
      {!canUpdate && !canCreate && (
        <div className="mb-4 text-[11px] text-yellow-500 border border-yellow-900 bg-yellow-900/10 px-3 py-2 rounded-xl shrink-0">
          Your role can view EVAC data but cannot process RFID scans or issue
          cards.
        </div>
      )}

      <div className="mb-6 flex flex-col gap-4 shrink-0">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="text-cyan-400 text-xs font-mono tracking-[0.25em]">
              EVAC MODULE
            </div>
            <h1 className="text-2xl font-bold mt-2">RFID Family Check-In</h1>
            <p className="text-gray-400 text-sm mt-1">
              Scanner, card issuance, inventory, and scan history are now
              separated into tabs.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div>
              <label className="block text-[10px] tracking-widest text-gray-500 mb-2">
                SELECT CENTER
              </label>
              <select
                value={selectedCenterId}
                onChange={(e) => setSelectedCenterId(e.target.value)}
                className="bg-gray-950 border border-gray-800 px-3 py-3 text-sm text-white outline-none min-w-[260px] rounded-xl"
              >
                {computedCenters.length === 0 ? (
                  <option value="">NO ACTIVE EVAC CENTERS</option>
                ) : (
                  computedCenters.map((center) => (
                    <option key={center.id} value={center.id}>
                      {center.id} — {center.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            {!scannerConnected ? (
              <button
                onClick={connectScanner}
                disabled={!canUpdate}
                className="border border-cyan-700 bg-cyan-900/30 hover:bg-cyan-900/50 px-4 py-3 text-sm font-bold text-cyan-200 rounded-xl disabled:opacity-50"
              >
                CONNECT SCANNER
              </button>
            ) : (
              <button
                onClick={disconnectScanner}
                disabled={!canUpdate}
                className="border border-red-700 bg-red-900/20 hover:bg-red-900/40 px-4 py-3 text-sm font-bold text-red-200 rounded-xl disabled:opacity-50"
              >
                DISCONNECT
              </button>
            )}
          </div>
        </div>

        <div ref={searchBoxRef} className="relative w-full lg:w-[420px]">
          <label className="block text-[10px] tracking-widest text-gray-500 mb-2">
            SEARCH EVAC DATA
          </label>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowSearchResults(true);
            }}
            onFocus={() => setShowSearchResults(true)}
            placeholder="Search UID, card code, center, family label, status..."
            className="w-full bg-gray-950 border border-gray-800 px-4 py-3 text-sm text-white outline-none rounded-xl"
          />

          {showSearchResults && searchQuery.trim() !== "" && (
            <div className="absolute left-0 right-0 mt-2 border border-gray-800 bg-[#0b0b0f] rounded-2xl shadow-2xl z-[200] max-h-80 overflow-y-auto">
              {searchResults.length > 0 ? (
                searchResults.map((result) => (
                  <button
                    key={result.id}
                    onClick={result.onClick}
                    className="w-full text-left px-4 py-3 border-b border-gray-800 last:border-b-0 hover:bg-gray-900/70"
                  >
                    <div className="text-[10px] tracking-widest text-cyan-400 mb-1">
                      {result.type}
                    </div>
                    <div className="text-sm font-bold text-white">
                      {result.title}
                    </div>
                    <div className="text-xs text-gray-400 mt-1">
                      {result.subtitle}
                    </div>
                  </button>
                ))
              ) : (
                <div className="px-4 py-4 text-sm text-gray-500">
                  No matching evac records found.
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mb-6 flex flex-wrap gap-3 shrink-0">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 text-sm font-bold rounded-xl border transition ${
              activeTab === tab.key
                ? "border-cyan-700 bg-cyan-900/30 text-cyan-200"
                : "border-gray-800 bg-black/60 text-gray-300 hover:border-gray-600"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-hidden">
        {activeTab === "OVERVIEW" && renderOverviewTab()}
        {activeTab === "ISSUE" && renderIssueTab()}
        {activeTab === "INVENTORY" && renderInventoryTab()}
        {activeTab === "SCANS" && renderScansTab()}
      </div>

      {detailModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-2xl border border-gray-800 bg-[#0b0b0f] rounded-2xl shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-800 px-5 py-4">
              <div className="text-sm font-bold text-cyan-300 tracking-wider">
                DETAILS
              </div>
              <button
                onClick={closeDetail}
                className="border border-gray-700 px-3 py-1.5 text-xs font-bold text-gray-300 rounded-lg hover:bg-gray-900"
              >
                CLOSE
              </button>
            </div>

            <div className="p-5 space-y-3 max-h-[70vh] overflow-y-auto">
              {renderDetailContent()}
            </div>
          </div>
        </div>
      )}

      {!loading && selectedCenter && (
        <div className="mt-4 text-xs text-gray-500 shrink-0">
          Selected center:{" "}
          <span className="text-gray-300">{selectedCenter.name}</span>
        </div>
      )}
    </div>
  );
}

function DetailRow({ label, value, mono = false }) {
  return (
    <div className="grid grid-cols-[150px_1fr] gap-3 border-b border-gray-800/80 pb-3">
      <div className="text-xs tracking-widest text-gray-500 uppercase">
        {label}
      </div>
      <div
        className={`text-sm text-white break-all ${mono ? "font-mono" : ""}`}
      >
        {value ?? "-"}
      </div>
    </div>
  );
}
