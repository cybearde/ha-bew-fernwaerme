"""Read the BEW Datentransfer API, v1.2.5."""
import asyncio
import time
from datetime import datetime, timedelta, timezone

import aiohttp

BASE = "https://api.bew.berlin/data-transfer"
DOMAIN = "bew_fernwaerme"
DEFAULT_MINUTES = 15


class ApiError(Exception):
    """Sanitized service failure."""

    retry_after = None


class InvalidKey(ApiError):
    """Rejected transfer key."""


class Client:
    def __init__(self, session, key):
        self.session = session
        self._key = key
        self._next_request = 0

    async def get(self, endpoint, **params):
        for attempt in range(3):
            delay = self._next_request - time.monotonic()
            if delay > 0:
                await asyncio.sleep(delay)
            self._next_request = time.monotonic() + 2
            try:
                async with self.session.get(
                    f"{BASE}/{endpoint}", params=params,
                    headers={"X-Transfer-Key": self._key},
                    allow_redirects=False, timeout=aiohttp.ClientTimeout(total=70),
                ) as response:
                    status = response.status
                    if status == 200:
                        return await response.json(content_type=None)
                    if status == 401:
                        raise InvalidKey("BEW hat den Schlüssel abgelehnt")
                    if status == 403:
                        error = ApiError("BEW 403 – Tageslimit oder IP-Filter prüfen")
                        now = datetime.now(timezone.utc)
                        tomorrow = (now + timedelta(days=1)).replace(hour=0, minute=0, second=2)
                        error.retry_after = max(60, (tomorrow - now).total_seconds())
                        raise error
                    if status == 429:
                        wait = response.headers.get("Retry-After", "")
                        seconds = int(wait) if wait.isdecimal() else 60
                        self._next_request = time.monotonic() + max(2, seconds)
                        if seconds > 15 or attempt == 2:
                            error = ApiError("BEW-Anfragelimit erreicht")
                            error.retry_after = max(2, seconds)
                            raise error
                        continue
                    if status not in (500, 502, 503, 504):
                        raise ApiError(f"BEW HTTP {status}")
            except (aiohttp.ClientError, TimeoutError, ValueError):
                pass
            if attempt < 2:
                await asyncio.sleep(2 ** (attempt + 1))
        raise ApiError("BEW-Dienst nicht erreichbar oder ungültige Antwort")

    async def stations(self):
        rows = await self.get("stations")
        if not isinstance(rows, list):
            raise ApiError("Ungültige Stationsliste")
        stations = {}
        for row in rows:
            station = str(row["stationNumber"]).zfill(9)
            number = str(row["deviceNumber"])
            stations.setdefault(station, {})[number] = {
                "id": row["meterId"], "name": row.get("moduleName") or number,
            }
        return stations

    async def read(self, meters, start, cursor=None, energy_only=False):
        params = {
            "devices": ",".join(m["id"] for m in meters.values()),
            "fields": "id,time,name,value,unit,ident,stationsnummer",
            "align": "stations", "startDate": start.isoformat(),
        }
        if energy_only:
            params["signals"] = "arbeit"
        rows = []
        while True:
            if cursor is not None:
                params["cursor"] = str(cursor)
            data = await self.get("measurements", **params)
            if not isinstance(data, dict) or not isinstance(data.get("rows"), list):
                raise ApiError("Ungültige Messdaten")
            page = data["rows"]
            rows.extend(page)
            if page:
                next_id = int(data.get("nextCursor") or max(row["id"] for row in page))
                if cursor is not None and next_id <= cursor:
                    raise ApiError("BEW-Cursor ohne Fortschritt")
                cursor = next_id
            if not data.get("hasMore"):
                return rows, cursor
            if not page:
                raise ApiError("Leere BEW-Folgeseite")
