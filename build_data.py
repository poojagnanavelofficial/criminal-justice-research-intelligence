"""Rebuild the published extracts from the revised NCRB PDF and 2022 source transcription."""
import csv
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def table_pages(pages, number, title):
    heading = re.compile(rf"^\s*Table\s*[–-]\s*{re.escape(number)}(?:\s|$)", re.M)
    return [page for page in pages if heading.search(page) and title in page]


def rows_in(pages):
    for page in pages:
        for line in page.splitlines():
            fields = re.split(r"\s{2,}", line.strip())
            if fields and len(fields) >= 3:
                parts = fields[0].split(maxsplit=1)
                if len(parts) == 2 and parts[0].isdigit():
                    fields[:1] = parts
                if fields[0].isdigit() and 1 <= int(fields[0]) <= 36:
                    yield int(fields[0]), fields[1], fields[2:]


def make():
    text = subprocess.check_output(["pdftotext", "-layout", sys.argv[1], "-"], text=True)
    pages = text.split("\f")
    cap = dict((number, (name, int(values[3]), int(values[7]))) for number, name, values in
               rows_in(table_pages(pages, "1.2", "Capacity, Inmate Population and Occupancy Rate of Jails as on"))
               if len(values) == 12)
    custody = dict((number, int(values[7])) for number, _, values in
                   rows_in(table_pages(pages, "2.1", "Types of Prison Inmates as on")) if len(values) == 8)
    older = json.loads((ROOT / "snapshot-2022.json").read_text())
    if len(cap) != 36 or len(custody) != 36:
        raise ValueError(f"Incomplete 2024 source: {len(cap)} capacity, {len(custody)} composition")
    rows = [{"year": 2022, **row} for row in older]
    for row in older:
        number = row["id"]
        _, capacity, population = cap[number]
        rows.append({"year": 2024, "id": number, "name": row["name"], "capacity": capacity,
                     "population": population, "undertrials": custody[number]})
    fields = ["year", "id", "name", "capacity", "population", "undertrials"]
    for year, counts in [(2022, (436266, 573220, 434302)), (2024, (453769, 509012, 368883))]:
        group = [row for row in rows if row["year"] == year]
        assert len({row["id"] for row in group}) == 36
        assert all(row["capacity"] > 0 and 0 <= row["undertrials"] <= row["population"] for row in group)
        assert tuple(sum(row[key] for row in group) for key in fields[3:]) == counts
    types = ("Central jails", "District jails", "Sub-jails", "Women jails", "Borstal schools", "Open jails", "Special jails", "Other jails")
    type_pairs = []
    for number, _, values in rows_in(table_pages(pages, "1.3", "Jails-wise Capacity")):
        if number == 23:
            type_pairs.extend([(int(values[i]), int(values[i+1])) for i in (0,3,6)])
    type_pairs = type_pairs[:8]
    tamil_nadu = next(row for row in rows if row["id"] == 23 and row["year"] == 2024)
    assert len(type_pairs) == len(types)
    assert tuple(map(sum, zip(*type_pairs))) == (tamil_nadu["capacity"],tamil_nadu["population"])
    jail_types = [{"name": name, "capacity": c, "population": p} for name, (c,p) in zip(types,type_pairs)]
    data = json.dumps({"rows": rows, "tamilNaduTypes": jail_types}, ensure_ascii=False, separators=(",", ":"))
    (ROOT / "public/data.js").write_text("export default " + data + ";\n")
    with (ROOT / "public/prison-snapshot.csv").open("w", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)
    with (ROOT / "public/tamil-nadu-jail-types.csv").open("w", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=["name", "capacity", "population"])
        writer.writeheader()
        writer.writerows(jail_types)


if __name__ == "__main__":
    make()
