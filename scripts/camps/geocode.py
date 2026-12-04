"""Cache Census street-range matches for the optional camp map, one request per new batch."""
import csv
import io
import json
from pathlib import Path
import subprocess
import tempfile
import unicodedata

DATA = Path(__file__).resolve().parents[2] / "src/data/south-bay"
CACHE = DATA / "camp-map-points.json"
CENSUS = "https://geocoding.geo.census.gov/geocoder/locations/addressbatch"

def address_label(site):
    street, city, state, zipcode = site
    return ", ".join(part for part in [street, city, " ".join(filter(None, [state, zipcode]))] if part)

def coordinates(result, site):
    if len(result) < 6 or result[2:4] != ["Match", "Exact"]:
        return None
    lon, lat = map(float, result[5].split(","))
    # These are Santa Clara County camp addresses. Never place a mismatched
    # out-of-region address or a different ZIP on the local map.
    if not (36.85 <= lat <= 37.55 and -122.25 <= lon <= -121.2):
        return None
    if site[3] and result[4].split()[-1] != site[3]:
        return None
    return [round(lat, 6), round(lon, 6)]

def geocode(batch):
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "camp-sites.csv"
        with path.open("w", newline="") as file:
            writer = csv.writer(file)
            for i, (street, city, state, zipcode) in enumerate(batch):
                ascii_city = unicodedata.normalize("NFKD", city).encode("ascii", "ignore").decode()
                writer.writerow([i, street, ascii_city, state, zipcode])
        result = subprocess.run(["curl", "--fail", "--silent", "--show-error", "--max-time", "75",
            "-F", f"addressFile=@{path};type=text/csv", "-F", "benchmark=Public_AR_Current", CENSUS],
            capture_output=True, text=True, check=True)
    records = {int(r[0]): r for r in csv.reader(io.StringIO(result.stdout)) if r}
    if set(records) != set(range(len(batch))):
        raise ValueError("Incomplete Census response")
    return {address_label(site): coordinates(records[i], site) for i, site in enumerate(batch)}

def main():
    programs = json.loads((DATA / "camp-finder.json").read_text())["programs"]
    sites = sorted({tuple(site.get(field, "") for field in ("street","city","state","zip"))
        for p in programs if p.get("address") for site in p["address"].get("multiple", [p["address"]])})
    old = json.loads(CACHE.read_text()) if CACHE.exists() else {}
    missing = [site for site in sites if address_label(site) not in old]
    for start in range(0, len(missing), 1000):
        old.update(geocode(missing[start:start + 1000]))
    kept = {address_label(site): old[address_label(site)] for site in sites}
    content = json.dumps(kept, ensure_ascii=False, sort_keys=True, indent=1) + "\n"
    if not CACHE.exists() or content != CACHE.read_text():
        temp = CACHE.with_suffix(".tmp")
        temp.write_text(content)
        temp.replace(CACHE)
    print(f"{sum(bool(v) for v in kept.values())}/{len(sites)} camp addresses have verified street matches")

if __name__ == "__main__":
    main()
