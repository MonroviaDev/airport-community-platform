import { useLayoutEffect, useRef, useState } from "react";
import { displayTime } from "./lib/commutePlanner";

const hours = Array.from({ length: 12 }, (_, i) => String(i + 1));
const minutes = Array.from({ length: 60 }, (_, i) =>
  String(i).padStart(2, "0"),
);
const periods = ["AM", "PM"];

function Wheel({ label, items, initial, onChange }) {
  const ref = useRef(null);
  const [active, select] = useState(initial);
  useLayoutEffect(() => {
    ref.current.scrollTop =
      initial * ref.current.firstElementChild.offsetHeight;
  }, [initial]);
  function pick(index) {
    const i = Math.max(0, Math.min(index, items.length - 1));
    ref.current.scrollTop = i * ref.current.firstElementChild.offsetHeight;
    select(i);
    onChange(i);
  }
  return (
    <div className="timeColumn">
      <span>{label}</span>
      <div
        ref={ref}
        role="spinbutton"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={label === "Hour" ? 1 : 0}
        aria-valuemax={label === "Hour" ? 12 : items.length - 1}
        aria-valuenow={label === "Hour" ? active + 1 : active}
        aria-valuetext={items[active]}
        onKeyDown={(e) => {
          const keys = {
            ArrowDown: active + 1,
            ArrowUp: active - 1,
            Home: 0,
            End: items.length - 1,
            PageDown: active + 5,
            PageUp: active - 5,
          };
          if (Object.hasOwn(keys, e.key)) {
            e.preventDefault();
            pick(keys[e.key]);
          }
        }}
        onScroll={(e) => {
          const list = e.currentTarget;
          const i = Math.round(
            list.scrollTop / list.firstElementChild.offsetHeight,
          );
          if (i !== active && items[i] !== undefined) {
            select(i);
            onChange(i);
          }
        }}
      >
        {items.map((item, i) => (
          <div
            key={item}
            aria-hidden="true"
            data-active={i === active}
            onClick={() => pick(i)}
          >
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function TimeWheel({ start, onConfirm }) {
  const initial = start ? (Number(start.slice(0, 2)) + 8) % 24 : 6;
  const [time, setTime] = useState({
    hour: initial % 12 || 12,
    minute: start ? start.slice(3, 5) : "00",
    pm: initial >= 12,
  });
  const value =
    String((time.hour % 12) + (time.pm ? 12 : 0)).padStart(2, "0") +
    ":" +
    time.minute;
  return (
    <>
      <div className="timeWheel">
        <Wheel
          label="Hour"
          items={hours}
          initial={(initial % 12 || 12) - 1}
          onChange={(i) => setTime((t) => ({ ...t, hour: i + 1 }))}
        />
        <Wheel
          label="Minute"
          items={minutes}
          initial={start ? Number(start.slice(3, 5)) : 0}
          onChange={(i) => setTime((t) => ({ ...t, minute: minutes[i] }))}
        />
        <Wheel
          label="AM/PM"
          items={periods}
          initial={Number(initial >= 12)}
          onChange={(i) => setTime((t) => ({ ...t, pm: i === 1 }))}
        />
      </div>
      {start && value < start && <small>Ends the next day</small>}
      {start === value && (
        <small>Choose an end time different from the start.</small>
      )}
      <button
        className="gwBtn"
        disabled={start === value}
        onClick={() => onConfirm(value)}
      >
        Use {displayTime(value)}
      </button>
    </>
  );
}
