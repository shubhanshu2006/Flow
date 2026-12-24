"""Independently verify synthetic files saved by FLOW_EXPORT_FIXTURES=1."""
import csv
import json
from pathlib import Path
from urllib.parse import urlsplit

from openpyxl import load_workbook

base = Path("test-results/flow-table-2")
book = load_workbook(base.with_suffix(".xlsx"), data_only=False)
assert book.sheetnames == ["Flow"]
sheet = book.active
assert sheet is not None
assert all(cell.data_type == "s" for row in sheet for cell in row)
rows = [list(row) for row in sheet.values]
source = rows[1][3]
parsed = urlsplit(source)
assert parsed.hostname == "127.0.0.1" and parsed.path == "/catalog"
assert not parsed.query and not parsed.fragment
assert rows == [
    ["Code", "Item", "Note", "Source URL"],
    ["0012", '東京 & "Tea"', "=1+1", source],
    ["0007", "Fresh fruit", "a|b", source],
]
with base.with_suffix(".csv").open(encoding="utf-8-sig", newline="") as file:
    csv_rows = list(csv.reader(file))
assert csv_rows[1][2] == "'=1+1"
csv_rows[1][2] = csv_rows[1][2][1:]
assert csv_rows == rows
records = json.loads(base.with_suffix(".json").read_text(encoding="utf-8"))
assert records == [dict(zip(rows[0], row)) for row in rows[1:]]
print("Excel, CSV and JSON round trip passed")
