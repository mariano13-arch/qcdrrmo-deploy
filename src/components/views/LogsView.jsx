import { useMemo, useState } from "react";

function detectSource(report) {
  const raw = String(report.rawDescription || report.description || "")
    .trim()
    .toUpperCase();

  if (raw.startsWith("[BRGY]")) return "BARANGAY";
  return "MOBILE_APP";
}

export default function LogsView({
  incidents = [],
  onVerifyIncident,
  onFalseAlarmIncident,
  canUpdate = false,
}) {
  const [input, setInput] = useState("");
  const [manualLogs, setManualLogs] = useState([]);
  const [processingKey, setProcessingKey] = useState("");
  const [actionError, setActionError] = useState("");

  const pendingReports = useMemo(
    () =>
      incidents.filter(
        (incident) =>
          incident.status === "PENDING_VERIFICATION" ||
          incident.status === "REPORTED"
      ),
    [incidents]
  );

  const pendingBarangayReports = useMemo(
    () =>
      pendingReports.filter((report) => detectSource(report) === "BARANGAY"),
    [pendingReports]
  );

  const pendingMobileReports = useMemo(
    () =>
      pendingReports.filter((report) => detectSource(report) !== "BARANGAY"),
    [pendingReports]
  );

  const integratedIncidentLogs = useMemo(
    () =>
      incidents
        .filter(
          (incident) =>
            incident.status === "VERIFIED" ||
            incident.status === "FALSE_ALARM" ||
            incident.status === "RESOLVED"
        )
        .map((incident) => ({
          time: incident.reported_at
            ? new Date(incident.reported_at).toLocaleTimeString([], {
                hour12: false,
              })
            : "--:--:--",
          type:
            detectSource(incident) === "BARANGAY"
              ? "BRGY_INCIDENT"
              : "MOBILE_INCIDENT",
          msg: `${incident.id} | ${incident.type} | ${incident.status} | ${incident.description}`,
        })),
    [incidents]
  );

  const systemLogs = useMemo(
    () => [...manualLogs, ...integratedIncidentLogs],
    [manualLogs, integratedIncidentLogs]
  );

  const handleVerify = async (report) => {
    const recordId = report.dbId ?? report.rawId ?? null;

    if (!onVerifyIncident) {
      setActionError("Verify handler is missing.");
      return;
    }

    if (!canUpdate) {
      setActionError("Your account has no permission to verify incidents.");
      return;
    }

    if (!recordId) {
      setActionError(`Missing database id for ${report.id}.`);
      return;
    }

    try {
      setActionError("");
      setProcessingKey(`verify-${recordId}`);
      await onVerifyIncident(recordId);
    } catch (error) {
      console.error("Verify incident failed:", error);
      setActionError(error.message || "Failed to verify incident.");
    } finally {
      setProcessingKey("");
    }
  };

  const handleFalseAlarm = async (report) => {
    const recordId = report.dbId ?? report.rawId ?? null;

    if (!onFalseAlarmIncident) {
      setActionError("False alarm handler is missing.");
      return;
    }

    if (!canUpdate) {
      setActionError("Your account has no permission to modify incidents.");
      return;
    }

    if (!recordId) {
      setActionError(`Missing database id for ${report.id}.`);
      return;
    }

    try {
      setActionError("");
      setProcessingKey(`false-${recordId}`);
      await onFalseAlarmIncident(recordId);
    } catch (error) {
      console.error("False alarm update failed:", error);
      setActionError(
        error.message || "Failed to mark incident as false alarm."
      );
    } finally {
      setProcessingKey("");
    }
  };

  const addLog = (e) => {
    e.preventDefault();
    if (!input) return;

    const now = new Date();
    const timeStr = `${now.getHours().toString().padStart(2, "0")}:${now
      .getMinutes()
      .toString()
      .padStart(2, "0")}`;

    setManualLogs((prev) => [
      { time: timeStr, type: "MANUAL_ENTRY", msg: input },
      ...prev,
    ]);
    setInput("");
  };

  const getColorByType = (type) => {
    if (type === "AI_ENGINE") return "text-purple-400";
    if (type === "CROSS_DEPT") return "text-blue-400";
    if (type === "IOT_NET") return "text-green-400";
    if (type === "EOC_CMD") return "text-yellow-400";
    if (type === "SYS_VAL") return "text-cyan-400";
    if (type === "INCIDENT") return "text-orange-400";
    if (type === "BRGY_INCIDENT") return "text-cyan-400";
    if (type === "MOBILE_INCIDENT") return "text-orange-400";
    return "text-gray-400";
  };

  const getStatusColor = (status) => {
    if (status === "PENDING_VERIFICATION" || status === "REPORTED") {
      return "text-yellow-500";
    }
    if (status === "VERIFIED") {
      return "text-green-400";
    }
    if (status === "FALSE_ALARM") {
      return "text-red-400";
    }
    if (status === "RESOLVED") {
      return "text-cyan-400";
    }
    return "text-gray-400";
  };

  const renderPendingCard = (report, label, toneClass) => {
    const recordId = report.dbId ?? report.rawId ?? null;
    const verifyBusy = processingKey === `verify-${recordId}`;
    const falseBusy = processingKey === `false-${recordId}`;

    return (
      <div
        key={`${label}-${report.id}-${recordId ?? "noid"}`}
        className="bg-black/80 border border-orange-900/50 p-3 relative flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-gray-900/80 transition-colors"
      >
        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="text-xs font-bold text-orange-400">
              {report.id} | Brgy. {report.brgy}
            </div>
            <span
              className={`text-[9px] font-bold px-2 py-0.5 border ${toneClass}`}
            >
              {label}
            </span>
          </div>

          <div className="text-sm text-gray-300">"{report.description}"</div>

          <div className="text-[10px] text-gray-500 font-mono mt-1">
            TYPE: {report.type} | SEVERITY: {report.severity}
          </div>

          <div className="text-[9px] text-gray-500 font-mono mt-1">
            DB ID: {recordId ?? "MISSING"} | LAT: {report.lat} | LNG:{" "}
            {report.lng}
          </div>

          <div
            className={`text-[9px] font-mono mt-1 ${getStatusColor(
              report.status
            )}`}
          >
            STATUS: {report.status}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={() => handleVerify(report)}
            disabled={!canUpdate || !recordId || verifyBusy || falseBusy}
            className="bg-green-900/30 hover:bg-green-900/60 border border-green-800 text-green-400 text-[10px] font-bold px-3 py-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {verifyBusy ? "VERIFYING..." : "VERIFY"}
          </button>

          <button
            onClick={() => handleFalseAlarm(report)}
            disabled={!canUpdate || !recordId || verifyBusy || falseBusy}
            className="bg-red-900/30 hover:bg-red-900/60 border border-red-800 text-red-400 text-[10px] font-bold px-3 py-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {falseBusy ? "UPDATING..." : "FALSE ALARM"}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full h-full p-6 flex flex-col overflow-hidden">
      <h2 className="text-xl font-bold text-gray-400 mb-4 border-b border-gray-800 pb-2 flex-shrink-0">
        INCIDENT VERIFICATION & SYSTEM LOGS
      </h2>

      {!canUpdate && (
        <div className="mb-2 text-[10px] text-yellow-500 border border-yellow-900 bg-yellow-900/10 px-3 py-2">
          Your role can view logs but cannot verify or modify incidents.
        </div>
      )}

      {actionError && (
        <div className="mb-3 text-[10px] text-red-400 border border-red-900 bg-red-950/20 px-3 py-2">
          {actionError}
        </div>
      )}

      <div className="mb-4 flex-shrink-0">
        <div className="text-xs text-cyan-400 font-bold mb-2 tracking-widest">
          PENDING BARANGAY REPORTS
        </div>

        <div className="space-y-2 max-h-40 overflow-y-auto pr-2">
          {pendingBarangayReports.length === 0 ? (
            <div className="text-center text-gray-600 text-xs p-4 bg-black/50 border border-gray-800">
              NO BARANGAY INCIDENTS WAITING FOR VERIFICATION
            </div>
          ) : (
            pendingBarangayReports.map((report) =>
              renderPendingCard(
                report,
                "BARANGAY",
                "border-cyan-800 bg-cyan-950/20 text-cyan-300"
              )
            )
          )}
        </div>
      </div>

      <div className="mb-4 flex-shrink-0">
        <div className="text-xs text-orange-500 font-bold mb-2 tracking-widest">
          PENDING CITIZEN REPORTS (VIA MOBILE APP)
        </div>

        <div className="space-y-2 max-h-40 overflow-y-auto pr-2">
          {pendingMobileReports.length === 0 ? (
            <div className="text-center text-gray-600 text-xs p-4 bg-black/50 border border-gray-800">
              NO MOBILE INCIDENTS WAITING FOR VERIFICATION
            </div>
          ) : (
            pendingMobileReports.map((report) =>
              renderPendingCard(
                report,
                "MOBILE APP",
                "border-orange-800 bg-orange-950/20 text-orange-300"
              )
            )
          )}
        </div>
      </div>

      <div className="text-xs text-gray-500 font-bold mb-2 tracking-widest border-t border-gray-800 pt-2 flex-shrink-0">
        INTEGRATED SYSTEM LOGS
      </div>

      <div className="flex-1 overflow-y-auto mb-4 border border-gray-800 bg-black/80 p-3 font-mono text-xs shadow-inner">
        {systemLogs.length === 0 ? (
          <div className="text-center text-gray-600 text-xs mt-10">
            NO SYSTEM LOGS YET
          </div>
        ) : (
          systemLogs.map((log, i) => (
            <div
              key={i}
              className="mb-2 border-b border-gray-800/50 pb-2 hover:bg-gray-900/50 transition-colors p-1 rounded"
            >
              <span className="text-gray-500 mr-3">[{log.time}]</span>
              <span className={`font-bold mr-3 ${getColorByType(log.type)}`}>
                [{log.type}]
              </span>
              <span className="text-gray-200">{log.msg}</span>
            </div>
          ))
        )}
      </div>

      <form onSubmit={addLog} className="flex gap-2 flex-shrink-0">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="INJECT MANUAL LOG..."
          className="flex-1 bg-black border border-gray-700 p-3 text-gray-300 text-xs focus:outline-none focus:border-gray-500"
        />
        <button
          type="submit"
          className="bg-gray-800 border border-gray-600 px-6 text-gray-300 text-xs font-bold hover:bg-gray-700 transition-colors"
        >
          SUBMIT
        </button>
      </form>
    </div>
  );
}
