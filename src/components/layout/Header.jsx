import { useEffect, useRef, useState } from "react";
import { supabase } from "../../services/supabase";

export default function Header({
  showRoutes,
  setShowRoutes,
  showEvacCenters,
  setShowEvacCenters,
  showWeather,
  setShowWeather,
  showIncidents,
  setShowIncidents,
  showSensors,
  setShowSensors,
  showResponders,
  setShowResponders,
  showMask,
  setShowMask,
  isBottomPanelOpen,
  setIsBottomPanelOpen,
  isRightSidebarOpen,
  setIsRightSidebarOpen,
  isLeftSidebarOpen,
  setIsLeftSidebarOpen,
  searchQuery = "",
  setSearchQuery = () => {},
  searchResults = [],
  onSearchSelect = () => {},
}) {
  const [time, setTime] = useState(new Date());
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [activeSearchIndex, setActiveSearchIndex] = useState(0);
  const searchWrapRef = useRef(null);

  const [pagasaAlert, setPagasaAlert] = useState({
    status: "NO_ACTIVE_ADVISORY",
    label: "PAGASA: NO ACTIVE ADVISORY",
    color: "gray",
  });

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let mounted = true;

    const loadPagasaAlert = async () => {
      try {
        const { data, error } = await supabase.functions.invoke("pagasa-alert");

        if (error) {
          console.error("PAGASA alert fetch failed:", error);
          return;
        }

        if (mounted && data?.label) {
          setPagasaAlert({
            status: data.status || "NO_ACTIVE_ADVISORY",
            label: data.label || "PAGASA: NO ACTIVE ADVISORY",
            color: data.color || "gray",
          });
        }
      } catch (err) {
        console.error("PAGASA alert fetch error:", err);
      }
    };

    loadPagasaAlert();
    const interval = setInterval(loadPagasaAlert, 300000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    setActiveSearchIndex(0);
  }, [searchQuery, searchResults]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        searchWrapRef.current &&
        !searchWrapRef.current.contains(event.target)
      ) {
        setIsSearchOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handleSelectResult = (item) => {
    onSearchSelect(item);
    setIsSearchOpen(false);
  };

  const handleCommand = (e) => {
    e.preventDefault();

    if (!searchQuery.trim()) return;

    const target = searchResults[activeSearchIndex] || searchResults[0];
    if (target) {
      handleSelectResult(target);
    }
  };

  const handleSearchKeyDown = (e) => {
    if (!searchQuery.trim()) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIsSearchOpen(true);
      setActiveSearchIndex((prev) =>
        prev < searchResults.length - 1 ? prev + 1 : prev
      );
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveSearchIndex((prev) => (prev > 0 ? prev - 1 : 0));
    }

    if (e.key === "Enter") {
      e.preventDefault();
      const target = searchResults[activeSearchIndex] || searchResults[0];
      if (target) {
        handleSelectResult(target);
      }
    }

    if (e.key === "Escape") {
      setIsSearchOpen(false);
    }
  };

  const toggleBtnBase =
    "w-8 h-8 xl:w-9 xl:h-9 shrink-0 border flex items-center justify-center text-[11px] font-bold transition-colors";

  const pagasaBadgeClass =
    pagasaAlert.color === "red"
      ? "border-red-500 text-red-500 bg-red-900/30"
      : pagasaAlert.color === "orange"
      ? "border-orange-500 text-orange-500 bg-orange-900/30"
      : pagasaAlert.color === "yellow"
      ? "border-yellow-500 text-yellow-400 bg-yellow-900/30"
      : "border-gray-500 text-gray-300 bg-gray-900/30";

  const getCategoryClass = (category) => {
    if (category === "MODULE") return "border-gray-600 text-gray-300";
    if (category === "INCIDENT") return "border-red-700 text-red-300";
    if (category === "SENSOR") return "border-cyan-700 text-cyan-300";
    if (category === "EVAC") return "border-green-700 text-green-300";
    if (category === "FIRE") return "border-orange-700 text-orange-300";
    if (category === "HOSPITAL") return "border-blue-700 text-blue-300";
    if (category === "EVAC FAMILY") return "border-yellow-700 text-yellow-300";
    if (category === "RELIEF") return "border-purple-700 text-purple-300";
    return "border-gray-700 text-gray-400";
  };

  return (
    <header className="h-16 border-b border-gray-800 bg-black/80 backdrop-blur-sm flex items-center gap-2 px-3 sm:px-4 md:pr-[340px] xl:pr-[390px] z-50 relative shadow-lg overflow-hidden">
      <div className="flex items-center gap-2 shrink-0 min-w-0">
        <button
          onClick={() => setIsLeftSidebarOpen(!isLeftSidebarOpen)}
          className={`p-2 border transition-colors shrink-0 ${
            isLeftSidebarOpen
              ? "border-cyan-500 bg-cyan-900/20 text-cyan-400"
              : "border-gray-700 text-gray-400 hover:bg-gray-800 hover:text-white"
          }`}
          title="Toggle Left Sidebar"
        >
          ☰
        </button>

        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/logo.jpg"
            alt="QC DRRMO Logo"
            className="w-10 h-10 xl:w-11 xl:h-11 rounded-full border-2 border-gray-600 shadow-[0_0_10px_rgba(255,255,255,0.2)] bg-black object-cover shrink-0"
          />

          <div className="hidden md:block min-w-0">
            <h1 className="text-base xl:text-lg font-bold tracking-[0.18em] text-white leading-none">
              QC<span className="text-gray-500">DRRMO</span>
            </h1>
            <div className="text-[9px] text-gray-500 tracking-widest truncate">
              QUEZON CITY CENTRAL HQ
            </div>
          </div>
        </div>
      </div>

      <div
        ref={searchWrapRef}
        className="flex-1 min-w-0 hidden xl:block max-w-sm 2xl:max-w-md relative group"
      >
        <form onSubmit={handleCommand} className="flex">
          <div className="bg-gray-900 border border-gray-700 px-3 py-2 flex items-center w-full min-w-0">
            <span className="mr-2 text-gray-500 text-xs shrink-0">&gt;_</span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setIsSearchOpen(true);
              }}
              onFocus={() => setIsSearchOpen(true)}
              onKeyDown={handleSearchKeyDown}
              placeholder="SEARCH ANY MODULE, INCIDENT, SENSOR, EVAC, RESPONDER..."
              className="bg-transparent border-none outline-none text-xs w-full text-gray-300 placeholder-gray-600 uppercase font-mono"
            />
          </div>

          <button className="bg-gray-800 hover:bg-gray-700 border border-l-0 border-gray-700 px-4 text-gray-300 transition-colors shrink-0">
            ➤
          </button>
        </form>

        {isSearchOpen && searchQuery.trim() && (
          <div className="absolute top-full left-0 mt-2 w-full bg-black/95 border border-gray-800 shadow-2xl z-[3000] max-h-80 overflow-y-auto">
            {searchResults.length === 0 ? (
              <div className="px-3 py-3 text-[11px] text-gray-500 font-mono">
                NO MATCHING RESULTS
              </div>
            ) : (
              searchResults.map((item, index) => (
                <button
                  key={item.key}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelectResult(item)}
                  className={`w-full text-left px-3 py-3 border-b border-gray-900 transition-colors ${
                    index === activeSearchIndex
                      ? "bg-gray-800/80"
                      : "bg-transparent hover:bg-gray-900/70"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        {item.title}
                      </div>
                      <div className="text-[10px] text-gray-500 mt-1 truncate">
                        {item.subtitle}
                      </div>
                    </div>

                    <div
                      className={`text-[9px] px-2 py-1 border font-bold shrink-0 ${getCategoryClass(
                        item.categoryLabel
                      )}`}
                    >
                      {item.categoryLabel}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 min-w-0 ml-auto overflow-hidden">
        <div className="text-right hidden 2xl:flex flex-col items-end mr-1 shrink-0">
          <div className="text-lg font-bold text-white leading-none mb-1">
            {time.toLocaleTimeString([], { hour12: false })}
          </div>

          <div className="flex items-center gap-1">
            <div
              className={`text-[8px] font-bold px-1.5 py-0.5 border whitespace-nowrap ${pagasaBadgeClass}`}
            >
              {pagasaAlert.label}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto whitespace-nowrap no-scrollbar pr-1">
          <button
            onClick={() => setShowRoutes(!showRoutes)}
            className={`${toggleBtnBase} ${
              showRoutes
                ? "border-green-600 bg-green-900/30 text-green-400"
                : "border-gray-700 text-gray-500 hover:bg-gray-800 hover:text-white"
            }`}
            title="Toggle Evacuation Routes"
          >
            R
          </button>

          <button
            onClick={() => setShowEvacCenters(!showEvacCenters)}
            className={`${toggleBtnBase} ${
              showEvacCenters
                ? "border-green-500 bg-green-900/30 text-green-400"
                : "border-gray-700 text-gray-500 hover:bg-gray-800 hover:text-white"
            }`}
            title="Toggle Evacuation Centers"
          >
            E
          </button>

          <button
            onClick={() => setShowWeather(!showWeather)}
            className={`${toggleBtnBase} ${
              showWeather
                ? "border-blue-500 bg-blue-900/30 text-blue-400"
                : "border-gray-700 text-gray-500 hover:bg-gray-800 hover:text-white"
            }`}
            title="Toggle Weather"
          >
            W
          </button>

          <button
            onClick={() => setShowIncidents(!showIncidents)}
            className={`${toggleBtnBase} ${
              showIncidents
                ? "border-red-500 bg-red-900/30 text-red-400"
                : "border-gray-700 text-gray-500 hover:bg-gray-800 hover:text-white"
            }`}
            title="Toggle Incidents"
          >
            I
          </button>

          <button
            onClick={() => setShowSensors(!showSensors)}
            className={`${toggleBtnBase} ${
              showSensors
                ? "border-cyan-500 bg-cyan-900/30 text-cyan-400"
                : "border-gray-700 text-gray-500 hover:bg-gray-800 hover:text-white"
            }`}
            title="Toggle Sensors"
          >
            S
          </button>

          <button
            onClick={() => setShowResponders(!showResponders)}
            className={`${toggleBtnBase} ${
              showResponders
                ? "border-purple-500 bg-purple-900/30 text-purple-400"
                : "border-gray-700 text-gray-500 hover:bg-gray-800 hover:text-white"
            }`}
            title="Toggle Responders"
          >
            P
          </button>

          <button
            onClick={() => setShowMask(!showMask)}
            className={`${toggleBtnBase} ${
              showMask
                ? "border-gray-400 bg-gray-800 text-white"
                : "border-gray-700 text-gray-500 hover:bg-gray-800 hover:text-white"
            }`}
            title="Toggle Area Focus"
          >
            M
          </button>

          <button
            onClick={() => setIsBottomPanelOpen(!isBottomPanelOpen)}
            className={`${toggleBtnBase} ${
              isBottomPanelOpen
                ? "border-gray-400 bg-gray-800 text-white"
                : "border-gray-700 text-gray-500 hover:bg-gray-800 hover:text-white"
            }`}
            title="Toggle Dashboard"
          >
            D
          </button>

          <button
            onClick={() => setIsRightSidebarOpen(!isRightSidebarOpen)}
            className={`${toggleBtnBase} ${
              isRightSidebarOpen
                ? "border-gray-400 bg-gray-800 text-white"
                : "border-gray-700 text-gray-500 hover:bg-gray-800 hover:text-white"
            }`}
            title="Toggle Right Sidebar"
          >
            A
          </button>
        </div>
      </div>

      <style>{`
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </header>
  );
}
