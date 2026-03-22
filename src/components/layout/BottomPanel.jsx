export default function BottomPanel({ incidents = [] }) {
  const verifiedIncidents = incidents.filter(
    (incident) => incident.status === "VERIFIED"
  );

  const riskZoneNames = [
    "Payatas",
    "Batasan Hills",
    "Commonwealth",
    "Holy Spirit",
    "Bagong Silangan",
  ];

  const riskOrigins = riskZoneNames.map((name) => {
    const count = verifiedIncidents.filter(
      (incident) => (incident.brgy || "").toLowerCase() === name.toLowerCase()
    ).length;

    return {
      name,
      count,
      flag: "🇵🇭",
    };
  });

  const incidentTypes = [
    {
      name: "FLOOD",
      count: verifiedIncidents.filter((i) => i.type === "FLOOD").length,
      color: "text-blue-400",
    },
    {
      name: "FIRE",
      count: verifiedIncidents.filter((i) => i.type === "FIRE").length,
      color: "text-orange-400",
    },
    {
      name: "MEDICAL",
      count: verifiedIncidents.filter((i) => i.type === "MEDICAL").length,
      color: "text-red-400",
    },
    {
      name: "TRAFFIC",
      count: verifiedIncidents.filter((i) => i.type === "TRAFFIC").length,
      color: "text-yellow-400",
    },
  ];

  const formatTime = (value) => {
    if (!value) return "--:--";
    return new Date(value).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  };

  const shortenSeverity = (severity) => {
    if (severity === "CRITICAL") return "CRIT";
    if (severity === "HIGH") return "HIGH";
    if (severity === "MEDIUM") return "MED";
    return severity || "UNK";
  };

  const liveFeed = verifiedIncidents
    .slice()
    .sort((a, b) => {
      const aTime = new Date(a.reported_at || 0).getTime();
      const bTime = new Date(b.reported_at || 0).getTime();
      return bTime - aTime;
    })
    .map((incident) => ({
      time: formatTime(incident.reported_at),
      source: "VERIFIED",
      location: incident.brgy || "Unknown",
      type: incident.type || "UNKNOWN",
      sev: shortenSeverity(incident.severity),
    }));

  return (
    <div className="h-64 bg-[#0a0a0a] border-t border-gray-800 grid grid-cols-1 md:grid-cols-4 gap-0 text-[10px] font-mono select-none relative shadow-[0_-5px_20px_rgba(0,0,0,0.5)]">
      <div className="border-r border-gray-800 p-4 flex flex-col">
        <h3 className="text-gray-400 font-bold mb-3 tracking-widest flex justify-between">
          <span>RISK ZONES (BARANGAYS)</span>
          <span className="w-2 h-2 bg-gray-500 rounded-full"></span>
        </h3>

        <div className="space-y-2 overflow-y-auto flex-1">
          {riskOrigins.map((r, i) => (
            <div
              key={i}
              className="flex justify-between items-center text-gray-400 hover:bg-gray-800/50 p-1 rounded cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2">
                <span className="opacity-70">{r.flag}</span>
                <span>{r.name}</span>
              </div>
              <span className="text-gray-200 font-bold bg-gray-800 px-1 rounded">
                {r.count}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="border-r border-gray-800 p-4 flex flex-col">
        <h3 className="text-gray-400 font-bold mb-3 tracking-widest">
          INCIDENT TYPES
        </h3>

        <div className="space-y-2 flex-1">
          {incidentTypes.map((t, i) => (
            <div
              key={i}
              className="flex justify-between items-center group cursor-pointer hover:bg-gray-800/50 p-1 rounded transition-colors"
            >
              <div className="flex items-center gap-2">
                <div
                  className={`w-1 h-3 ${t.color.replace(
                    "text-",
                    "bg-"
                  )} group-hover:h-4 transition-all duration-300`}
                ></div>
                <span className="text-gray-400 group-hover:text-white transition-colors">
                  {t.name}
                </span>
              </div>
              <span className={`font-bold ${t.color}`}>{t.count}</span>
            </div>
          ))}
        </div>

        <div className="mt-2 pt-2 border-t border-gray-800">
          <div className="text-xs text-gray-600 mb-1">CITY TOTAL ALERTS</div>
          <div className="text-xl font-bold text-white tracking-widest">
            {verifiedIncidents.length}
          </div>
        </div>
      </div>

      <div className="col-span-1 md:col-span-2 p-4 flex flex-col bg-gray-900/20">
        <h3 className="text-gray-400 font-bold mb-3 tracking-widest flex items-center gap-2">
          <div className="w-2 h-2 bg-red-500 rounded-full"></div>
          LIVE INCIDENT LOG
        </h3>

        <div className="flex-1 overflow-y-auto space-y-1 pr-1">
          <div className="grid grid-cols-5 text-gray-500 font-bold mb-2 px-2 border-b border-gray-800 pb-1 text-[9px]">
            <span>TIME</span>
            <span>SOURCE</span>
            <span>LOCATION</span>
            <span>TYPE</span>
            <span className="text-right">SEV</span>
          </div>

          {liveFeed.length === 0 ? (
            <div className="text-center text-gray-600 text-[10px] mt-8">
              NO VERIFIED INCIDENTS
            </div>
          ) : (
            liveFeed.map((row, i) => (
              <div
                key={i}
                className="grid grid-cols-5 text-gray-300 hover:bg-gray-800/50 p-1 px-2 rounded transition-colors cursor-pointer text-[9px] items-center border-b border-gray-800/30"
              >
                <span className="opacity-70 font-mono">{row.time}</span>
                <span className="text-gray-400 truncate">{row.source}</span>
                <span className="truncate text-white/80">{row.location}</span>
                <span
                  className={
                    row.sev === "CRIT"
                      ? "text-red-400 font-bold"
                      : row.sev === "HIGH"
                      ? "text-orange-400"
                      : row.sev === "MED"
                      ? "text-yellow-400"
                      : "text-gray-300"
                  }
                >
                  {row.type}
                </span>
                <span
                  className={`text-right font-bold ${
                    row.sev === "CRIT"
                      ? "text-red-500"
                      : row.sev === "HIGH"
                      ? "text-orange-500"
                      : row.sev === "MED"
                      ? "text-yellow-500"
                      : "text-green-500"
                  }`}
                >
                  {row.sev}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
