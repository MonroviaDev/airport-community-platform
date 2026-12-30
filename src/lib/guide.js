import { airportWorkDestinations } from "./airportLocations";
import { martaStations } from "./martaStations";
import { areas, areaPlan, localOptions } from "./locations";
export const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
export const intents = [
  "Find a ride to work",
  "Find a ride home",
  "Offer a ride",
  "Explore MARTA or Xpress",
  "Find a ride from a MARTA station",
  "Explore vanpool",
];
export function intentPlan(intent) {
  return {
    intent,
    direction: [1, 4].includes(intent)
      ? "home"
      : intent === 0
        ? "work"
        : "both",
    role: intent === 2 ? "driver" : [0, 1, 4].includes(intent) ? "rider" : "",
  };
}
export function interpret(value, p) {
  const t = value
    .toLowerCase()
    .replace(/midnight/g, "12 am")
    .replace(/noon/g, "12 pm")
    .replace(/a\.m\./g, "am")
    .replace(/p\.m\./g, "pm");
  const next = { ...p };
  if (/station|last mile|skip the bus/.test(t))
    Object.assign(next, intentPlan(4));
  else if (/offer/.test(t) || (p.intent == null && /\bdrive(?:r)?\b/.test(t)))
    Object.assign(next, intentPlan(2));
  else if (/marta|xpress|transit/.test(t)) Object.assign(next, intentPlan(3));
  else if (t.includes("vanpool")) Object.assign(next, intentPlan(5));
  else if (
    !p.intent &&
    p.intent !== 0 &&
    /to work|work at|start at|ride to|carpool/.test(t)
  )
    Object.assign(next, intentPlan(0));
  if (/ride home|from work|return trip|to home/.test(t)) {
    next.direction = "home";
    next.intent ??= 1;
    next.role ||= "rider";
  }
  if (/round trip|both ways/.test(t)) next.direction = "both";
  if (/\beither\b/.test(t)) next.role = "either";
  if (/\bdriver?\b/.test(t)) next.role = "driver";
  if (/\brider\b/.test(t)) next.role = "rider";
  const station = martaStations.find((s) => t.includes(s.name.toLowerCase()));
  if (station) next.transfer = station.nodeCode;
  const zip = t.match(/\b\d{5}\b/)?.[0];
  const area = zip
    ? areas.find((a) => a.zip === zip)
    : [...areas]
        .sort((a, b) => b.city.length - a.city.length)
        .find((a) =>
          (" " + t.replace(/[,!?.]/g, " ") + " ").includes(
            " " + a.city.toLowerCase() + " ",
          ),
        ) ||
      (t.length >= 3 && localOptions(t)[0]);
  if (
    area &&
    (!station || zip || /live/.test(t)) &&
    (!p.homeZip || zip || /near|live|from/.test(t))
  )
    Object.assign(next, areaPlan(area));
  const destination = airportWorkDestinations.find(
    (d) =>
      t.includes(d.toLowerCase()) ||
      (t.includes(d.split(" ")[0].toLowerCase()) &&
        /^(Domestic|International|Rental)/.test(d)),
  );
  if (destination) next.destination = destination;
  let selected = days.filter((day) => new RegExp("\\b" + day).test(t));
  if (/weekdays|mon\w*\s*(?:through|to|[-–])\s*fri/.test(t))
    selected = days.slice(0, 5);
  if (/weekends/.test(t)) selected = days.slice(5);
  if (selected.length) next.days = selected;
  const times = [
    ...t.matchAll(/\b([01]?\d|2[0-3])(?::([0-5]\d))?\s*(am|pm)?\b/g),
  ]
    .filter((m) => m[2] || m[3])
    .map(
      ([, h, m, period]) =>
        String(
          period ? (Number(h) % 12) + (period === "pm" ? 12 : 0) : Number(h),
        ).padStart(2, "0") +
        ":" +
        (m || "00"),
    );
  if (times.length === 2) [next.shiftStart, next.shiftEnd] = times;
  else if (times.length)
    next[
      /\b(?:ends?|off|finish|leave work)\b/.test(t) ||
      (next.shiftStart && !/start/.test(t))
        ? "shiftEnd"
        : "shiftStart"
    ] = times[0];
  return next;
}

export function questionFor(p) {
  if (p.intent == null)
    return [
      "intent",
      "What kind of ride do you need?",
      "I start at 3:45 AM near Newnan",
    ];
  if (!p.homeZip)
    return ["home", "What city or ZIP code do you live in?", "Newnan or 30265"];
  if (!p.days?.length)
    return ["days", "Which days do you work?", "Monday, Wednesday and Friday"];
  if (!p.destination)
    return [
      "destination",
      "Where do you work at the airport?",
      "Domestic Terminal",
    ];
  if (!p.shiftStart) return ["start", "When does your shift start?", "3:45 AM"];
  if (!p.shiftEnd || p.shiftEnd === p.shiftStart)
    return ["end", "When does your shift end?", "12:15 PM"];
  if (!p.role) return ["role", "Would you like to ride or drive?", "Either"];
  return ["ready", "Your commute plan is ready"];
}
