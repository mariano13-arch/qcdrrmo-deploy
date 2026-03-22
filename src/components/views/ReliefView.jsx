import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../services/supabase";

const TABS = [
  "OVERVIEW",
  "CYCLES",
  "DISTRIBUTION",
  "INVENTORY",
  "TRANSACTIONS",
];

const INVENTORY_ACTIONS = [
  { value: "stock_in", label: "STOCK IN" },
  { value: "stock_out", label: "STOCK OUT" },
  { value: "adjust_plus", label: "ADJUST +" },
  { value: "adjust_minus", label: "ADJUST -" },
];

const CARD_COLORS = ["BLUE", "GREEN", "YELLOW"];

function formatDateTime(value) {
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

function formatTime(value) {
  if (!value) return "-";
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function normalizeCardInput(value) {
  return String(value || "")
    .replace(/\s+/g, "")
    .trim()
    .toUpperCase();
}

function getStockTone(status) {
  if (status === "OUT_OF_STOCK") {
    return "border-red-700 bg-red-900/20 text-red-300";
  }
  if (status === "LOW_STOCK") {
    return "border-yellow-700 bg-yellow-900/20 text-yellow-300";
  }
  return "border-green-700 bg-green-900/20 text-green-300";
}

function getClaimTone(ok, eligible) {
  if (ok && eligible) {
    return "border-green-700 bg-green-900/20 text-green-300";
  }
  return "border-red-700 bg-red-900/20 text-red-300";
}

function getAlertTone(color) {
  if (color === "red" || color === "error") {
    return "text-red-300 border-red-800 bg-red-950/40";
  }
  if (color === "orange") {
    return "text-orange-300 border-orange-800 bg-orange-950/40";
  }
  if (color === "yellow") {
    return "text-yellow-300 border-yellow-800 bg-yellow-950/40";
  }
  if (color === "green" || color === "success") {
    return "text-green-300 border-green-800 bg-green-950/40";
  }
  return "text-gray-300 border-gray-800 bg-gray-950/40";
}

export default function ReliefView() {
  const [activeTab, setActiveTab] = useState("OVERVIEW");

  const [operatorName, setOperatorName] = useState("System Operator");

  const [centers, setCenters] = useState([]);
  const [reliefItems, setReliefItems] = useState([]);
  const [centerSummary, setCenterSummary] = useState([]);
  const [cycles, setCycles] = useState([]);
  const [cyclePackages, setCyclePackages] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [claims, setClaims] = useState([]);

  const [selectedCenterId, setSelectedCenterId] = useState("");
  const [selectedCycleCode, setSelectedCycleCode] = useState("");

  const [distributionInput, setDistributionInput] = useState("");
  const [previewResult, setPreviewResult] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [releaseLoading, setReleaseLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState(null);

  const [inventorySearch, setInventorySearch] = useState("");
  const [transactionSearch, setTransactionSearch] = useState("");

  const [selectedInventoryRow, setSelectedInventoryRow] = useState(null);
  const [inventoryLogs, setInventoryLogs] = useState([]);

  const [inventoryActionType, setInventoryActionType] = useState("stock_in");
  const [inventoryActionQty, setInventoryActionQty] = useState("");
  const [inventoryActionReason, setInventoryActionReason] = useState("");
  const [inventoryActionLoading, setInventoryActionLoading] = useState(false);
  const [inventoryActionMessage, setInventoryActionMessage] = useState(null);

  const [selectedClaim, setSelectedClaim] = useState(null);
  const [selectedClaimItems, setSelectedClaimItems] = useState([]);

  const [bootLoading, setBootLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [scannerConnected, setScannerConnected] = useState(false);
  const [scannerStatusMessage, setScannerStatusMessage] = useState(
    "Scanner not connected."
  );

  const [cycleForm, setCycleForm] = useState({
    code: "",
    label: "",
    date: new Date().toISOString().slice(0, 10),
  });
  const [cycleActionLoading, setCycleActionLoading] = useState(false);
  const [cycleActionMessage, setCycleActionMessage] = useState(null);

  const [packageSaving, setPackageSaving] = useState(false);
  const [packageMessage, setPackageMessage] = useState(null);

  const distributionInputRef = useRef(null);
  const autoPreviewTimerRef = useRef(null);

  const portRef = useRef(null);
  const readerRef = useRef(null);
  const readLoopActiveRef = useRef(false);

  const focusDistributionInput = useCallback(() => {
    setTimeout(() => {
      distributionInputRef.current?.focus();
      distributionInputRef.current?.select?.();
    }, 80);
  }, []);

  const selectedCenter = useMemo(
    () => centers.find((center) => center.id === selectedCenterId) || null,
    [centers, selectedCenterId]
  );

  const activeCycle = useMemo(
    () =>
      cycles.find((cycle) => cycle.cycle_code === selectedCycleCode) || null,
    [cycles, selectedCycleCode]
  );

  const selectedCenterSummary = useMemo(
    () =>
      centerSummary.find((summary) => summary.center_id === selectedCenterId) ||
      null,
    [centerSummary, selectedCenterId]
  );

  const todayKey = new Date().toISOString().slice(0, 10);

  const familiesServedToday = useMemo(() => {
    return claims.filter(
      (claim) =>
        claim.claim_status === "released" &&
        claim.released_at &&
        String(claim.released_at).slice(0, 10) === todayKey
    ).length;
  }, [claims, todayKey]);

  const claimsThisCycle = useMemo(() => {
    return claims.filter(
      (claim) =>
        claim.claim_status === "released" &&
        claim.cycle_code === selectedCycleCode
    ).length;
  }, [claims, selectedCycleCode]);

  const remainingFoodPacks = useMemo(() => {
    const food = inventory.find((item) => item.item_code === "FOOD_PACK");
    return food?.quantity_on_hand ?? 0;
  }, [inventory]);

  const lowStockItems = useMemo(() => {
    return inventory.filter((item) => item.stock_status !== "NORMAL");
  }, [inventory]);

  const filteredInventory = useMemo(() => {
    const q = inventorySearch.trim().toLowerCase();
    if (!q) return inventory;

    return inventory.filter((item) => {
      return (
        String(item.item_name || "")
          .toLowerCase()
          .includes(q) ||
        String(item.item_code || "")
          .toLowerCase()
          .includes(q) ||
        String(item.category || "")
          .toLowerCase()
          .includes(q) ||
        String(item.stock_status || "")
          .toLowerCase()
          .includes(q)
      );
    });
  }, [inventory, inventorySearch]);

  const filteredClaims = useMemo(() => {
    const q = transactionSearch.trim().toLowerCase();
    if (!q) return claims;

    return claims.filter((claim) => {
      return (
        String(claim.claim_code || "")
          .toLowerCase()
          .includes(q) ||
        String(claim.card_uid || "")
          .toLowerCase()
          .includes(q) ||
        String(claim.card_code || "")
          .toLowerCase()
          .includes(q) ||
        String(claim.family_name || "")
          .toLowerCase()
          .includes(q) ||
        String(claim.center_name || "")
          .toLowerCase()
          .includes(q) ||
        String(claim.brgy || "")
          .toLowerCase()
          .includes(q) ||
        String(claim.cycle_code || "")
          .toLowerCase()
          .includes(q) ||
        String(claim.claim_status || "")
          .toLowerCase()
          .includes(q)
      );
    });
  }, [claims, transactionSearch]);

  const recentClaims = useMemo(() => {
    return [...claims].slice(0, 8);
  }, [claims]);

  const packageMatrix = useMemo(() => {
    return reliefItems.map((item) => {
      const blueRow = cyclePackages.find(
        (row) =>
          Number(row.item_id) === Number(item.id) && row.card_color === "BLUE"
      );
      const greenRow = cyclePackages.find(
        (row) =>
          Number(row.item_id) === Number(item.id) && row.card_color === "GREEN"
      );
      const yellowRow = cyclePackages.find(
        (row) =>
          Number(row.item_id) === Number(item.id) && row.card_color === "YELLOW"
      );

      return {
        item_id: item.id,
        item_code: item.item_code,
        item_name: item.item_name,
        unit: item.unit,
        BLUE: Number(blueRow?.quantity ?? 0),
        GREEN: Number(greenRow?.quantity ?? 0),
        YELLOW: Number(yellowRow?.quantity ?? 0),
      };
    });
  }, [reliefItems, cyclePackages]);

  const loadOperator = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const email = data?.session?.user?.email;
    if (email) {
      setOperatorName(email);
    }
  }, []);

  const loadCenters = useCallback(async () => {
    const { data, error } = await supabase
      .from("evac_centers")
      .select("id, name, brgy, capacity, is_active")
      .order("id", { ascending: true });

    if (error) {
      console.error("Failed to load relief centers:", error);
      return [];
    }

    const activeCenters = (data || []).filter(
      (center) => center.is_active !== false
    );

    setCenters(activeCenters);

    setSelectedCenterId((prev) => {
      if (prev && activeCenters.some((center) => center.id === prev)) {
        return prev;
      }
      return activeCenters[0]?.id || "";
    });

    return activeCenters;
  }, []);

  const loadReliefItems = useCallback(async () => {
    const { data, error } = await supabase
      .from("relief_items")
      .select("id, item_code, item_name, unit, category")
      .eq("is_active", true)
      .order("id", { ascending: true });

    if (error) {
      console.error("Failed to load relief items:", error);
      return;
    }

    setReliefItems(data || []);
  }, []);

  const loadCenterSummary = useCallback(async () => {
    const { data, error } = await supabase
      .from("relief_center_summary")
      .select("*")
      .order("center_id", { ascending: true });

    if (error) {
      console.error("Failed to load relief summary:", error);
      return;
    }

    setCenterSummary(data || []);
  }, []);

  const loadCycles = useCallback(async (centerId) => {
    if (!centerId) {
      setCycles([]);
      setSelectedCycleCode("");
      return [];
    }

    const { data, error } = await supabase
      .from("relief_cycles")
      .select(
        "id, center_id, cycle_code, cycle_label, cycle_date, is_active, started_at, ended_at"
      )
      .eq("center_id", centerId)
      .order("cycle_date", { ascending: false })
      .order("cycle_code", { ascending: true });

    if (error) {
      console.error("Failed to load relief cycles:", error);
      setCycles([]);
      setSelectedCycleCode("");
      return [];
    }

    const nextCycles = data || [];
    setCycles(nextCycles);

    const active = nextCycles.find((cycle) => cycle.is_active);
    const fallback = nextCycles[0] || null;

    setSelectedCycleCode((prev) => {
      if (prev && nextCycles.some((cycle) => cycle.cycle_code === prev)) {
        return prev;
      }
      return active?.cycle_code || fallback?.cycle_code || "";
    });

    return nextCycles;
  }, []);

  const loadCyclePackages = useCallback(async (cycleId) => {
    if (!cycleId) {
      setCyclePackages([]);
      return [];
    }

    const { data, error } = await supabase
      .from("relief_cycle_packages_view")
      .select("*")
      .eq("cycle_id", cycleId)
      .order("item_name", { ascending: true })
      .order("card_color", { ascending: true });

    if (error) {
      console.error("Failed to load cycle packages:", error);
      setCyclePackages([]);
      return [];
    }

    setCyclePackages(data || []);
    return data || [];
  }, []);

  const loadInventory = useCallback(async (centerId) => {
    if (!centerId) {
      setInventory([]);
      setSelectedInventoryRow(null);
      return [];
    }

    const { data, error } = await supabase
      .from("relief_inventory_view")
      .select("*")
      .eq("center_id", centerId)
      .order("item_name", { ascending: true });

    if (error) {
      console.error("Failed to load relief inventory:", error);
      setInventory([]);
      return [];
    }

    const nextInventory = data || [];
    setInventory(nextInventory);

    setSelectedInventoryRow((prev) => {
      if (prev) {
        const stillExists = nextInventory.find((row) => row.id === prev.id);
        if (stillExists) return stillExists;
      }
      return nextInventory[0] || null;
    });

    return nextInventory;
  }, []);

  const loadClaims = useCallback(async (centerId) => {
    if (!centerId) {
      setClaims([]);
      setSelectedClaim(null);
      setSelectedClaimItems([]);
      return [];
    }

    const { data, error } = await supabase
      .from("relief_claims_view")
      .select("*")
      .eq("center_id", centerId)
      .order("released_at", { ascending: false });

    if (error) {
      console.error("Failed to load relief claims:", error);
      setClaims([]);
      return [];
    }

    const nextClaims = data || [];
    setClaims(nextClaims);

    setSelectedClaim((prev) => {
      if (prev) {
        const stillExists = nextClaims.find((claim) => claim.id === prev.id);
        if (stillExists) return stillExists;
      }
      return nextClaims[0] || null;
    });

    return nextClaims;
  }, []);

  const loadClaimItems = useCallback(async (claimId) => {
    if (!claimId) {
      setSelectedClaimItems([]);
      return;
    }

    const { data, error } = await supabase
      .from("relief_claim_items")
      .select("id, claim_id, item_id, quantity, unit, created_at")
      .eq("claim_id", claimId)
      .order("id", { ascending: true });

    if (error) {
      console.error("Failed to load claim items:", error);
      setSelectedClaimItems([]);
      return;
    }

    setSelectedClaimItems(data || []);
  }, []);

  const loadInventoryLogs = useCallback(async (centerId, itemId) => {
    if (!centerId || !itemId) {
      setInventoryLogs([]);
      return;
    }

    const { data, error } = await supabase
      .from("relief_inventory_logs")
      .select(
        "id, center_id, item_id, action_type, quantity, balance_after, reference_type, reference_id, reason, encoded_by, created_at"
      )
      .eq("center_id", centerId)
      .eq("item_id", itemId)
      .order("created_at", { ascending: false })
      .limit(12);

    if (error) {
      console.error("Failed to load inventory logs:", error);
      setInventoryLogs([]);
      return;
    }

    setInventoryLogs(data || []);
  }, []);

  const refreshCenterScopedData = useCallback(
    async (centerId, { silent = false } = {}) => {
      if (!silent) setRefreshing(true);

      try {
        const latestCenters = await loadCenters();
        const effectiveCenterId = latestCenters.some(
          (center) => center.id === centerId
        )
          ? centerId
          : latestCenters[0]?.id || "";

        if (!effectiveCenterId) {
          setCycles([]);
          setCyclePackages([]);
          setInventory([]);
          setClaims([]);
          setSelectedCycleCode("");
          setSelectedInventoryRow(null);
          setSelectedClaim(null);
          setSelectedClaimItems([]);
          await loadCenterSummary();
          return;
        }

        const nextCycles = await loadCycles(effectiveCenterId);
        const effectiveCycle =
          nextCycles.find((cycle) => cycle.cycle_code === selectedCycleCode) ||
          nextCycles.find((cycle) => cycle.is_active) ||
          nextCycles[0] ||
          null;

        await Promise.all([
          loadInventory(effectiveCenterId),
          loadClaims(effectiveCenterId),
          loadCenterSummary(),
        ]);

        if (effectiveCycle?.id) {
          await loadCyclePackages(effectiveCycle.id);
        } else {
          setCyclePackages([]);
        }
      } finally {
        if (!silent) setRefreshing(false);
      }
    },
    [
      loadCenters,
      loadCycles,
      loadInventory,
      loadClaims,
      loadCenterSummary,
      loadCyclePackages,
      selectedCycleCode,
    ]
  );

  const handlePreview = useCallback(
    async (forcedUid) => {
      const cardUid = normalizeCardInput(forcedUid ?? distributionInput);

      if (!cardUid || !selectedCenterId || !selectedCycleCode) {
        setPreviewResult({
          ok: false,
          eligible: false,
          message: "Select center, cycle, and scan/input an RFID UID first.",
        });
        return;
      }

      setPreviewLoading(true);
      setActionMessage(null);

      const { data, error } = await supabase.rpc("preview_relief_claim", {
        p_card_uid: cardUid,
        p_center_id: selectedCenterId,
        p_cycle_code: selectedCycleCode,
      });

      if (error) {
        console.error("Preview relief claim failed:", error);
        setPreviewResult({
          ok: false,
          eligible: false,
          message: error.message || "Preview failed.",
        });
        setPreviewLoading(false);
        return;
      }

      setPreviewResult(data || null);
      setPreviewLoading(false);
    },
    [distributionInput, selectedCenterId, selectedCycleCode]
  );

  const handleSerialLine = useCallback(
    async (line) => {
      if (!line) return;

      const match = line.match(/^RFID:([A-Fa-f0-9]+)$/);
      if (!match) return;

      const cardUid = match[1].toUpperCase();

      setActiveTab("DISTRIBUTION");
      setDistributionInput(cardUid);
      setActionMessage(null);
      setScannerStatusMessage(`Scanned UID: ${cardUid}`);

      focusDistributionInput();
    },
    [focusDistributionInput]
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
            setScannerStatusMessage(error.message || "Serial read error.");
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

  const connectScanner = useCallback(async () => {
    try {
      if (!("serial" in navigator)) {
        setScannerStatusMessage(
          "Web Serial is not supported in this browser. Use Chrome or Edge on localhost."
        );
        return;
      }

      const port = await navigator.serial.requestPort();
      await port.open({ baudRate: 115200 });

      portRef.current = port;
      setScannerConnected(true);
      setScannerStatusMessage("Scanner connected. Waiting for RFID scans...");
      focusDistributionInput();
      startReading(port);
    } catch (error) {
      console.error("Failed to connect scanner:", error);
      setScannerStatusMessage(error.message || "Failed to connect scanner.");
    }
  }, [focusDistributionInput, startReading]);

  const disconnectScanner = useCallback(async () => {
    readLoopActiveRef.current = false;

    try {
      if (readerRef.current) {
        await readerRef.current.cancel();
      }
    } catch {}

    try {
      if (portRef.current) {
        await portRef.current.close();
      }
    } catch {}

    readerRef.current = null;
    portRef.current = null;
    setScannerConnected(false);
    setScannerStatusMessage("Scanner disconnected.");
  }, []);

  useEffect(() => {
    let mounted = true;

    async function boot() {
      setBootLoading(true);
      try {
        await loadOperator();
        await Promise.all([loadReliefItems(), loadCenterSummary()]);
        const loadedCenters = await loadCenters();

        if (mounted) {
          const firstCenterId = loadedCenters[0]?.id || "";
          if (firstCenterId) {
            await refreshCenterScopedData(firstCenterId);
          } else {
            setCycles([]);
            setCyclePackages([]);
            setInventory([]);
            setClaims([]);
            setSelectedCycleCode("");
            setSelectedInventoryRow(null);
            setSelectedClaim(null);
            setSelectedClaimItems([]);
          }
        }
      } finally {
        if (mounted) setBootLoading(false);
      }
    }

    boot();

    return () => {
      mounted = false;
    };
  }, [
    loadCenters,
    loadOperator,
    loadReliefItems,
    loadCenterSummary,
    refreshCenterScopedData,
  ]);

  useEffect(() => {
    const interval = setInterval(() => {
      loadCenters();
    }, 5000);

    return () => clearInterval(interval);
  }, [loadCenters]);

  useEffect(() => {
    if (!selectedCenterId) return;
    refreshCenterScopedData(selectedCenterId, { silent: true });
  }, [selectedCenterId, refreshCenterScopedData]);

  useEffect(() => {
    if (!selectedCenterId) return;

    const interval = setInterval(() => {
      refreshCenterScopedData(selectedCenterId, { silent: true });
    }, 10000);

    return () => clearInterval(interval);
  }, [selectedCenterId, refreshCenterScopedData]);

  useEffect(() => {
    if (activeCycle?.id) {
      loadCyclePackages(activeCycle.id);
    } else {
      setCyclePackages([]);
    }
  }, [activeCycle, loadCyclePackages]);

  useEffect(() => {
    if (selectedClaim?.id) {
      loadClaimItems(selectedClaim.id);
    } else {
      setSelectedClaimItems([]);
    }
  }, [selectedClaim, loadClaimItems]);

  useEffect(() => {
    if (selectedInventoryRow?.item_id && selectedCenterId) {
      loadInventoryLogs(selectedCenterId, selectedInventoryRow.item_id);
    } else {
      setInventoryLogs([]);
    }
  }, [selectedInventoryRow, selectedCenterId, loadInventoryLogs]);

  useEffect(() => {
    if (activeTab === "DISTRIBUTION") {
      focusDistributionInput();
    }
  }, [activeTab, focusDistributionInput, selectedCenterId, selectedCycleCode]);

  useEffect(() => {
    if (autoPreviewTimerRef.current) {
      clearTimeout(autoPreviewTimerRef.current);
      autoPreviewTimerRef.current = null;
    }

    if (activeTab !== "DISTRIBUTION") return;
    if (!selectedCenterId || !selectedCycleCode) return;

    const normalized = normalizeCardInput(distributionInput);
    if (normalized.length < 8) return;

    autoPreviewTimerRef.current = setTimeout(() => {
      handlePreview(normalized);
    }, 220);

    return () => {
      if (autoPreviewTimerRef.current) {
        clearTimeout(autoPreviewTimerRef.current);
        autoPreviewTimerRef.current = null;
      }
    };
  }, [
    distributionInput,
    activeTab,
    selectedCenterId,
    selectedCycleCode,
    handlePreview,
  ]);

  useEffect(() => {
    return () => {
      disconnectScanner();
    };
  }, [disconnectScanner]);

  const handleCreateCycle = async (e) => {
    e.preventDefault();

    if (!selectedCenterId) {
      setCycleActionMessage({
        type: "error",
        text: "Select an active center first.",
      });
      return;
    }

    if (
      !cycleForm.code.trim() ||
      !cycleForm.label.trim() ||
      !cycleForm.date.trim()
    ) {
      setCycleActionMessage({
        type: "error",
        text: "Cycle code, label, and date are required.",
      });
      return;
    }

    try {
      setCycleActionLoading(true);
      setCycleActionMessage(null);

      const { data, error } = await supabase.rpc("create_relief_cycle", {
        p_center_id: selectedCenterId,
        p_cycle_code: cycleForm.code.trim().toUpperCase(),
        p_cycle_label: cycleForm.label.trim(),
        p_cycle_date: cycleForm.date,
        p_activate: true,
      });

      if (error) throw error;

      if (!data?.ok) {
        setCycleActionMessage({
          type: "error",
          text: data?.message || "Failed to create cycle.",
        });
        return;
      }

      await refreshCenterScopedData(selectedCenterId);

      setSelectedCycleCode(data.cycle_code);
      setCycleForm({
        code: "",
        label: "",
        date: new Date().toISOString().slice(0, 10),
      });

      setCycleActionMessage({
        type: "success",
        text: data.message || "Cycle created successfully.",
      });
      setActiveTab("CYCLES");
    } catch (error) {
      console.error("Create cycle failed:", error);
      setCycleActionMessage({
        type: "error",
        text: error.message || "Failed to create cycle.",
      });
    } finally {
      setCycleActionLoading(false);
    }
  };

  const handleActivateCycle = async (cycleId) => {
    try {
      setCycleActionLoading(true);
      setCycleActionMessage(null);

      const { data, error } = await supabase.rpc("activate_relief_cycle", {
        p_center_id: selectedCenterId,
        p_cycle_id: cycleId,
      });

      if (error) throw error;

      await refreshCenterScopedData(selectedCenterId);

      setCycleActionMessage({
        type: data?.ok ? "success" : "error",
        text: data?.message || "Cycle activation finished.",
      });
    } catch (error) {
      console.error("Activate cycle failed:", error);
      setCycleActionMessage({
        type: "error",
        text: error.message || "Failed to activate cycle.",
      });
    } finally {
      setCycleActionLoading(false);
    }
  };

  const handleCloseCycle = async (cycleId) => {
    try {
      setCycleActionLoading(true);
      setCycleActionMessage(null);

      const { data, error } = await supabase.rpc("close_relief_cycle", {
        p_cycle_id: cycleId,
      });

      if (error) throw error;

      await refreshCenterScopedData(selectedCenterId);

      setCycleActionMessage({
        type: data?.ok ? "success" : "error",
        text: data?.message || "Cycle closed.",
      });
    } catch (error) {
      console.error("Close cycle failed:", error);
      setCycleActionMessage({
        type: "error",
        text: error.message || "Failed to close cycle.",
      });
    } finally {
      setCycleActionLoading(false);
    }
  };

  const handlePackageQtyChange = (itemId, cardColor, value) => {
    const normalizedQty = Math.max(0, Number(value || 0));

    setCyclePackages((prev) => {
      const existingIndex = prev.findIndex(
        (row) =>
          Number(row.item_id) === Number(itemId) &&
          row.card_color === cardColor &&
          Number(row.cycle_id) === Number(activeCycle?.id)
      );

      if (existingIndex >= 0) {
        return prev.map((row, index) =>
          index === existingIndex
            ? {
                ...row,
                quantity: normalizedQty,
              }
            : row
        );
      }

      return [
        ...prev,
        {
          cycle_id: activeCycle?.id,
          center_id: selectedCenterId,
          card_color: cardColor,
          item_id: itemId,
          quantity: normalizedQty,
        },
      ];
    });
  };

  const handleSavePackages = async () => {
    if (!activeCycle?.id || !selectedCenterId) {
      setPackageMessage({
        type: "error",
        text: "Select a cycle first.",
      });
      return;
    }

    try {
      setPackageSaving(true);
      setPackageMessage(null);

      const payload = packageMatrix.flatMap((row) =>
        CARD_COLORS.map((color) => ({
          cycle_id: activeCycle.id,
          center_id: selectedCenterId,
          card_color: color,
          item_id: row.item_id,
          quantity: Number(row[color] || 0),
          updated_at: new Date().toISOString(),
        }))
      );

      const { error } = await supabase
        .from("relief_cycle_packages")
        .upsert(payload, {
          onConflict: "cycle_id,card_color,item_id",
        });

      if (error) throw error;

      await loadCyclePackages(activeCycle.id);

      setPackageMessage({
        type: "success",
        text: "Cycle package rules saved successfully.",
      });
    } catch (error) {
      console.error("Save packages failed:", error);
      setPackageMessage({
        type: "error",
        text: error.message || "Failed to save package rules.",
      });
    } finally {
      setPackageSaving(false);
    }
  };

  const handleConfirmRelease = async () => {
    const cardUid = normalizeCardInput(distributionInput);

    if (!previewResult?.ok || !previewResult?.eligible) return;

    setReleaseLoading(true);
    setActionMessage(null);

    const { data, error } = await supabase.rpc("process_relief_claim", {
      p_card_uid: cardUid,
      p_center_id: selectedCenterId,
      p_cycle_code: selectedCycleCode,
      p_released_by: operatorName,
      p_notes: "Released via Relief Module UI",
    });

    if (error) {
      console.error("Process relief claim failed:", error);
      setActionMessage({
        type: "error",
        text: error.message || "Relief release failed.",
      });
      setReleaseLoading(false);
      focusDistributionInput();
      return;
    }

    if (data?.ok) {
      setActionMessage({
        type: "success",
        text: data.message || "Relief released successfully.",
      });
      setDistributionInput("");
      setPreviewResult(null);
      await refreshCenterScopedData(selectedCenterId);
      setActiveTab("DISTRIBUTION");
      focusDistributionInput();
    } else {
      setActionMessage({
        type: "error",
        text: data?.message || "Relief release blocked.",
      });
      focusDistributionInput();
    }

    setReleaseLoading(false);
  };

  const handleClearDistribution = () => {
    setDistributionInput("");
    setPreviewResult(null);
    setActionMessage(null);
    focusDistributionInput();
  };

  const handleInventoryAdjust = async (e) => {
    e.preventDefault();

    if (!selectedInventoryRow?.item_id || !selectedCenterId) {
      setInventoryActionMessage({
        type: "error",
        text: "Select an inventory item first.",
      });
      return;
    }

    const qty = Number(inventoryActionQty);

    if (!Number.isInteger(qty) || qty <= 0) {
      setInventoryActionMessage({
        type: "error",
        text: "Quantity must be a whole number greater than 0.",
      });
      return;
    }

    setInventoryActionLoading(true);
    setInventoryActionMessage(null);

    const { data, error } = await supabase.rpc("adjust_relief_inventory", {
      p_center_id: selectedCenterId,
      p_item_id: selectedInventoryRow.item_id,
      p_action_type: inventoryActionType,
      p_quantity: qty,
      p_reason: inventoryActionReason || null,
      p_encoded_by: operatorName,
    });

    if (error) {
      console.error("Adjust relief inventory failed:", error);
      setInventoryActionMessage({
        type: "error",
        text: error.message || "Inventory adjustment failed.",
      });
      setInventoryActionLoading(false);
      return;
    }

    if (data?.ok) {
      setInventoryActionMessage({
        type: "success",
        text:
          data.message ||
          `Inventory updated. New balance: ${data.balance_after}.`,
      });
      setInventoryActionQty("");
      setInventoryActionReason("");

      await refreshCenterScopedData(selectedCenterId, { silent: true });

      if (selectedInventoryRow?.item_id) {
        const refreshedRow = (
          await supabase
            .from("relief_inventory_view")
            .select("*")
            .eq("center_id", selectedCenterId)
            .eq("item_id", selectedInventoryRow.item_id)
            .maybeSingle()
        ).data;

        if (refreshedRow) {
          setSelectedInventoryRow(refreshedRow);
        }
      }

      await loadInventoryLogs(selectedCenterId, selectedInventoryRow.item_id);
    } else {
      setInventoryActionMessage({
        type: "error",
        text: data?.message || "Inventory adjustment blocked.",
      });
    }

    setInventoryActionLoading(false);
  };

  const packageRows = useMemo(() => {
    return Array.isArray(previewResult?.package) ? previewResult.package : [];
  }, [previewResult]);

  const selectedClaimItemRows = useMemo(() => {
    return selectedClaimItems.map((row) => {
      const item = reliefItems.find(
        (reliefItem) => Number(reliefItem.id) === Number(row.item_id)
      );
      return {
        ...row,
        item_code: item?.item_code || "UNKNOWN",
        item_name: item?.item_name || "Unknown Item",
      };
    });
  }, [selectedClaimItems, reliefItems]);

  const renderCyclesTab = () => (
    <div className="h-full min-h-0 grid grid-cols-1 xl:grid-cols-[0.95fr_1.05fr] gap-4">
      <div className="border border-gray-800 bg-black/50 flex flex-col min-h-0">
        <div className="shrink-0 px-4 py-3 border-b border-gray-800">
          <div className="text-sm font-bold text-white">
            CREATE / MANAGE RELIEF CYCLE
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          <form
            onSubmit={handleCreateCycle}
            className="border border-gray-800 bg-gray-950/40 p-4 space-y-3"
          >
            <div className="text-[10px] tracking-widest text-gray-500">
              NEW CYCLE
            </div>

            <input
              value={cycleForm.code}
              onChange={(e) =>
                setCycleForm((prev) => ({
                  ...prev,
                  code: e.target.value.toUpperCase(),
                }))
              }
              placeholder="CYCLE CODE e.g. RC-2026-001"
              className="w-full bg-black border border-gray-700 px-3 py-2 text-xs text-white outline-none"
            />

            <input
              value={cycleForm.label}
              onChange={(e) =>
                setCycleForm((prev) => ({
                  ...prev,
                  label: e.target.value,
                }))
              }
              placeholder="CYCLE LABEL"
              className="w-full bg-black border border-gray-700 px-3 py-2 text-xs text-white outline-none"
            />

            <input
              type="date"
              value={cycleForm.date}
              onChange={(e) =>
                setCycleForm((prev) => ({
                  ...prev,
                  date: e.target.value,
                }))
              }
              className="w-full bg-black border border-gray-700 px-3 py-2 text-xs text-white outline-none"
            />

            <button
              type="submit"
              disabled={cycleActionLoading || !selectedCenterId}
              className="w-full border border-cyan-700 bg-cyan-900/20 hover:bg-cyan-900/40 text-cyan-300 px-4 py-3 text-xs font-bold disabled:opacity-50"
            >
              {cycleActionLoading ? "CREATING CYCLE..." : "CREATE ACTIVE CYCLE"}
            </button>

            {cycleActionMessage && (
              <div
                className={`px-3 py-3 text-xs font-bold border ${
                  cycleActionMessage.type === "success"
                    ? "border-green-700 bg-green-900/20 text-green-300"
                    : "border-red-700 bg-red-900/20 text-red-300"
                }`}
              >
                {cycleActionMessage.text}
              </div>
            )}
          </form>

          <div className="border border-gray-800 bg-gray-950/40 p-4">
            <div className="text-[10px] tracking-widest text-gray-500 mb-3">
              EXISTING CYCLES
            </div>

            <div className="space-y-2">
              {cycles.length === 0 ? (
                <div className="text-xs text-gray-500">
                  No cycle found for this center yet.
                </div>
              ) : (
                cycles.map((cycle) => (
                  <div
                    key={cycle.id}
                    className={`border p-3 ${
                      selectedCycleCode === cycle.cycle_code
                        ? "border-cyan-700 bg-cyan-950/10"
                        : "border-gray-800 bg-black/30"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <button
                          type="button"
                          onClick={() => setSelectedCycleCode(cycle.cycle_code)}
                          className="text-left"
                        >
                          <div className="text-sm font-bold text-white">
                            {cycle.cycle_code}
                          </div>
                          <div className="text-[11px] text-gray-400 mt-1">
                            {cycle.cycle_label}
                          </div>
                          <div className="text-[10px] text-gray-500 mt-1">
                            {formatDateTime(cycle.cycle_date)}
                          </div>
                        </button>
                      </div>

                      <div
                        className={`text-[10px] font-bold px-2 py-1 border ${
                          cycle.is_active
                            ? "border-green-700 bg-green-900/20 text-green-300"
                            : "border-gray-700 bg-gray-900/20 text-gray-400"
                        }`}
                      >
                        {cycle.is_active ? "ACTIVE" : "CLOSED"}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCycleCode(cycle.cycle_code);
                          handleActivateCycle(cycle.id);
                        }}
                        disabled={cycleActionLoading}
                        className="border border-green-700 bg-green-900/20 hover:bg-green-900/40 text-green-300 px-3 py-2 text-[10px] font-bold disabled:opacity-50"
                      >
                        ACTIVATE
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCycleCode(cycle.cycle_code);
                          handleCloseCycle(cycle.id);
                        }}
                        disabled={cycleActionLoading}
                        className="border border-orange-700 bg-orange-900/20 hover:bg-orange-900/40 text-orange-300 px-3 py-2 text-[10px] font-bold disabled:opacity-50"
                      >
                        CLOSE
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="border border-gray-800 bg-black/50 flex flex-col min-h-0">
        <div className="shrink-0 px-4 py-3 border-b border-gray-800 flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-white">
              PACKAGE RULES BY CARD COLOR
            </div>
            <div className="text-[10px] text-gray-500 mt-1">
              Selected cycle: {activeCycle?.cycle_code || "NONE"}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSavePackages}
            disabled={packageSaving || !activeCycle?.id}
            className="border border-cyan-700 bg-cyan-900/20 hover:bg-cyan-900/40 text-cyan-300 px-4 py-2 text-[11px] font-bold disabled:opacity-50"
          >
            {packageSaving ? "SAVING..." : "SAVE PACKAGE"}
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-auto p-4">
          {!activeCycle ? (
            <div className="text-sm text-gray-500 border border-gray-800 bg-gray-950/30 px-4 py-6">
              Select or create a cycle first.
            </div>
          ) : (
            <div className="space-y-4">
              {packageMessage && (
                <div
                  className={`px-3 py-3 text-xs font-bold border ${
                    packageMessage.type === "success"
                      ? "border-green-700 bg-green-900/20 text-green-300"
                      : "border-red-700 bg-red-900/20 text-red-300"
                  }`}
                >
                  {packageMessage.text}
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead className="bg-gray-950 text-gray-400">
                    <tr>
                      <th className="text-left px-4 py-3">ITEM</th>
                      <th className="text-left px-4 py-3">UNIT</th>
                      <th className="text-left px-4 py-3">BLUE</th>
                      <th className="text-left px-4 py-3">GREEN</th>
                      <th className="text-left px-4 py-3">YELLOW</th>
                    </tr>
                  </thead>
                  <tbody>
                    {packageMatrix.map((row) => (
                      <tr
                        key={row.item_id}
                        className="border-t border-gray-800 align-top"
                      >
                        <td className="px-4 py-3">
                          <div className="text-white font-bold">
                            {row.item_name}
                          </div>
                          <div className="text-[11px] text-gray-500 mt-1">
                            {row.item_code}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-300">{row.unit}</td>
                        <td className="px-4 py-3">
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={row.BLUE}
                            onChange={(e) =>
                              handlePackageQtyChange(
                                row.item_id,
                                "BLUE",
                                e.target.value
                              )
                            }
                            className="w-24 bg-black border border-blue-700 px-3 py-2 text-sm text-white outline-none"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={row.GREEN}
                            onChange={(e) =>
                              handlePackageQtyChange(
                                row.item_id,
                                "GREEN",
                                e.target.value
                              )
                            }
                            className="w-24 bg-black border border-green-700 px-3 py-2 text-sm text-white outline-none"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={row.YELLOW}
                            onChange={(e) =>
                              handlePackageQtyChange(
                                row.item_id,
                                "YELLOW",
                                e.target.value
                              )
                            }
                            className="w-24 bg-black border border-yellow-700 px-3 py-2 text-sm text-white outline-none"
                          />
                        </td>
                      </tr>
                    ))}

                    {packageMatrix.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-8 text-center text-gray-500"
                        >
                          No relief items found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="border border-gray-800 bg-gray-950/30 px-4 py-3 text-xs text-gray-500">
                Package rules here are used by the preview and release logic.
                When a card is scanned, the system reads its color and loads the
                package for this selected cycle.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const renderOverviewTab = () => (
    <div className="h-full min-h-0 flex flex-col gap-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-3">
        <SummaryCard
          label="CENTER"
          value={selectedCenter?.name || "-"}
          tone="cyan"
        />
        <SummaryCard
          label="ACTIVE CYCLE"
          value={activeCycle?.cycle_code || "-"}
          tone="yellow"
        />
        <SummaryCard
          label="FAMILIES TODAY"
          value={familiesServedToday}
          tone="green"
        />
        <SummaryCard
          label="CLAIMS THIS CYCLE"
          value={claimsThisCycle}
          tone="orange"
        />
        <SummaryCard
          label="LOW STOCK ITEMS"
          value={lowStockItems.length}
          tone={lowStockItems.length > 0 ? "red" : "green"}
        />
        <SummaryCard
          label="FOOD PACKS LEFT"
          value={remainingFoodPacks}
          tone="white"
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 flex-1 min-h-0">
        <div className="xl:col-span-2 border border-gray-800 bg-black/50 flex flex-col min-h-0">
          <div className="shrink-0 px-4 py-3 border-b border-gray-800 flex items-center justify-between">
            <div className="text-sm font-bold text-white">RECENT RELEASES</div>
            <div className="text-[10px] text-gray-500">
              CLICK A ROW IN TRANSACTIONS TAB FOR FULL DETAILS
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-[#09090b] z-10">
                <tr className="text-left text-gray-500 border-b border-gray-800">
                  <th className="px-4 py-3">TIME</th>
                  <th className="px-4 py-3">CARD</th>
                  <th className="px-4 py-3">FAMILY</th>
                  <th className="px-4 py-3">CYCLE</th>
                  <th className="px-4 py-3">STATUS</th>
                </tr>
              </thead>
              <tbody>
                {recentClaims.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-gray-500"
                    >
                      No relief claim transactions yet.
                    </td>
                  </tr>
                ) : (
                  recentClaims.map((claim) => (
                    <tr
                      key={claim.id}
                      className="border-b border-gray-900 hover:bg-gray-900/50 cursor-pointer"
                      onClick={() => {
                        setSelectedClaim(claim);
                        setActiveTab("TRANSACTIONS");
                      }}
                    >
                      <td className="px-4 py-3 text-gray-300">
                        {formatTime(claim.released_at)}
                      </td>
                      <td className="px-4 py-3 text-cyan-300">
                        {claim.card_code || claim.card_uid}
                      </td>
                      <td className="px-4 py-3 text-white">
                        {claim.family_name || "UNNAMED FAMILY"}
                      </td>
                      <td className="px-4 py-3 text-yellow-300">
                        {claim.cycle_code}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-1 text-[10px] border ${getAlertTone(
                            claim.claim_status === "released" ? "green" : "red"
                          )}`}
                        >
                          {String(claim.claim_status || "").toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="border border-gray-800 bg-black/50 flex flex-col min-h-0">
          <div className="shrink-0 px-4 py-3 border-b border-gray-800">
            <div className="text-sm font-bold text-white">
              STOCK ALERTS / CENTER SUMMARY
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
            <div className="border border-gray-800 bg-gray-950/40 p-3">
              <div className="text-[10px] tracking-widest text-gray-500">
                SELECTED CENTER SUMMARY
              </div>
              <div className="mt-3 space-y-2 text-xs">
                <InfoRow
                  label="Center"
                  value={selectedCenterSummary?.center_name || "-"}
                />
                <InfoRow
                  label="Barangay"
                  value={selectedCenterSummary?.brgy || "-"}
                />
                <InfoRow
                  label="Families Served"
                  value={selectedCenterSummary?.families_served ?? 0}
                />
                <InfoRow
                  label="Pax Served"
                  value={selectedCenterSummary?.pax_served ?? 0}
                />
                <InfoRow
                  label="Low Stock Items"
                  value={selectedCenterSummary?.low_stock_items ?? 0}
                />
                <InfoRow
                  label="Out of Stock"
                  value={selectedCenterSummary?.out_of_stock_items ?? 0}
                />
              </div>
            </div>

            <div className="border border-gray-800 bg-gray-950/40 p-3">
              <div className="text-[10px] tracking-widest text-gray-500 mb-3">
                LOW STOCK ALERTS
              </div>

              <div className="space-y-2">
                {lowStockItems.length === 0 ? (
                  <div className="text-xs text-green-300 border border-green-800 bg-green-950/30 px-3 py-3">
                    No low stock or out-of-stock items for this center.
                  </div>
                ) : (
                  lowStockItems.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => {
                        setSelectedInventoryRow(item);
                        setActiveTab("INVENTORY");
                      }}
                      className={`w-full text-left px-3 py-3 border text-xs ${getStockTone(
                        item.stock_status
                      )}`}
                    >
                      <div className="font-bold">{item.item_name}</div>
                      <div className="mt-1 text-[11px] opacity-90">
                        {item.quantity_on_hand} {item.unit} remaining
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            <div className="border border-gray-800 bg-gray-950/40 p-3">
              <div className="text-[10px] tracking-widest text-gray-500 mb-3">
                CURRENT PACKAGE MODE
              </div>
              <div className="text-xs text-gray-400">
                Preview and release now follow:
              </div>
              <div className="mt-2 text-xs text-cyan-300">
                Selected Cycle → Card Color → Package Rows
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderDistributionTab = () => (
    <div className="h-full min-h-0 flex flex-col gap-4">
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="border border-gray-800 bg-black/50 p-4">
          <div className="text-[10px] tracking-widest text-gray-500 mb-2">
            SCANNER / RFID INPUT
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handlePreview();
            }}
            className="space-y-3"
          >
            <input
              ref={distributionInputRef}
              autoFocus
              value={distributionInput}
              onChange={(e) =>
                setDistributionInput(normalizeCardInput(e.target.value))
              }
              placeholder="SCAN OR INPUT RFID UID"
              className="w-full bg-gray-950 border border-cyan-700 px-3 py-3 text-sm text-white outline-none uppercase"
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="submit"
                disabled={previewLoading}
                className="border border-cyan-700 bg-cyan-900/20 hover:bg-cyan-900/40 text-cyan-300 px-3 py-3 text-xs font-bold disabled:opacity-50"
              >
                {previewLoading ? "CHECKING..." : "PREVIEW CLAIM"}
              </button>

              <button
                type="button"
                onClick={handleClearDistribution}
                className="border border-gray-700 bg-gray-900 hover:bg-gray-800 text-gray-300 px-3 py-3 text-xs font-bold"
              >
                CLEAR
              </button>
            </div>
          </form>

          <div
            className={`mt-4 border px-3 py-2 text-[11px] ${
              scannerConnected
                ? "border-green-800 bg-green-950/20 text-green-300"
                : "border-gray-800 bg-gray-950/20 text-gray-400"
            }`}
          >
            SCANNER STATUS: {scannerConnected ? "CONNECTED" : "DISCONNECTED"} •{" "}
            {scannerStatusMessage}
          </div>

          <div className="mt-3 text-[11px] text-gray-500">
            Click <span className="text-cyan-300">CONNECT SCANNER</span> above
            then choose your Arduino device.
          </div>
        </div>

        <div className="xl:col-span-2 border border-gray-800 bg-black/50 p-4">
          <div className="text-[10px] tracking-widest text-gray-500 mb-3">
            VALIDATION RESULT
          </div>

          {!previewResult ? (
            <div className="border border-gray-800 bg-gray-950/30 px-4 py-6 text-sm text-gray-500">
              Waiting for RFID scan or manual UID input...
            </div>
          ) : (
            <div
              className={`border px-4 py-4 ${getClaimTone(
                previewResult.ok,
                previewResult.eligible
              )}`}
            >
              <div className="text-sm font-bold">
                {previewResult.message || "No message"}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4 text-xs">
                <InfoBlock
                  label="CARD UID"
                  value={previewResult.card_uid || "-"}
                />
                <InfoBlock
                  label="CARD CODE"
                  value={previewResult.card_code || "-"}
                />
                <InfoBlock
                  label="FAMILY NAME"
                  value={previewResult.family_name || "-"}
                />
                <InfoBlock
                  label="FAMILY SIZE"
                  value={previewResult.family_size || "-"}
                />
                <InfoBlock
                  label="FAMILY CATEGORY"
                  value={previewResult.family_category || "-"}
                />
                <InfoBlock
                  label="CARD COLOR"
                  value={previewResult.card_color || "-"}
                />
                <InfoBlock
                  label="CENTER ID"
                  value={previewResult.center_id || selectedCenterId || "-"}
                />
                <InfoBlock
                  label="CYCLE CODE"
                  value={previewResult.cycle_code || selectedCycleCode || "-"}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 flex-1 min-h-0">
        <div className="xl:col-span-2 border border-gray-800 bg-black/50 flex flex-col min-h-0">
          <div className="shrink-0 px-4 py-3 border-b border-gray-800 flex items-center justify-between">
            <div className="text-sm font-bold text-white">PACKAGE PREVIEW</div>
            <div className="text-[10px] text-gray-500">
              AUTO-GENERATED FROM CYCLE + CARD COLOR
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-4">
            {packageRows.length === 0 ? (
              <div className="border border-gray-800 bg-gray-950/30 px-4 py-8 text-center text-sm text-gray-500">
                No package preview yet.
              </div>
            ) : (
              <div className="space-y-3">
                {packageRows.map((row, index) => (
                  <div
                    key={`${row.item_code}-${index}`}
                    className={`border px-4 py-3 text-sm ${
                      row.enough_stock
                        ? "border-green-800 bg-green-950/20"
                        : "border-red-800 bg-red-950/20"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-white">
                          {row.item_name}
                        </div>
                        <div className="text-[11px] text-gray-500 mt-1">
                          {row.item_code} • {row.unit}
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-cyan-300 font-bold">
                          NEED: {row.quantity_required}
                        </div>
                        <div className="text-[11px] text-gray-400 mt-1">
                          STOCK: {row.stock_on_hand}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="shrink-0 border-t border-gray-800 p-4 flex flex-wrap gap-2">
            <button
              onClick={handleConfirmRelease}
              disabled={
                releaseLoading || !previewResult?.ok || !previewResult?.eligible
              }
              className="border border-green-700 bg-green-900/20 hover:bg-green-900/40 text-green-300 px-4 py-3 text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {releaseLoading ? "RELEASING..." : "CONFIRM RELEASE"}
            </button>

            <button
              onClick={handleClearDistribution}
              className="border border-gray-700 bg-gray-900 hover:bg-gray-800 text-gray-300 px-4 py-3 text-xs font-bold"
            >
              RESET PANEL
            </button>

            {actionMessage && (
              <div
                className={`px-4 py-3 text-xs font-bold border ${
                  actionMessage.type === "success"
                    ? "border-green-700 bg-green-900/20 text-green-300"
                    : "border-red-700 bg-red-900/20 text-red-300"
                }`}
              >
                {actionMessage.text}
              </div>
            )}
          </div>
        </div>

        <div className="border border-gray-800 bg-black/50 flex flex-col min-h-0">
          <div className="shrink-0 px-4 py-3 border-b border-gray-800">
            <div className="text-sm font-bold text-white">RECENT CLAIMS</div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
            {recentClaims.length === 0 ? (
              <div className="text-sm text-gray-500 border border-gray-800 bg-gray-950/30 px-3 py-4">
                No recent claims yet.
              </div>
            ) : (
              recentClaims.map((claim) => (
                <button
                  key={claim.id}
                  onClick={() => {
                    setSelectedClaim(claim);
                    setActiveTab("TRANSACTIONS");
                  }}
                  className="w-full text-left border border-gray-800 bg-gray-950/30 hover:bg-gray-900 px-3 py-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-xs text-white font-bold">
                      {claim.family_name || "UNNAMED FAMILY"}
                    </div>
                    <div className="text-[10px] text-cyan-300">
                      {claim.cycle_code}
                    </div>
                  </div>
                  <div className="mt-2 text-[11px] text-gray-400">
                    {claim.card_code || claim.card_uid}
                  </div>
                  <div className="mt-1 text-[11px] text-gray-500">
                    {formatTime(claim.released_at)}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const renderInventoryTab = () => (
    <div className="h-full min-h-0 grid grid-cols-1 xl:grid-cols-[1.2fr_0.8fr] gap-4">
      <div className="border border-gray-800 bg-black/50 flex flex-col min-h-0">
        <div className="shrink-0 px-4 py-3 border-b border-gray-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-sm font-bold text-white">CENTER INVENTORY</div>

          <input
            value={inventorySearch}
            onChange={(e) => setInventorySearch(e.target.value)}
            placeholder="SEARCH INVENTORY"
            className="w-full sm:w-72 bg-gray-950 border border-gray-700 px-3 py-2 text-xs text-white outline-none uppercase"
          />
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-[#09090b] z-10">
              <tr className="text-left text-gray-500 border-b border-gray-800">
                <th className="px-4 py-3">ITEM</th>
                <th className="px-4 py-3">STOCK</th>
                <th className="px-4 py-3">THRESHOLD</th>
                <th className="px-4 py-3">STATUS</th>
              </tr>
            </thead>
            <tbody>
              {filteredInventory.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-8 text-center text-gray-500"
                  >
                    No inventory rows found.
                  </td>
                </tr>
              ) : (
                filteredInventory.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => {
                      setSelectedInventoryRow(row);
                      setInventoryActionMessage(null);
                    }}
                    className={`border-b border-gray-900 cursor-pointer hover:bg-gray-900/50 ${
                      selectedInventoryRow?.id === row.id
                        ? "bg-cyan-950/20"
                        : ""
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="text-white font-bold">
                        {row.item_name}
                      </div>
                      <div className="text-[11px] text-gray-500 mt-1">
                        {row.item_code} • {row.unit}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-cyan-300 font-bold">
                      {row.quantity_on_hand}
                    </td>
                    <td className="px-4 py-3 text-gray-300">
                      {row.min_threshold}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-1 text-[10px] border ${getStockTone(
                          row.stock_status
                        )}`}
                      >
                        {row.stock_status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="border border-gray-800 bg-black/50 flex flex-col min-h-0">
        <div className="shrink-0 px-4 py-3 border-b border-gray-800">
          <div className="text-sm font-bold text-white">
            INVENTORY DETAILS / ACTIONS
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {!selectedInventoryRow ? (
            <div className="text-sm text-gray-500 border border-gray-800 bg-gray-950/30 px-4 py-6">
              Select an inventory row to view details.
            </div>
          ) : (
            <>
              <div className="border border-gray-800 bg-gray-950/40 p-4">
                <div className="text-lg font-bold text-white">
                  {selectedInventoryRow.item_name}
                </div>
                <div className="text-[11px] text-gray-500 mt-1">
                  {selectedInventoryRow.item_code} •{" "}
                  {selectedInventoryRow.category || "UNCATEGORIZED"} •{" "}
                  {selectedInventoryRow.unit}
                </div>

                <div className="grid grid-cols-2 gap-3 mt-4 text-xs">
                  <InfoBlock
                    label="STOCK ON HAND"
                    value={selectedInventoryRow.quantity_on_hand}
                  />
                  <InfoBlock
                    label="MIN THRESHOLD"
                    value={selectedInventoryRow.min_threshold}
                  />
                  <InfoBlock
                    label="STATUS"
                    value={selectedInventoryRow.stock_status}
                  />
                  <InfoBlock
                    label="UPDATED AT"
                    value={formatDateTime(selectedInventoryRow.updated_at)}
                  />
                </div>
              </div>

              <form
                onSubmit={handleInventoryAdjust}
                className="border border-gray-800 bg-gray-950/40 p-4 space-y-3"
              >
                <div className="text-[10px] tracking-widest text-gray-500">
                  INVENTORY ADJUSTMENT
                </div>

                <select
                  value={inventoryActionType}
                  onChange={(e) => setInventoryActionType(e.target.value)}
                  className="w-full bg-black border border-gray-700 px-3 py-2 text-xs text-white outline-none"
                >
                  {INVENTORY_ACTIONS.map((action) => (
                    <option key={action.value} value={action.value}>
                      {action.label}
                    </option>
                  ))}
                </select>

                <input
                  type="number"
                  min="1"
                  step="1"
                  value={inventoryActionQty}
                  onChange={(e) => setInventoryActionQty(e.target.value)}
                  placeholder="QUANTITY"
                  className="w-full bg-black border border-gray-700 px-3 py-2 text-xs text-white outline-none"
                />

                <textarea
                  value={inventoryActionReason}
                  onChange={(e) => setInventoryActionReason(e.target.value)}
                  placeholder="REASON / NOTES"
                  rows={3}
                  className="w-full bg-black border border-gray-700 px-3 py-2 text-xs text-white outline-none resize-none"
                />

                <button
                  type="submit"
                  disabled={inventoryActionLoading}
                  className="w-full border border-cyan-700 bg-cyan-900/20 hover:bg-cyan-900/40 text-cyan-300 px-4 py-3 text-xs font-bold disabled:opacity-50"
                >
                  {inventoryActionLoading
                    ? "UPDATING INVENTORY..."
                    : "APPLY INVENTORY ACTION"}
                </button>

                {inventoryActionMessage && (
                  <div
                    className={`px-3 py-3 text-xs font-bold border ${
                      inventoryActionMessage.type === "success"
                        ? "border-green-700 bg-green-900/20 text-green-300"
                        : "border-red-700 bg-red-900/20 text-red-300"
                    }`}
                  >
                    {inventoryActionMessage.text}
                  </div>
                )}
              </form>

              <div className="border border-gray-800 bg-gray-950/40 p-4">
                <div className="text-[10px] tracking-widest text-gray-500 mb-3">
                  RECENT STOCK LOGS
                </div>

                <div className="space-y-2">
                  {inventoryLogs.length === 0 ? (
                    <div className="text-xs text-gray-500">
                      No stock logs found for this item yet.
                    </div>
                  ) : (
                    inventoryLogs.map((log) => (
                      <div
                        key={log.id}
                        className="border border-gray-800 bg-black/40 px-3 py-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="text-white font-bold">
                            {String(log.action_type || "").toUpperCase()}
                          </div>
                          <div className="text-gray-500 text-[10px]">
                            {formatTime(log.created_at)}
                          </div>
                        </div>

                        <div className="mt-2 space-y-1 text-[11px]">
                          <div className="text-cyan-300">
                            Qty: {log.quantity}
                          </div>
                          <div className="text-yellow-300">
                            Balance After: {log.balance_after}
                          </div>
                          <div className="text-gray-400">
                            By: {log.encoded_by || "-"}
                          </div>
                          <div className="text-gray-500">
                            {log.reason || "-"}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );

  const renderTransactionsTab = () => (
    <div className="h-full min-h-0 grid grid-cols-1 xl:grid-cols-[1.15fr_0.85fr] gap-4">
      <div className="border border-gray-800 bg-black/50 flex flex-col min-h-0">
        <div className="shrink-0 px-4 py-3 border-b border-gray-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-sm font-bold text-white">
            RELIEF TRANSACTIONS
          </div>

          <input
            value={transactionSearch}
            onChange={(e) => setTransactionSearch(e.target.value)}
            placeholder="SEARCH CLAIMS / RFID / FAMILY / CYCLE"
            className="w-full sm:w-80 bg-gray-950 border border-gray-700 px-3 py-2 text-xs text-white outline-none uppercase"
          />
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-[#09090b] z-10">
              <tr className="text-left text-gray-500 border-b border-gray-800">
                <th className="px-4 py-3">TIME</th>
                <th className="px-4 py-3">CLAIM</th>
                <th className="px-4 py-3">FAMILY</th>
                <th className="px-4 py-3">CYCLE</th>
                <th className="px-4 py-3">STATUS</th>
              </tr>
            </thead>
            <tbody>
              {filteredClaims.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-gray-500"
                  >
                    No transactions found.
                  </td>
                </tr>
              ) : (
                filteredClaims.map((claim) => (
                  <tr
                    key={claim.id}
                    onClick={() => setSelectedClaim(claim)}
                    className={`border-b border-gray-900 cursor-pointer hover:bg-gray-900/50 ${
                      selectedClaim?.id === claim.id ? "bg-cyan-950/20" : ""
                    }`}
                  >
                    <td className="px-4 py-3 text-gray-300">
                      {formatTime(claim.released_at)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-cyan-300 font-bold">
                        {claim.claim_code}
                      </div>
                      <div className="text-[11px] text-gray-500 mt-1">
                        {claim.card_code || claim.card_uid}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-white">
                      {claim.family_name || "UNNAMED FAMILY"}
                    </td>
                    <td className="px-4 py-3 text-yellow-300">
                      {claim.cycle_code}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-1 text-[10px] border ${getAlertTone(
                          claim.claim_status === "released" ? "green" : "red"
                        )}`}
                      >
                        {String(claim.claim_status || "").toUpperCase()}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="border border-gray-800 bg-black/50 flex flex-col min-h-0">
        <div className="shrink-0 px-4 py-3 border-b border-gray-800">
          <div className="text-sm font-bold text-white">
            TRANSACTION DETAILS
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {!selectedClaim ? (
            <div className="text-sm text-gray-500 border border-gray-800 bg-gray-950/30 px-4 py-6">
              Select a transaction row to view full details.
            </div>
          ) : (
            <>
              <div className="border border-gray-800 bg-gray-950/40 p-4">
                <div className="text-lg font-bold text-white">
                  {selectedClaim.claim_code}
                </div>
                <div className="text-[11px] text-gray-500 mt-1">
                  {formatDateTime(selectedClaim.released_at)}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 text-xs">
                  <InfoBlock label="CARD UID" value={selectedClaim.card_uid} />
                  <InfoBlock
                    label="CARD CODE"
                    value={selectedClaim.card_code || "-"}
                  />
                  <InfoBlock
                    label="FAMILY NAME"
                    value={selectedClaim.family_name || "-"}
                  />
                  <InfoBlock
                    label="FAMILY SIZE"
                    value={selectedClaim.family_size}
                  />
                  <InfoBlock
                    label="CATEGORY"
                    value={selectedClaim.family_category || "-"}
                  />
                  <InfoBlock
                    label="CARD COLOR"
                    value={selectedClaim.card_color || "-"}
                  />
                  <InfoBlock
                    label="CENTER"
                    value={selectedClaim.center_name || selectedClaim.center_id}
                  />
                  <InfoBlock
                    label="BARANGAY"
                    value={selectedClaim.brgy || "-"}
                  />
                  <InfoBlock label="CYCLE" value={selectedClaim.cycle_code} />
                  <InfoBlock
                    label="RELEASED BY"
                    value={selectedClaim.released_by || "-"}
                  />
                  <InfoBlock
                    label="STATUS"
                    value={selectedClaim.claim_status}
                  />
                  <InfoBlock label="NOTES" value={selectedClaim.notes || "-"} />
                </div>
              </div>

              <div className="border border-gray-800 bg-gray-950/40 p-4">
                <div className="text-[10px] tracking-widest text-gray-500 mb-3">
                  RELEASED ITEMS
                </div>

                <div className="space-y-2">
                  {selectedClaimItemRows.length === 0 ? (
                    <div className="text-xs text-gray-500">
                      No released item rows found.
                    </div>
                  ) : (
                    selectedClaimItemRows.map((row) => (
                      <div
                        key={row.id}
                        className="border border-gray-800 bg-black/40 px-3 py-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <div className="text-white font-bold">
                              {row.item_name}
                            </div>
                            <div className="text-[11px] text-gray-500 mt-1">
                              {row.item_code}
                            </div>
                          </div>
                          <div className="text-cyan-300 font-bold">
                            {row.quantity} {row.unit}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-full w-full flex flex-col bg-[#050505] text-gray-300 font-mono overflow-hidden">
      <div className="shrink-0 border-b border-gray-800 px-4 py-3 bg-black/70">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <div className="text-[10px] tracking-[0.35em] text-gray-500">
              RELIEF GOODS DISTRIBUTION TRACKER
            </div>
            <div className="text-lg font-bold text-white mt-1">
              RELIEF MODULE
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {TABS.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-2 border text-[11px] font-bold tracking-wider transition-colors ${
                  activeTab === tab
                    ? "border-cyan-500 bg-cyan-900/20 text-cyan-300"
                    : "border-gray-700 bg-black text-gray-400 hover:text-white hover:bg-gray-900"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="border border-gray-800 bg-gray-950/60 px-3 py-2">
            <div className="text-[10px] text-gray-500 tracking-widest mb-1">
              SELECTED CENTER
            </div>
            <select
              value={selectedCenterId}
              onChange={(e) => setSelectedCenterId(e.target.value)}
              className="w-full bg-black border border-gray-700 px-3 py-2 text-sm text-white outline-none"
            >
              {centers.length === 0 ? (
                <option value="">NO ACTIVE EVAC CENTERS</option>
              ) : (
                centers.map((center) => (
                  <option key={center.id} value={center.id}>
                    {center.id} — {center.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="border border-gray-800 bg-gray-950/60 px-3 py-2">
            <div className="text-[10px] text-gray-500 tracking-widest mb-1">
              SELECTED CYCLE
            </div>
            <select
              value={selectedCycleCode}
              onChange={(e) => setSelectedCycleCode(e.target.value)}
              className="w-full bg-black border border-gray-700 px-3 py-2 text-sm text-white outline-none"
            >
              {cycles.length === 0 ? (
                <option value="">NO CYCLE</option>
              ) : (
                cycles.map((cycle) => (
                  <option key={cycle.id} value={cycle.cycle_code}>
                    {cycle.cycle_code} — {cycle.cycle_label}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="border border-gray-800 bg-gray-950/60 px-3 py-2">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] text-gray-500 tracking-widest">
                  OPERATOR / STATUS
                </div>
                <div className="text-sm text-cyan-300 mt-1">{operatorName}</div>
                <div
                  className={`mt-2 inline-block text-[10px] font-bold px-2 py-1 border ${
                    refreshing
                      ? "border-yellow-700 bg-yellow-900/20 text-yellow-300"
                      : "border-green-700 bg-green-900/20 text-green-300"
                  }`}
                >
                  {refreshing ? "SYNCING..." : "LIVE"}
                </div>
              </div>

              {!scannerConnected ? (
                <button
                  type="button"
                  onClick={connectScanner}
                  className="border border-cyan-700 bg-cyan-900/20 hover:bg-cyan-900/40 text-cyan-300 px-3 py-2 text-[11px] font-bold"
                >
                  CONNECT SCANNER
                </button>
              ) : (
                <button
                  type="button"
                  onClick={disconnectScanner}
                  className="border border-red-700 bg-red-900/20 hover:bg-red-900/40 text-red-300 px-3 py-2 text-[11px] font-bold"
                >
                  DISCONNECT
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden p-4">
        {bootLoading ? (
          <div className="h-full flex items-center justify-center border border-gray-800 bg-black/40">
            <div className="text-center">
              <div className="text-cyan-400 text-sm font-bold tracking-widest">
                LOADING RELIEF MODULE
              </div>
              <div className="text-gray-500 text-xs mt-2">
                Fetching center inventory, cycles, and transactions...
              </div>
            </div>
          </div>
        ) : centers.length === 0 ? (
          <div className="h-full flex items-center justify-center border border-gray-800 bg-black/40">
            <div className="text-center">
              <div className="text-cyan-400 text-sm font-bold tracking-widest">
                NO ACTIVE EVACUATION CENTER
              </div>
              <div className="text-gray-500 text-xs mt-2">
                Activate a barangay shelter first in the BRGY module.
              </div>
            </div>
          </div>
        ) : activeTab === "OVERVIEW" ? (
          renderOverviewTab()
        ) : activeTab === "CYCLES" ? (
          renderCyclesTab()
        ) : activeTab === "DISTRIBUTION" ? (
          renderDistributionTab()
        ) : activeTab === "INVENTORY" ? (
          renderInventoryTab()
        ) : (
          renderTransactionsTab()
        )}
      </div>
    </div>
  );
}

function SummaryCard({ label, value, tone = "white" }) {
  const toneClass =
    tone === "cyan"
      ? "text-cyan-300 border-cyan-800 bg-cyan-950/20"
      : tone === "yellow"
      ? "text-yellow-300 border-yellow-800 bg-yellow-950/20"
      : tone === "green"
      ? "text-green-300 border-green-800 bg-green-950/20"
      : tone === "orange"
      ? "text-orange-300 border-orange-800 bg-orange-950/20"
      : tone === "red"
      ? "text-red-300 border-red-800 bg-red-950/20"
      : "text-white border-gray-800 bg-gray-950/30";

  return (
    <div className={`border p-4 ${toneClass}`}>
      <div className="text-[10px] tracking-widest opacity-70">{label}</div>
      <div className="mt-2 text-lg font-bold break-words">{value}</div>
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="text-gray-500">{label}</div>
      <div className="text-white text-right">{value}</div>
    </div>
  );
}

function InfoBlock({ label, value }) {
  return (
    <div className="border border-gray-800 bg-black/30 px-3 py-3">
      <div className="text-[10px] tracking-widest text-gray-500">{label}</div>
      <div className="text-white mt-2 break-words">{value ?? "-"}</div>
    </div>
  );
}
