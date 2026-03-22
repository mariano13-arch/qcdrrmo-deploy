import { useEffect, useMemo, useRef, useState } from "react";
import {
  bootstrapEwsDefaults,
  fetchEwsRuntimeConfig,
  fetchEwsSensorControls,
  fetchLiveFloodSensors,
  fetchRecentEwsLogs,
  logEwsEvent,
  queueEwsCommand,
  saveEwsRuntimeConfig,
  saveEwsSensorControl,
} from "../../services/ews";
import {
  connectArduinoSerial,
  disconnectArduinoSerial,
  isArduinoSerialSupported,
  sendArduinoCommand,
} from "../../services/arduinoSerial";

const SENSOR_CODES = ["FS-01", "FS-02", "FS-03", "FS-04", "FS-05"];
const FALLBACK_ACTIVE_NODE = "FS-03";

const PAGE_OPTIONS = [
  { key: "OVERVIEW", label: "Overview" },
  { key: "SENSORS", label: "Sensor Network" },
  { key: "FIELD_CONTROL", label: "Field Control" },
  { key: "LOGS", label: "Event Logs" },
];

const LEVEL_PRIORITY = {
  offline: 0,
  normal: 1,
  alert: 2,
  alarm: 3,
  critical: 4,
};

const LEVEL_STYLES = {
  offline: {
    label: "OFFLINE",
    text: "text-gray-400",
    border: "border-gray-700",
    bg: "bg-gray-900/40",
    bar: "bg-gray-500",
    percent: 0,
  },
  normal: {
    label: "NORMAL",
    text: "text-green-400",
    border: "border-green-900/40",
    bg: "bg-green-900/10",
    bar: "bg-green-500",
    percent: 12,
  },
  alert: {
    label: "ALERT",
    text: "text-yellow-400",
    border: "border-yellow-900/40",
    bg: "bg-yellow-900/10",
    bar: "bg-yellow-500",
    percent: 45,
  },
  alarm: {
    label: "ALARM",
    text: "text-orange-400",
    border: "border-orange-900/40",
    bg: "bg-orange-900/10",
    bar: "bg-orange-500",
    percent: 75,
  },
  critical: {
    label: "CRITICAL",
    text: "text-red-500",
    border: "border-red-900/40",
    bg: "bg-red-900/10",
    bar: "bg-red-600",
    percent: 100,
  },
};

function formatDateTime(value) {
  if (!value) return "N/A";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "N/A";
  return date.toLocaleString();
}

function normalizeLevel(level, isOnline = true) {
  if (!isOnline) return "offline";
  const value = String(level || "normal").toLowerCase();
  if (["normal", "alert", "alarm", "critical"].includes(value)) return value;
  return "normal";
}

function getHighestLevel(rows) {
  let highest = "offline";

  for (const row of rows) {
    const level = normalizeLevel(row.alert_level, row.is_online);
    if (LEVEL_PRIORITY[level] > LEVEL_PRIORITY[highest]) {
      highest = level;
    }
  }

  return highest;
}

