import { useEffect, useMemo, useRef, useState } from "react";
import type { Map as StreetMap } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { CampRow } from "../../../lib/south-bay/campDirectory";

interface Locations {
  sites: Record<string, string[]>;
  points: Record<string, [number, number] | null>;
}
interface Pin {
  address: string;
  point: [number, number];
  count: number;
}

function StreetPins({
  pins,
  focus,
  onPick,
}: {
  pins: Pin[];
  focus: string;
  onPick: (address: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<StreetMap | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let disposed = false;
    void import("leaflet")
      .then((L) => {
        if (disposed || !container.current || !pins.length) return;
        const m = L.map(container.current, { scrollWheelZoom: false, zoomControl: true });
        map.current = m;
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
        }).addTo(m);
        for (const pin of pins) {
          const icon = L.divIcon({
            className: "camps-map-marker",
            html: String(pin.count),
            iconSize: [29, 29],
            iconAnchor: [14, 14],
          });
          L.marker(pin.point, { icon, title: pin.address, alt: `${pin.address}, ${pin.count} programs` })
            .on("click", () => onPick(pin.address))
            .addTo(m);
        }
        m.fitBounds(L.latLngBounds(pins.map((p) => p.point)), { padding: [24, 24], maxZoom: 14 });
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      });
    return () => {
      disposed = true;
      map.current?.remove();
      map.current = null;
    };
  }, [pins, onPick]);
  useEffect(() => {
    const chosen = pins.find((p) => p.address === focus);
    if (chosen && map.current)
      map.current.setView(chosen.point, Math.max(13, map.current.getZoom()), { animate: false });
  }, [pins, focus]);
  return (
    <>
      {failed && <p role="status">The map didn’t load. Choose an address below to see its camps.</p>}
      <div className="camps-map-canvas" ref={container} aria-label="Map of matching camp locations" />
    </>
  );
}

export default function CampMap({ rows }: { rows: CampRow[] }) {
  const [locations, setLocations] = useState<Locations>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [picked, setPicked] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    fetch("/camps/locations.json", { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error("Locations unavailable");
        return res.json();
      })
      .then(setLocations)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [attempt]);
  const sites = useMemo(() => {
    const groups = new Map<string, CampRow[]>();
    for (const row of rows)
      for (const address of new Set(locations?.sites[row.id] ?? [])) {
        const group = groups.get(address) ?? [];
        group.push(row);
        groups.set(address, group);
      }
    return groups;
  }, [rows, locations]);
  const pins = useMemo(
    () =>
      Array.from(sites).flatMap(([address, group]) => {
        const point = locations?.points[address];
        return point ? [{ address, point, count: group.length }] : [];
      }),
    [sites, locations],
  );
  if (failed)
    return (
      <p role="status">
        Camp addresses couldn’t load. <button onClick={() => setAttempt((n) => n + 1)}>Try again</button>
      </p>
    );
  if (!locations) return <p role="status">Loading locations…</p>;
  if (!sites.size) return <p>None of these camps lists a street address.</p>;
  const address = sites.has(picked) ? picked : "";
  return (
    <div className="camps-map">
      {pins.length > 0 && <StreetPins pins={pins} focus={address} onPick={setPicked} />}
      <p>
        {pins.length === sites.size
          ? "Pick a pin or choose an address below to see its camps."
          : pins.length
            ? `${pins.length} of ${sites.size} addresses are on the map. Pick a pin or choose any address below to see its camps.`
            : "Choose an address below to see its camps."}
      </p>
      <label className="camps-field">
        Camp location
        <select value={address} onChange={(e) => setPicked(e.target.value)}>
          <option value="">Choose an address</option>
          {[...sites.keys()].sort().map((a) => (
            <option key={a} value={a}>
              {a} ({sites.get(a)!.length})
            </option>
          ))}
        </select>
      </label>
      {address && (
        <>
          <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}>
            Open {address} in Google Maps ↗
          </a>
          <ul>
            {sites.get(address)!.map((r) => (
              <li key={r.id}>
                <a href={`/camps/${r.id}`}>
                  {r.name}
                  {r.variant ? " · " + r.variant : ""}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
