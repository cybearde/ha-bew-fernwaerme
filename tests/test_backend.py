"""Offline tests using the Home Assistant container and generated inputs."""
from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, MagicMock

from custom_components.bew_fernwaerme import config_flow, sensor
from custom_components.bew_fernwaerme.api import ApiError, Client, InvalidKey
from custom_components.bew_fernwaerme.diagnostics import async_get_config_entry_diagnostics
from custom_components.bew_fernwaerme.readings import BERLIN, day_values, merge, meter_role


class Readings(unittest.TestCase):
    def test_calendar_days(self):
        for day, duration in [(date(2026, 3, 29), 23), (date(2026, 10, 25), 25)]:
            start = datetime.combine(day, datetime.min.time(), BERLIN)
            end = start + timedelta(days=1)
            history = {start.timestamp(): 10, end.timestamp(): 10 + duration}
            self.assertEqual(day_values(history, end.date())[day.isoformat()], duration)
            history[start.timestamp() + 60] = 0
            self.assertIsNone(day_values(history, end.date())[day.isoformat()])
            del history[start.timestamp()]
            del history[start.timestamp() + 60]
            self.assertNotIn(day.isoformat(), day_values(history, end.date()))

    def test_merge_and_filter(self):
        now = datetime.now(timezone.utc)
        reading = dict(ident="demo", stationsnummer=1, name="WMZ Arbeit",
                       time=int(now.timestamp()), value=2300, unit="Wh")
        rows = [reading, dict(reading, stationsnummer=2, value=999),
                dict(reading, unit="kWh"), dict(reading, value=float("nan"))]
        result = merge({}, rows, str(1).zfill(9), ["demo"], now)
        self.assertEqual(result["demo"]["latest"]["energy"][1], 2.3)
        self.assertEqual(merge(result, [], str(1).zfill(9), ["demo"], now), result)

    def test_roles(self):
        self.assertEqual(meter_role("a", "Raumheizung", {}), "heating")
        self.assertEqual(meter_role("a", "Trinkwarmwasser", {}), "water")
        self.assertEqual(meter_role("a", "Demo", {}), "unknown")
        self.assertEqual(meter_role("a", "Heizung", {"water": ["a"]}), "water")


class Transfer(unittest.IsolatedAsyncioTestCase):
    async def test_pagination(self):
        client = Client(None, "demo")
        client.get = AsyncMock(side_effect=[
            {"rows": [{"id": 1}], "hasMore": True}, {"rows": [{"id": 2}]}])
        meters = {"demo": {"id": "test"}}
        rows, cursor = await client.read(meters, date.today())
        self.assertEqual((len(rows), cursor), (2, 2))
        self.assertEqual(client.get.call_args.kwargs["cursor"], "1")
        client.get = AsyncMock(return_value={"rows": [{"id": 2}], "hasMore": True})
        with self.assertRaises(ApiError):
            await client.read(meters, date.today(), cursor)

    async def test_failures(self):
        for status in (401, 403, 429):
            session = MagicMock()
            response = session.get.return_value.__aenter__.return_value
            response.status = status
            response.headers = {"Retry-After": "75"}
            with self.assertRaises(InvalidKey if status == 401 else ApiError) as ctx:
                await Client(session, "demo").get("stations")
            self.assertNotIn("demo", str(ctx.exception))
            self.assertFalse(session.get.call_args.kwargs["allow_redirects"])
            if status == 429:
                self.assertEqual(ctx.exception.retry_after, 75)

    async def test_diagnostics(self):
        coordinator = SimpleNamespace(meters={"private": {}}, cursor=123,
                                      update_interval=timedelta(minutes=15), last_update_success=True)
        result = await async_get_config_entry_diagnostics(None, SimpleNamespace(runtime_data=coordinator))
        self.assertEqual(result, dict(meter_count=1, poll_minutes=15,
                                     last_update_success=True, has_cursor=True))

    async def test_summary(self):
        coordinator = SimpleNamespace(
            station="demo", meters={"a": {"name": "Demo"}},
            config_entry=SimpleNamespace(options={"water": ["a"]}),
            data={"a": {"latest": {}, "days": {sensor.today(): 3}}},
            update_interval=timedelta(minutes=15))
        summary = sensor.Summary(coordinator)
        self.assertEqual(summary.native_value, 3)
        self.assertEqual(summary.extra_state_attributes["meters"][0]["role"], "water")
        self.assertIsNotNone(config_flow.BewFlow)
