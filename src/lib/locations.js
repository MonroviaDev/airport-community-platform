import places from "../../data/ga-places.json";
import { martaStations } from "./martaStations";
import {
  createPrivateOriginZone,
  loadStreetSuggestions,
} from "./privateOrigins";

const landmarks = {
  Midtown: "30309",
  "Downtown Atlanta": "30303",
  Buckhead: "30305",
  "West End": "30310",
  "Piedmont Park": "30309",
  "Centennial Olympic Park": "30313",
  "Lenox Square": "30326",
};
export const areas = places.map(([zip, city, latitude, longitude]) => ({
  zip,
  city,
  latitude,
  longitude,
  label: city + ", GA " + zip,
}));
const nearby = martaStations.map((s) => {
  const distance = (a) =>
    (a.latitude - s.latitude) ** 2 + 0.7 * (a.longitude - s.longitude) ** 2;
  const area = areas.reduce((a, b) => (distance(a) < distance(b) ? a : b));
  return {
    ...area,
    station: s.nodeCode,
    label: s.name + " · near " + area.label,
  };
});
for (const [name, zip] of Object.entries(landmarks)) {
  const area = areas.find((a) => a.zip === zip);
  if (area) nearby.push({ ...area, label: name + " · " + area.label });
}
const local = [...nearby, ...areas];
export function localOptions(value) {
  const q = value.trim().toLowerCase();
  return local
    .filter(
      (a) =>
        a.label.toLowerCase().startsWith(q) ||
        (a.zip.startsWith(q) && !a.station && a.label.startsWith(a.city)),
    )
    .slice(0, 7);
}
export function areaPlan(a) {
  return {
    homeZip: a.zip,
    station: a.station,
    place: a.label,
    originZone: {
      latitude: a.latitude,
      longitude: a.longitude,
      label: a.zip + " approximate area",
      precisionMiles: 10,
      source: "zip",
    },
  };
}
export const provider = {
  async search(value, signal) {
    const q = value.trim();
    const options = localOptions(q);
    const zip = q.match(/\b\d{5}$/)?.[0];
    const address = q
      .replace(/\b\d{5}$/, "")
      .replace(/[, ]+(GA|Georgia)?[, ]*$/i, "")
      .trim();
    const city = areas
      .filter((a) =>
        zip
          ? a.zip === zip
          : address.toLowerCase().endsWith(" " + a.city.toLowerCase()),
      )
      .sort((a, b) => b.city.length - a.city.length)[0];
    let street = address;
    if (city && street.toLowerCase().endsWith(" " + city.city.toLowerCase()))
      street = street.slice(0, -city.city.length).replace(/[, ]+$/, "");
    const number = street.match(/^(\d+[a-z]?)\s+/i)?.[1];
    if (number) street = street.slice(number.length).trim();
    if (street.length < 3 || (options.length && !number)) return options;
    const names = await loadStreetSuggestions(city?.zip || "", street, signal);
    const targets =
      city && !zip
        ? areas.filter((a) => a.city === city.city).slice(0, 5)
        : [city];
    return [...new Set([...(number && city ? [street] : []), ...names])]
      .flatMap((name) =>
        targets.map((area) => {
          const prefix = (number ? number + " " : "") + name;
          return {
            label: prefix + (area ? ", " + area.label : " · add ZIP"),
            fill: prefix + " ",
            address:
              number && area
                ? { streetNumber: number, streetName: name, zip: area.zip }
                : null,
          };
        }),
      )
      .slice(0, 8);
  },
  async resolve(option, signal) {
    if (!option.address) return areaPlan(option);
    const { originZone, matchedZip } = await createPrivateOriginZone(
      option.address,
      signal,
    );
    if (!matchedZip || !originZone) throw Error("Try a ZIP or neighborhood.");
    return {
      originZone,
      homeZip: matchedZip,
      place: originZone.label,
      station: undefined,
    };
  },
};