export default function EwsView({
  currentProfile,
  canCreate = false,
  canUpdate = false,
  canDelete = false,
}) {
  const actor =
    currentProfile?.full_name ||
    currentProfile?.username ||
    currentProfile?.role_name ||
    "Duty Officer";

  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [currentPage, setCurrentPage] = useState("OVERVIEW");

  const [floodSensors, setFloodSensors] = useState([]);
  const [runtimeConfig, setRuntimeConfig] = useState({
    smart_trigger_armed: true,
    active_warning_node: FALLBACK_ACTIVE_NODE,
  });
  const [sensorControls, setSensorControls] = useState([]);
  const [commandLog, setCommandLog] = useState([]);

  const [systemStatus, setSystemStatus] = useState(
    "MONITORING EARLY WARNING SENSOR NETWORK..."
  );

  const [arduinoConnected, setArduinoConnected] = useState(false);
  const [arduinoStatus, setArduinoStatus] = useState(
    "FIELD CONTROL LINK NOT CONNECTED."
  );

  const previousNodeLevelRef = useRef(null);
  const serialSupported = isArduinoSerialSupported();

  const pushLocalStatus = (text) => {
    setSystemStatus(text);
  };

  const loadAll = async () => {
    const [liveSensors, config, controls, logs] = await Promise.all([
      fetchLiveFloodSensors(),
      fetchEwsRuntimeConfig(),
      fetchEwsSensorControls(),
      fetchRecentEwsLogs(10),
    ]);

    setFloodSensors(liveSensors);
    setRuntimeConfig(config);
    setSensorControls(controls);
    setCommandLog(logs);
  };

  useEffect(() => {
    let mounted = true;

    async function init() {
      try {
        if (canUpdate) {
          await bootstrapEwsDefaults(actor);
        }
        await loadAll();
      } catch (error) {
        console.error("EWS initialization error:", error);
        if (mounted) {
          setSystemStatus("FAILED TO INITIALIZE EWS MODULE.");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    init();

    const timer = setInterval(async () => {
      try {
        await loadAll();
      } catch (error) {
        console.error("EWS refresh error:", error);
      }
    }, 3000);

    return () => {
      mounted = false;
      clearInterval(timer);
      disconnectArduinoSerial().catch(() => {});
    };
  }, [actor, canUpdate]);

  const controlMap = useMemo(() => {
    const map = {};

    SENSOR_CODES.forEach((code) => {
      map[code] = {
        sensor_code: code,
        monitor_enabled: true,
        warning_enabled: code === FALLBACK_ACTIVE_NODE,
        is_active_node: code === FALLBACK_ACTIVE_NODE,
      };
    });

    sensorControls.forEach((item) => {
      map[item.sensor_code] = item;
    });

    return map;
  }, [sensorControls]);

  const activeNode = runtimeConfig?.active_warning_node || FALLBACK_ACTIVE_NODE;

  const sensorRows = useMemo(() => {
    return SENSOR_CODES.map((code) => {
      const live = floodSensors.find(
        (item) => String(item.sensor_code || "").toUpperCase() === code
      );

      const control = controlMap[code] || {
        sensor_code: code,
        monitor_enabled: true,
        warning_enabled: code === activeNode,
        is_active_node: code === activeNode,
      };

      return {
        id: live?.id || `virtual-${code}`,
        sensor_code: code,
        barangay: live?.barangay || "N/A",
        distance_cm: live?.distance_cm ?? null,
        rise_cm: live?.rise_cm ?? null,
        level_percent: live?.level_percent ?? 0,
        alert_level: live?.alert_level || "offline",
        is_online: live?.is_online ?? false,
        updated_at: live?.updated_at ?? null,
        monitor_enabled: control.monitor_enabled,
        warning_enabled: control.warning_enabled,
        is_active_node: code === activeNode,
      };
    });
  }, [floodSensors, controlMap, activeNode]);

  const stats = useMemo(() => {
    const total = sensorRows.length;
    const online = sensorRows.filter((row) => row.is_online).length;
    const offline = total - online;
    const alerting = sensorRows.filter((row) => {
      const level = normalizeLevel(row.alert_level, row.is_online);
      return ["alert", "alarm", "critical"].includes(level);
    }).length;

    let latestUpdatedAt = null;
    for (const row of sensorRows) {
      if (!row.updated_at) continue;
      if (
        !latestUpdatedAt ||
        new Date(row.updated_at) > new Date(latestUpdatedAt)
      ) {
        latestUpdatedAt = row.updated_at;
      }
    }

    return {
      total,
      online,
      offline,
      alerting,
      highestLevel: getHighestLevel(sensorRows),
      latestUpdatedAt,
    };
  }, [sensorRows]);

  const activeNodeRow = useMemo(() => {
    return sensorRows.find((row) => row.sensor_code === activeNode) || null;
  }, [sensorRows, activeNode]);

  const activeNodeLevel = normalizeLevel(
    activeNodeRow?.alert_level,
    activeNodeRow?.is_online
  );

  const activeNodeStyle = LEVEL_STYLES[activeNodeLevel] || LEVEL_STYLES.offline;
  const highestStyle = LEVEL_STYLES[stats.highestLevel] || LEVEL_STYLES.offline;
  const smartTriggerArmed = !!runtimeConfig?.smart_trigger_armed;

  const speakerExpectedActive =
    !!activeNodeRow &&
    activeNodeRow.monitor_enabled &&
    activeNodeRow.warning_enabled &&
    smartTriggerArmed &&
    activeNodeRow.is_online &&
    ["alert", "alarm", "critical"].includes(activeNodeLevel);

  useEffect(() => {
    if (loading || !activeNodeRow) return;

    const previous = previousNodeLevelRef.current;
    const current = activeNodeLevel;

    if (previous !== null && previous !== current) {
      logEwsEvent({
        source: "EWS_UI",
        sensorCode: activeNode,
        eventType: "ACTIVE_NODE_LEVEL_CHANGED",
        details: `${activeNode} changed status from ${previous.toUpperCase()} to ${current.toUpperCase()}.`,
        createdBy: actor,
      }).catch((error) => {
        console.error("Failed to write EWS event log:", error);
      });
    }

    previousNodeLevelRef.current = current;

    if (!activeNodeRow.monitor_enabled) {
      setSystemStatus(
        `${activeNode} MONITORING IS DISABLED. FIELD SIREN EXPECTED SILENT.`
      );
      return;
    }

    if (!activeNodeRow.warning_enabled) {
      setSystemStatus(
        `${activeNode} WARNING RESPONSE IS DISABLED. FIELD SIREN EXPECTED SILENT.`
      );
      return;
    }

    if (!activeNodeRow.is_online) {
      setSystemStatus(`${activeNode} IS OFFLINE. FIELD SIREN EXPECTED SILENT.`);
      return;
    }

    if (!smartTriggerArmed) {
      setSystemStatus(
        `SMART TRIGGER DISARMED. ${activeNode} IS ${activeNodeLevel.toUpperCase()} BUT AUTO RESPONSE IS HELD.`
      );
      return;
    }

    if (speakerExpectedActive) {
      setSystemStatus(
        `SMART TRIGGER ARMED. ${activeNode} IS ${activeNodeLevel.toUpperCase()}. FIELD SIREN SHOULD BE ACTIVE.`
      );
    } else {
      setSystemStatus(
        `SMART TRIGGER ARMED. ${activeNode} BELOW ALERT ACTION THRESHOLD. FIELD SIREN EXPECTED SILENT.`
      );
    }
  }, [
    loading,
    activeNode,
    activeNodeLevel,
    activeNodeRow,
    actor,
    smartTriggerArmed,
    speakerExpectedActive,
  ]);

  const handleConnectArduino = async () => {
    if (!canUpdate) return;

    if (!serialSupported) {
      setArduinoStatus("CONTROL LINK IS NOT SUPPORTED IN THIS BROWSER.");
      setSystemStatus("USE A BROWSER THAT SUPPORTS WEB SERIAL.");
      return;
    }

    try {
      await connectArduinoSerial((line) => {
        const messages = String(line || "")
          .split(/\r?\n/)
          .map((item) => item.trim())
          .filter(Boolean);

        if (messages.length > 0) {
          const lastMessage = messages[messages.length - 1];
          setArduinoStatus(`FIELD CONTROL: ${lastMessage}`);
        }
      });

      setArduinoConnected(true);
      setArduinoStatus("FIELD CONTROL LINK CONNECTED.");
      setSystemStatus("FIELD CONTROL USB LINK ESTABLISHED.");

      try {
        await sendArduinoCommand("STATUS");
      } catch (statusError) {
        console.error("Failed to request field control status:", statusError);
      }
    } catch (error) {
      console.error(error);
      setArduinoConnected(false);
      setArduinoStatus(`CONNECT FAILED: ${error.message}`);
      setSystemStatus("FAILED TO CONNECT FIELD CONTROL LINK.");
    }
  };

  const handleDisconnectArduino = async () => {
    if (!canUpdate) return;

    try {
      await disconnectArduinoSerial();
      setArduinoConnected(false);
      setArduinoStatus("FIELD CONTROL LINK DISCONNECTED.");
      setSystemStatus("FIELD CONTROL USB LINK CLOSED.");
    } catch (error) {
      console.error("Disconnect failed:", error);
      setArduinoStatus(`DISCONNECT FAILED: ${error.message}`);
    }
  };

  const handleToggleSmartTrigger = async () => {
    if (!canUpdate) return;

    const next = !smartTriggerArmed;
    setBusyKey("smart-trigger");

    try {
      await saveEwsRuntimeConfig({ smart_trigger_armed: next }, actor);

      await logEwsEvent({
        source: "EWS_UI",
        sensorCode: activeNode,
        eventType: next ? "SMART_TRIGGER_ARMED" : "SMART_TRIGGER_DISARMED",
        details: next
          ? "Smart trigger was armed from the EWS module."
          : "Smart trigger was disarmed from the EWS module.",
        createdBy: actor,
      });

      await queueEwsCommand({
        targetSensorCode: activeNode,
        commandType: next ? "ARM_SMART_TRIGGER" : "DISARM_SMART_TRIGGER",
        createdBy: actor,
        notes: "Queued from EWS web module.",
      });

      if (arduinoConnected) {
        if (next) {
          await sendArduinoCommand("AUTO_MODE");
          setArduinoStatus("FIELD CONTROL: AUTO_MODE SENT");
        } else {
          await sendArduinoCommand("SPEAKER_OFF");
          setArduinoStatus("FIELD CONTROL: SIREN_OFF SENT");
        }
      }

      await loadAll();
      pushLocalStatus(
        next
          ? "SMART TRIGGER ARMED AND SAVED TO SYSTEM."
          : "SMART TRIGGER DISARMED AND SAVED TO SYSTEM."
      );
    } catch (error) {
      console.error("Failed to toggle smart trigger:", error);
      pushLocalStatus("FAILED TO UPDATE SMART TRIGGER.");
    } finally {
      setBusyKey("");
    }
  };

  const handleToggleMonitor = async (sensorCode, currentValue) => {
    if (!canUpdate) return;

    setBusyKey(`monitor-${sensorCode}`);

    try {
      const next = !currentValue;

      await saveEwsSensorControl(sensorCode, { monitor_enabled: next }, actor);

      await logEwsEvent({
        source: "EWS_UI",
        sensorCode,
        eventType: next ? "MONITOR_ENABLED" : "MONITOR_DISABLED",
        details: next
          ? `${sensorCode} monitoring was enabled.`
          : `${sensorCode} monitoring was disabled.`,
        createdBy: actor,
      });

      if (sensorCode === activeNode && arduinoConnected) {
        if (!next) {
          await sendArduinoCommand("SPEAKER_OFF");
          setArduinoStatus(`FIELD CONTROL: ${sensorCode} MONITOR DISABLED`);
        } else if (smartTriggerArmed && activeNodeRow?.warning_enabled) {
          await sendArduinoCommand("AUTO_MODE");
          setArduinoStatus(`FIELD CONTROL: ${sensorCode} MONITOR ENABLED`);
        }
      }

      await loadAll();
      pushLocalStatus(
        next
          ? `${sensorCode} MONITORING ENABLED AND SAVED TO SYSTEM.`
          : `${sensorCode} MONITORING DISABLED AND SAVED TO SYSTEM.`
      );
    } catch (error) {
      console.error("Failed to toggle sensor monitor:", error);
      pushLocalStatus(`FAILED TO UPDATE ${sensorCode} MONITORING.`);
    } finally {
      setBusyKey("");
    }
  };

  const handleToggleWarning = async (sensorCode, currentValue) => {
    if (!canUpdate) return;

    setBusyKey(`warning-${sensorCode}`);

    try {
      const next = !currentValue;

      await saveEwsSensorControl(sensorCode, { warning_enabled: next }, actor);

      await logEwsEvent({
        source: "EWS_UI",
        sensorCode,
        eventType: next ? "WARNING_ENABLED" : "WARNING_DISABLED",
        details: next
          ? `${sensorCode} warning response was enabled.`
          : `${sensorCode} warning response was disabled.`,
        createdBy: actor,
      });

      if (sensorCode === activeNode && arduinoConnected) {
        if (!next) {
          await sendArduinoCommand("SPEAKER_OFF");
          setArduinoStatus(`FIELD CONTROL: ${sensorCode} WARNING DISABLED`);
        } else if (smartTriggerArmed && activeNodeRow?.monitor_enabled) {
          await sendArduinoCommand("AUTO_MODE");
          setArduinoStatus(`FIELD CONTROL: ${sensorCode} WARNING ENABLED`);
        }
      }

      await loadAll();
      pushLocalStatus(
        next
          ? `${sensorCode} WARNING RESPONSE ENABLED AND SAVED TO SYSTEM.`
          : `${sensorCode} WARNING RESPONSE DISABLED AND SAVED TO SYSTEM.`
      );
    } catch (error) {
      console.error("Failed to toggle warning response:", error);
      pushLocalStatus(`FAILED TO UPDATE ${sensorCode} WARNING RESPONSE.`);
    } finally {
      setBusyKey("");
    }
  };

  const handleManualOn = async () => {
    if (!canUpdate) return;

    setBusyKey("MANUAL_ON");
    try {
      await sendArduinoCommand("SPEAKER_ON");
      setArduinoStatus("FIELD CONTROL: SIREN_ON SENT");
      setSystemStatus("MANUAL WARNING ON SENT TO FIELD CONTROL.");

      logEwsEvent({
        source: "EWS_UI",
        sensorCode: activeNode,
        eventType: "MANUAL_WARNING_ON",
        details:
          "Manual warning on was sent directly to the field control device via USB serial.",
        createdBy: actor,
      }).catch((error) => console.error("Failed to log manual on:", error));

      await loadAll();
    } catch (error) {
      console.error("Manual on failed:", error);
      setSystemStatus(`FAILED TO SEND MANUAL ON: ${error.message}`);
    } finally {
      setBusyKey("");
    }
  };

  const handleManualOff = async () => {
    if (!canUpdate) return;

    setBusyKey("MANUAL_OFF");
    try {
      await sendArduinoCommand("SPEAKER_OFF");
      setArduinoStatus("FIELD CONTROL: SIREN_OFF SENT");
      setSystemStatus("MANUAL WARNING OFF SENT TO FIELD CONTROL.");

      logEwsEvent({
        source: "EWS_UI",
        sensorCode: activeNode,
        eventType: "MANUAL_WARNING_OFF",
        details:
          "Manual warning off was sent directly to the field control device via USB serial.",
        createdBy: actor,
      }).catch((error) => console.error("Failed to log manual off:", error));

      await loadAll();
    } catch (error) {
      console.error("Manual off failed:", error);
      setSystemStatus(`FAILED TO SEND MANUAL OFF: ${error.message}`);
    } finally {
      setBusyKey("");
    }
  };

  const handleManualTest = async () => {
    if (!canUpdate) return;

    setBusyKey("MANUAL_TEST");
    try {
      await sendArduinoCommand("MANUAL_TEST");
      setArduinoStatus("FIELD CONTROL: MANUAL_TEST SENT");
      setSystemStatus("MANUAL TEST SENT TO FIELD CONTROL.");

      logEwsEvent({
        source: "EWS_UI",
        sensorCode: activeNode,
        eventType: "MANUAL_TEST_USB",
        details:
          "Manual test was sent directly to the field control device via USB serial.",
        createdBy: actor,
      }).catch((error) => console.error("Failed to log manual test:", error));

      await loadAll();
    } catch (error) {
      console.error("Manual test failed:", error);
      setSystemStatus(`FAILED TO SEND MANUAL TEST: ${error.message}`);
    } finally {
      setBusyKey("");
    }
  };

  const handleAutoMode = async () => {
    if (!canUpdate) return;

    setBusyKey("AUTO_MODE");
    try {
      await sendArduinoCommand("AUTO_MODE");
      setArduinoStatus("FIELD CONTROL: AUTO_MODE SENT");
      setSystemStatus("AUTO MODE RESTORED ON FIELD CONTROL.");

      logEwsEvent({
        source: "EWS_UI",
        sensorCode: activeNode,
        eventType: "AUTO_MODE_USB",
        details:
          "Auto mode was restored on the field control device via USB serial.",
        createdBy: actor,
      }).catch((error) => console.error("Failed to log auto mode:", error));

      await loadAll();
    } catch (error) {
      console.error("Auto mode failed:", error);
      setSystemStatus(`FAILED TO RESTORE AUTO MODE: ${error.message}`);
    } finally {
      setBusyKey("");
    }
  };

  const currentPageIndex = PAGE_OPTIONS.findIndex(
    (page) => page.key === currentPage
  );

  const goToPrevPage = () => {
    if (currentPageIndex <= 0) return;
    setCurrentPage(PAGE_OPTIONS[currentPageIndex - 1].key);
  };

  const goToNextPage = () => {
    if (currentPageIndex >= PAGE_OPTIONS.length - 1) return;
    setCurrentPage(PAGE_OPTIONS[currentPageIndex + 1].key);
  };

  const renderOverviewPage = () => (
    <div className="space-y-4 min-w-0">
      <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-4 min-w-0">
        <div className="min-w-0 bg-black/80 border border-gray-800 p-4 rounded-sm">
          <div className="text-xs text-gray-500 mb-1">SENSOR NETWORK</div>
          <div className="text-2xl text-white font-mono break-words">
            {stats.online}/{stats.total}
            <span className="text-xs text-cyan-400 ml-2">ONLINE</span>
          </div>
          <div className="text-[11px] text-gray-500 mt-1">
            Offline: {stats.offline}
          </div>
          <div className="w-full h-1 bg-gray-800 mt-2">
            <div
              className="h-full bg-cyan-500"
              style={{
                width: `${
                  stats.total > 0
                    ? Math.round((stats.online / stats.total) * 100)
                    : 0
                }%`,
              }}
            />
          </div>
        </div>

        <div className="min-w-0 bg-black/80 border border-gray-800 p-4 rounded-sm">
          <div className="text-xs text-gray-500 mb-1">HIGHEST LIVE ALERT</div>
          <div className="text-2xl text-white font-mono break-words">
            {highestStyle.label}
          </div>
          <div className={`text-xs mt-1 ${highestStyle.text}`}>
            {stats.alerting} SENSOR{stats.alerting === 1 ? "" : "S"} ALERTING
          </div>
          <div className="text-[11px] text-gray-500 mt-1 break-words">
            Last sensor update: {formatDateTime(stats.latestUpdatedAt)}
          </div>
          <div className="w-full h-1 bg-gray-800 mt-2">
            <div
              className={`h-full ${highestStyle.bar}`}
              style={{ width: `${highestStyle.percent}%` }}
            />
          </div>
        </div>

        <div className="min-w-0 bg-black/80 border border-gray-800 p-4 rounded-sm">
          <div className="text-xs text-gray-500 mb-1">ACTIVE WARNING NODE</div>
          <div className="text-2xl text-white font-mono break-words">
            {activeNode}
            <span className={`text-xs ml-2 ${activeNodeStyle.text}`}>
              {activeNodeStyle.label}
            </span>
          </div>
          <div className="text-[11px] text-gray-500 mt-1">
            Field siren control point
          </div>
          <div className="w-full h-1 bg-gray-800 mt-2">
            <div
              className={`h-full ${activeNodeStyle.bar}`}
              style={{ width: `${activeNodeStyle.percent}%` }}
            />
          </div>
        </div>

        <div className="min-w-0 bg-black/80 border border-gray-800 p-4 rounded-sm">
          <div className="text-xs text-gray-500 mb-1">SMART TRIGGER</div>
          <div className="text-2xl text-white font-mono break-words">
            {smartTriggerArmed ? "ARMED" : "DISARMED"}
          </div>
          <div
            className={`text-xs mt-1 ${
              speakerExpectedActive ? "text-red-400" : "text-gray-400"
            }`}
          >
            {speakerExpectedActive ? "AUTO WARNING ACTIVE" : "STANDBY"}
          </div>
          <div className="text-[11px] text-gray-500 mt-1">
            Saved in runtime configuration
          </div>
          <div className="w-full h-1 bg-gray-800 mt-2">
            <div
              className={`h-full ${
                smartTriggerArmed ? "bg-green-500" : "bg-gray-500"
              }`}
              style={{ width: smartTriggerArmed ? "100%" : "25%" }}
            />
          </div>
        </div>
      </div>

      <div className="border border-red-900/30 bg-red-900/10 p-4 rounded-sm">
        <div className="text-red-500 text-xs font-bold mb-2 tracking-widest">
          LIVE SYSTEM STATUS
        </div>
        <div className="font-mono text-xs text-gray-200 bg-black/40 border border-gray-800 px-3 py-3 rounded break-words">
          {loading ? "LOADING EARLY WARNING SYSTEM..." : systemStatus}
        </div>
      </div>
    </div>
  );

  const renderSensorsPage = () => (
    <div className="border border-gray-800 bg-black/70 p-4 rounded-sm min-w-0">
      <div className="text-cyan-400 text-xs font-bold mb-3 tracking-widest border-b border-gray-800 pb-2">
        EARLY WARNING SENSOR NETWORK
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-3 min-w-0">
        {sensorRows.map((sensor) => {
          const level = normalizeLevel(sensor.alert_level, sensor.is_online);
          const style = LEVEL_STYLES[level] || LEVEL_STYLES.offline;
          const isActiveNode = sensor.sensor_code === activeNode;

          return (
            <div
              key={sensor.sensor_code}
              className={`min-w-0 border ${style.border} ${style.bg} p-3 rounded-sm`}
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="min-w-0">
                  <div className="text-sm text-white font-bold break-words">
                    {sensor.sensor_code}
                  </div>
                  <div className="text-[11px] text-gray-500 break-words">
                    {sensor.barangay || "N/A"}
                  </div>
                </div>

                {isActiveNode && (
                  <span className="text-[10px] px-2 py-1 border border-red-800 text-red-300 bg-red-900/20 shrink-0">
                    ACTIVE NODE
                  </span>
                )}
              </div>

              <div className={`text-lg font-mono ${style.text}`}>
                {style.label}
              </div>

              <div className="text-[11px] text-gray-400 mt-2 space-y-1 break-words">
                <div>Online: {sensor.is_online ? "YES" : "NO"}</div>
                <div>Distance: {sensor.distance_cm ?? "N/A"}</div>
                <div>Rise: {sensor.rise_cm ?? "N/A"}</div>
                <div>Level %: {sensor.level_percent ?? 0}%</div>
                <div>Updated: {formatDateTime(sensor.updated_at)}</div>
                <div>
                  Monitor:{" "}
                  <span
                    className={
                      sensor.monitor_enabled
                        ? "text-green-400"
                        : "text-gray-400"
                    }
                  >
                    {sensor.monitor_enabled ? "ENABLED" : "DISABLED"}
                  </span>
                </div>
                <div>
                  Warning Response:{" "}
                  <span
                    className={
                      sensor.warning_enabled ? "text-red-400" : "text-gray-400"
                    }
                  >
                    {sensor.warning_enabled ? "ENABLED" : "DISABLED"}
                  </span>
                </div>
              </div>

              <div className="w-full h-1 bg-gray-800 mt-3">
                <div
                  className={`h-full ${style.bar}`}
                  style={{ width: `${style.percent}%` }}
                />
              </div>

              <div className="grid grid-cols-1 gap-2 mt-3">
                <button
                  onClick={() =>
                    handleToggleMonitor(
                      sensor.sensor_code,
                      sensor.monitor_enabled
                    )
                  }
                  disabled={
                    !canUpdate || busyKey === `monitor-${sensor.sensor_code}`
                  }
                  className={`py-2 text-[11px] font-bold border transition-all ${
                    sensor.monitor_enabled
                      ? "border-yellow-800 bg-yellow-900/20 text-yellow-300 hover:bg-yellow-900/40"
                      : "border-green-800 bg-green-900/20 text-green-300 hover:bg-green-900/40"
                  } disabled:opacity-60`}
                >
                  {sensor.monitor_enabled
                    ? "DISABLE MONITOR"
                    : "ENABLE MONITOR"}
                </button>

                {isActiveNode && (
                  <button
                    onClick={() =>
                      handleToggleWarning(
                        sensor.sensor_code,
                        sensor.warning_enabled
                      )
                    }
                    disabled={
                      !canUpdate || busyKey === `warning-${sensor.sensor_code}`
                    }
                    className={`py-2 text-[11px] font-bold border transition-all ${
                      sensor.warning_enabled
                        ? "border-red-800 bg-red-900/20 text-red-300 hover:bg-red-900/40"
                        : "border-blue-800 bg-blue-900/20 text-blue-300 hover:bg-blue-900/40"
                    } disabled:opacity-60`}
                  >
                    {sensor.warning_enabled
                      ? "DISABLE WARNING RESPONSE"
                      : "ENABLE WARNING RESPONSE"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderFieldControlPage = () => (
    <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4 min-w-0">
      <div className="min-w-0 border border-gray-800 bg-black/70 p-4 rounded-sm">
        <div className="text-cyan-400 text-xs font-bold mb-3 tracking-widest border-b border-gray-800 pb-2">
          FIELD CONTROL LINK
        </div>

        <div className="text-xs text-gray-300 mb-3 break-words">
          {serialSupported
            ? arduinoStatus
            : "WEB SERIAL IS NOT SUPPORTED IN THIS BROWSER."}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            onClick={handleConnectArduino}
            disabled={!canUpdate || !serialSupported || arduinoConnected}
            className="py-3 text-xs font-bold border border-green-800 bg-green-900/20 text-green-300 hover:bg-green-900/40 transition-all disabled:opacity-60"
          >
            CONNECT LINK
          </button>

          <button
            onClick={handleDisconnectArduino}
            disabled={!canUpdate || !arduinoConnected}
            className="py-3 text-xs font-bold border border-gray-700 bg-gray-900/40 text-gray-300 hover:bg-gray-900/70 transition-all disabled:opacity-60"
          >
            DISCONNECT
          </button>

          <button
            onClick={handleManualOn}
            disabled={
              !canUpdate || !arduinoConnected || busyKey === "MANUAL_ON"
            }
            className="py-3 text-xs font-bold border border-red-800 bg-red-900/20 text-red-300 hover:bg-red-900/40 transition-all disabled:opacity-60"
          >
            MANUAL WARNING ON
          </button>

          <button
            onClick={handleManualOff}
            disabled={
              !canUpdate || !arduinoConnected || busyKey === "MANUAL_OFF"
            }
            className="py-3 text-xs font-bold border border-orange-800 bg-orange-900/20 text-orange-300 hover:bg-orange-900/40 transition-all disabled:opacity-60"
          >
            MANUAL WARNING OFF
          </button>

          <button
            onClick={handleManualTest}
            disabled={
              !canUpdate || !arduinoConnected || busyKey === "MANUAL_TEST"
            }
            className="py-3 text-xs font-bold border border-yellow-800 bg-yellow-900/20 text-yellow-300 hover:bg-yellow-900/40 transition-all disabled:opacity-60"
          >
            TEST FIELD SIREN
          </button>

          <button
            onClick={handleAutoMode}
            disabled={
              !canUpdate || !arduinoConnected || busyKey === "AUTO_MODE"
            }
            className="py-3 text-xs font-bold border border-blue-800 bg-blue-900/20 text-blue-300 hover:bg-blue-900/40 transition-all disabled:opacity-60"
          >
            RESTORE AUTO MODE
          </button>
        </div>

        <div className="mt-3 text-[11px] text-gray-500">
          Use only one browser tab connected to the field control serial link at
          a time.
        </div>
      </div>

      <div className="min-w-0 border border-gray-800 bg-black/70 p-4 rounded-sm">
        <div className="text-yellow-400 text-xs font-bold mb-3 tracking-widest border-b border-gray-800 pb-2">
          {activeNode} WARNING NODE STATUS
        </div>

        <div
          className={`border ${activeNodeStyle.border} ${activeNodeStyle.bg} p-3 rounded-sm mb-3`}
        >
          <div className="text-[11px] text-gray-500 mb-1">
            CURRENT NODE STATUS
          </div>
          <div className="text-xl font-mono text-white break-words">
            {activeNode}
            <span className={`text-xs ml-2 ${activeNodeStyle.text}`}>
              {activeNodeStyle.label}
            </span>
          </div>
          <div className="text-[11px] text-gray-400 mt-2">
            Field siren expected:{" "}
            <span
              className={
                speakerExpectedActive ? "text-red-400" : "text-gray-300"
              }
            >
              {speakerExpectedActive ? "ACTIVE" : "SILENT"}
            </span>
          </div>
          <div className="text-[11px] text-gray-400">
            Smart trigger:{" "}
            <span
              className={smartTriggerArmed ? "text-green-400" : "text-gray-300"}
            >
              {smartTriggerArmed ? "ARMED" : "DISARMED"}
            </span>
          </div>
          <div className="text-[11px] text-gray-400 break-words">
            Last update: {formatDateTime(activeNodeRow?.updated_at)}
          </div>
        </div>

        <div className="space-y-2">
          <button
            onClick={handleToggleSmartTrigger}
            disabled={!canUpdate || busyKey === "smart-trigger"}
            className={`w-full py-3 text-xs font-bold border transition-all ${
              smartTriggerArmed
                ? "bg-green-900/30 border-green-800 text-green-300 hover:bg-green-900/50"
                : "bg-gray-900/50 border-gray-700 text-gray-300 hover:bg-gray-900/70"
            } disabled:opacity-60`}
          >
            {smartTriggerArmed ? "DISARM SMART TRIGGER" : "ARM SMART TRIGGER"}
          </button>
        </div>

        <div className="mt-3 text-[11px] text-gray-500">
          Smart trigger is saved in the system database and, when the field
          control link is connected, this panel also syncs siren behavior
          through USB commands.
        </div>
      </div>
    </div>
  );

  const renderLogsPage = () => (
    <div className="border border-gray-800 bg-black/70 p-4 rounded-sm min-w-0">
      <div className="text-purple-400 text-xs font-bold mb-3 tracking-widest border-b border-gray-800 pb-2">
        EVENT LOG
      </div>

      <div className="space-y-2">
        {commandLog.length === 0 && (
          <div className="text-[11px] text-gray-500">No EWS events yet.</div>
        )}

        {commandLog.map((item) => (
          <div
            key={item.id}
            className="border border-gray-800 bg-black/60 px-3 py-2 rounded-sm min-w-0"
          >
            <div className="text-[10px] text-gray-500 font-mono break-words">
              {formatDateTime(item.created_at)}
            </div>
            <div className="text-[11px] text-gray-300 break-words">
              {item.event_type}
            </div>
            <div className="text-[11px] text-gray-400 break-words">
              {item.details}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderCurrentPage = () => {
    if (currentPage === "OVERVIEW") return renderOverviewPage();
    if (currentPage === "SENSORS") return renderSensorsPage();
    if (currentPage === "FIELD_CONTROL") return renderFieldControlPage();
    if (currentPage === "LOGS") return renderLogsPage();
    return renderOverviewPage();
  };

  return (
    <div className="w-full h-full min-h-0 flex flex-col overflow-hidden px-3 sm:px-4 lg:px-5 py-3 sm:py-4">
      <div className="shrink-0 mb-3">
        <h2 className="text-lg sm:text-xl font-bold text-red-500 border-b border-red-900/50 pb-2 break-words">
          EARLY WARNING OPERATIONS PANEL
        </h2>
      </div>

      {!canUpdate && (
        <div className="mb-3 text-[11px] text-yellow-500 border border-yellow-900 bg-yellow-900/10 px-3 py-2 shrink-0 rounded-sm">
          Your role can view EWS data but cannot control sensors or send field
          control commands.
        </div>
      )}

      <div className="mb-3 flex flex-wrap gap-2 shrink-0">
        {PAGE_OPTIONS.map((page) => (
          <button
            key={page.key}
            onClick={() => setCurrentPage(page.key)}
            className={`px-3 sm:px-4 py-2 text-[11px] sm:text-xs font-bold border transition-all ${
              currentPage === page.key
                ? "border-red-700 bg-red-900/30 text-red-300"
                : "border-gray-800 bg-black/60 text-gray-300 hover:bg-gray-900/70"
            }`}
          >
            {page.label}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden pr-1 pb-24 space-y-4">
        {renderCurrentPage()}

        <div className="border-t border-gray-800 pt-3 flex items-center justify-between gap-3">
          <button
            onClick={goToPrevPage}
            disabled={currentPageIndex === 0}
            className="px-4 py-2 text-xs font-bold border border-gray-700 text-gray-300 hover:bg-gray-900/70 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            PREV
          </button>

          <div className="text-center min-w-0">
            <div className="text-[10px] text-red-400 font-bold tracking-widest break-words">
              {PAGE_OPTIONS[currentPageIndex]?.label || "Overview"}
            </div>
            <div className="text-[10px] text-gray-500 mt-1">
              PAGE {currentPageIndex + 1} OF {PAGE_OPTIONS.length}
            </div>
          </div>

          <button
            onClick={goToNextPage}
            disabled={currentPageIndex === PAGE_OPTIONS.length - 1}
            className="px-4 py-2 text-xs font-bold border border-gray-700 text-gray-300 hover:bg-gray-900/70 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            NEXT
          </button>
        </div>
      </div>
    </div>
  );
}
