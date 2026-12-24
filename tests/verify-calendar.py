"""Read the synthetic download with a calendar parser independent of Flow."""
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlsplit

from icalendar import Calendar

raw = Path("test-results/flow-deadlines.ics").read_bytes()
assert all(len(line) <= 75 for line in raw.split(b"\r\n"))
calendar = Calendar.from_ical(raw)
events = calendar.walk("VEVENT")
assert len(events) == 2
first, second = events
assert first["UID"] != second["UID"]
assert first.decoded("DTSTART") == datetime(2027, 1, 25, 18, 29, tzinfo=timezone.utc)
assert str(first["SUMMARY"]) == "Internship, 東京; application"
assert second.decoded("DTSTART") == date(2027, 4, 3)
assert str(second["SUMMARY"]) == "Interviews begin"
alarms = first.walk("VALARM")
assert len(alarms) == 1 and alarms[0].decoded("TRIGGER") == -timedelta(days=1)
assert str(alarms[0]["ACTION"]) == "DISPLAY"
assert not second.walk("VALARM")
for event in events:
    url = urlsplit(str(event["URL"]))
    assert url.hostname == "127.0.0.1" and url.path == "/internship"
    assert not url.query and not url.fragment
print("Two selected events, UTC conversion, date-only entry, source links and reminder verified.")
