import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { provider } from "./lib/locations";
const ZoneMap = lazy(() => import("./ZoneMap"));
export default function LocationSearch({ plan, update }) {
  const [showMap, toggle] = useState(false);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [index, setIndex] = useState(-1);
  const [status, setStatus] = useState("");
  const pending = useRef();
  const input = useRef();
  function change(value) {
    pending.current?.abort();
    setQuery(value);
    setItems([]);
    setIndex(-1);
    setStatus("");
  }
  useEffect(() => {
    const controller = new AbortController();
    pending.current = controller;
    const signal = controller.signal;
    const timer = setTimeout(async () => {
      if (query.trim().length < 2) return;
      setStatus("Searching…");
      try {
        const results = await provider.search(
          query,
          AbortSignal.any([signal, AbortSignal.timeout(6000)]),
        );
        if (!signal.aborted) {
          setItems(results);
          setStatus(
            results.length ? "" : "Add a ZIP or try a city or station.",
          );
        }
      } catch {
        if (!signal.aborted)
          setStatus("Street search unavailable. Try a city, station or ZIP.");
      }
    }, 280);
    return () => {
      clearTimeout(timer);
      controller.abort();
      pending.current?.abort();
    };
  }, [query]);
  async function choose(item) {
    if (item.fill && !item.address) {
      change(item.fill);
      input.current.focus();
      setStatus("Include a building number and ZIP.");
      return;
    }
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setStatus("Checking location…");
    setItems([]);
    setIndex(-1);
    try {
      const result = await provider.resolve(
        item,
        AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
      );
      if (!controller.signal.aborted) {
        update(result);
        change("");
      }
    } catch {
      if (!controller.signal.aborted)
        setStatus("Couldn’t verify that address. Edit it or use a nearby ZIP.");
    }
  }
  return (
    <>
      <p>
        {plan.direction === "home"
          ? "Choose the home area you’re traveling to. "
          : ""}
        Search by address, neighborhood, ZIP, landmark or MARTA station.
      </p>
      {plan.homeZip ? (
        <div className="gwRow">
          <strong>{plan.place}</strong>
          <button
            type="button"
            onClick={() =>
              update({ place: "", homeZip: "", originZone: null, station: "" })
            }
          >
            Clear location
          </button>
        </div>
      ) : (
        <>
          <div className="gwRow">
            <input
              ref={input}
              role="combobox"
              aria-label="Location"
              autoComplete="off"
              aria-expanded={!!items.length}
              aria-controls="suggestions"
              aria-activedescendant={index >= 0 ? "place" + index : undefined}
              placeholder="Newnan or 30265"
              value={query}
              onChange={(e) => change(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") change("");
                if (!items.length) return;
                if (["ArrowUp", "ArrowDown", "Enter"].includes(e.key))
                  e.preventDefault();
                if (e.key === "ArrowDown") setIndex((index + 1) % items.length);
                if (e.key === "ArrowUp")
                  setIndex(index <= 0 ? items.length - 1 : index - 1);
                if (e.key === "Enter") choose(items[Math.max(index, 0)]);
              }}
            />
            {query && (
              <button type="button" onClick={() => change("")}>
                Clear
              </button>
            )}
          </div>
          <div id="suggestions" role="listbox">
            {items.map((item, i) => (
              <button
                type="button"
                key={i}
                id={"place" + i}
                role="option"
                aria-selected={index === i}
                onClick={() => choose(item)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div role="status">{status}</div>
        </>
      )}
      {plan.originZone && (
        <>
          <button onClick={() => toggle(!showMap)}>
            {showMap ? "Hide map" : "Check approximate area on map"}
          </button>
          {showMap && (
            <Suspense fallback="Loading map...">
              <ZoneMap zone={plan.originZone} />
            </Suspense>
          )}
        </>
      )}
      <small>
        Street suggestions are county-wide. Selecting an address sends it to the
        US Census Bureau for verification. Gateway keeps only a rounded zone or
        ZIP area. Coworkers can’t see your address.
      </small>
    </>
  );
}
