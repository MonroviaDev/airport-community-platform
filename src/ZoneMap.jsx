import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
export default function ZoneMap({ zone }) {
  const ref = useRef(null);
  const [message, setMessage] = useState("Loading area map…");
  useEffect(() => {
    let map;
    try {
      map = new maplibregl.Map({
        container: ref.current,
        center: [zone.longitude, zone.latitude],
        zoom: zone.source === "zip" ? 10 : 12,
        style:
          import.meta.env.VITE_MAP_STYLE_URL ||
          "https://tiles.openfreemap.org/styles/liberty",
        interactive: false,
      });
      map.on("load", () =>
        setMessage("The map is centered on your approximate area."),
      );
      map.on("error", () =>
        setMessage("Map unavailable. You can still continue."),
      );
    } catch {
      queueMicrotask(() =>
        setMessage("Map unavailable. You can still continue."),
      );
    }
    return () => map?.remove();
  }, [zone]);
  return (
    <>
      <div ref={ref} style={{ height: 210 }} />
      <small role="status">{message}</small>
    </>
  );
}
