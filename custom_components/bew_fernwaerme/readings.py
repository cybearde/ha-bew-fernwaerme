"""Meter units and calendar-day differences in Berlin local time."""
from bisect import bisect_left
from datetime import datetime, time, timedelta
from math import isfinite
from zoneinfo import ZoneInfo

BERLIN = ZoneInfo("Europe/Berlin")
SIGNALS = {
    "WMZ Arbeit": ("energy", "Wh", 1000),
    "WMZ Leistung": ("power", "W", 1000),
    "WMZ Vorlauftemperatur": ("supply", "°C", 1),
    "WMZ Rücklauftemperatur": ("return", "°C", 1),
    "WMZ Durchfluß": ("flow", "ml/h", 1000),
    "WMZ Durchfluss": ("flow", "ml/h", 1000),
    "WMZ Volumen": ("volume", "ml", 1000000),
}


def day_values(history, today):
    """Use one common boundary per day. Missing samples and resets leave gaps."""
    stamps = sorted(history)
    if not stamps:
        return {}
    days = {}
    previous = None
    for offset in range(30, -1, -1):
        day = today - timedelta(days=offset)
        midnight = datetime.combine(day, time.min, tzinfo=BERLIN).timestamp()
        index = bisect_left(stamps, midnight)
        closest = min(stamps[max(0, index - 1):index + 1], key=lambda t: abs(t - midnight))
        boundary = closest if abs(closest - midnight) <= 1200 else None
        if previous is not None and boundary is not None:
            days[(day - timedelta(days=1)).isoformat()] = difference(history, stamps, previous, boundary)
        previous = boundary
    if previous is not None and stamps[-1] >= midnight:
        days[today.isoformat()] = difference(history, stamps, previous, stamps[-1])
    return days


def difference(history, stamps, start, end):
    section = stamps[bisect_left(stamps, start):bisect_left(stamps, end) + 1]
    if any(history[b] < history[a] for a, b in zip(section, section[1:])):
        return None
    return round(history[end] - history[start], 3)


def merge(old, rows, station, meters, now):
    today = now.astimezone(BERLIN).date()
    cutoff = (now - timedelta(days=33)).timestamp()
    result = {}
    for number in meters:
        prior = old.get(number, {})
        result[number] = {
            "history": {t: v for t, v in prior.get("history", {}).items() if t >= cutoff},
            "latest": prior.get("latest", {}).copy(),
        }
    for row in rows:
        number = str(row.get("deviceNumber", row.get("ident")))
        if str(row.get("stationNumber", row.get("stationsnummer"))).zfill(9) != station:
            continue
        if number not in result or row["name"] not in SIGNALS or row["value"] is None:
            continue
        metric, unit, divisor = SIGNALS[row["name"]]
        stamp = int(row["time"])
        value = float(row["value"]) / divisor
        if row["unit"] != unit or not isfinite(value) or stamp < cutoff or stamp > now.timestamp() + 300:
            continue
        if metric in ("energy", "volume") and value < 0:
            continue
        item = result[number]
        if metric == "energy":
            item["history"][stamp] = value
        if stamp >= item["latest"].get(metric, (0,))[0]:
            item["latest"][metric] = (stamp, value)
    for item in result.values():
        item["days"] = day_values(item["history"], today)
    return result


def meter_role(number, name, options):
    """Only price recognized or explicitly mapped meters."""
    for role in ("heating", "water"):
        if number in options.get(role, []):
            return role
    label = name.casefold().strip()
    if label in ("heizung", "raumheizung", "heating", "space heating"):
        return "heating"
    if label in ("warmwasser", "trinkwarmwasser", "hot water", "domestic hot water"):
        return "water"
    return "unknown"
