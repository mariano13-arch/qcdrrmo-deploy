const items = [
  { id: "MAP", label: "MAP" },
  { id: "BRGY", label: "BRGY" },
  { id: "EVAC", label: "EVAC" },
  { id: "RELIEF", label: "RELIEF" },
  { id: "LOGS", label: "LOGS" },
  { id: "EWS", label: "EWS" },
  { id: "USERS", label: "USERS" },
  { id: "ACCESS", label: "ACCESS" },
];

export default function LeftSidebar({
  activeTab,
  setActiveTab,
  allowedModules = [],
}) {
  const visibleItems =
    allowedModules.length > 0
      ? items.filter((item) => allowedModules.includes(item.id))
      : items;

  return (
    <div className="w-20 bg-black/90 border-r border-gray-800 flex flex-col items-center py-6 gap-6">
      {visibleItems.map((item) => (
        <button
          key={item.id}
          onClick={() => setActiveTab(item.id)}
          className={`flex flex-col items-center justify-center w-14 h-14 border transition-all ${
            activeTab === item.id
              ? "border-gray-400 bg-gray-800 text-white shadow-[0_0_15px_rgba(255,255,255,0.1)]"
              : "border-gray-800 text-gray-400 hover:text-white hover:border-gray-600"
          }`}
        >
          <span className="text-[9px] font-bold">{item.label}</span>
        </button>
      ))}
    </div>
  );
}
