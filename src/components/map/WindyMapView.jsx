import { useMemo } from "react";

export default function WindyMapView() {
  const iframeSrc = useMemo(() => {
    const params = new URLSearchParams({
      lat: "14.676",
      lon: "121.0437",
      zoom: "9",
      overlay: "wind",
    });

    return `/windy-map.html?${params.toString()}`;
  }, []);

  return (
    <div className="absolute inset-0 z-0 bg-black">
      <iframe
        title="Windy Live Weather Map"
        src={iframeSrc}
        className="absolute inset-0 w-full h-full border-0"
        allow="fullscreen"
      />

      <div className="absolute top-3 left-3 z-[1200] border border-cyan-700 bg-black/70 px-3 py-2 text-[10px] font-mono text-cyan-300 pointer-events-none">
        WEATHER MODE • WINDY LIVE MAP
      </div>
    </div>
  );
}
