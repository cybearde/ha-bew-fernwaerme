"""BEW Fernwärme for Home Assistant."""
import logging
from datetime import datetime, timedelta, timezone
from pathlib import Path

from homeassistant.components import frontend
from homeassistant.components.http import StaticPathConfig
from homeassistant.const import Platform
from homeassistant.exceptions import ConfigEntryAuthFailed
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .api import DOMAIN, DEFAULT_MINUTES, ApiError, Client, InvalidKey
from .readings import BERLIN, merge

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
_LOGGER = logging.getLogger(__name__)
CARD = "/bew_fernwaerme/fernwaerme-card.js"


class Coordinator(DataUpdateCoordinator):
    def __init__(self, hass, entry):
        super().__init__(
            hass, _LOGGER, name=DOMAIN, config_entry=entry,
            update_interval=timedelta(minutes=entry.options.get("minutes", DEFAULT_MINUTES)),
        )
        self.client = Client(async_get_clientsession(hass), entry.data["api_key"])
        self.station = entry.data["station"]
        self.meters = entry.data["meters"]
        self.cursor = None
        self.last_fetch = None

    async def _async_update_data(self):
        now = datetime.now(timezone.utc)
        today = now.astimezone(BERLIN).date()
        try:
            rows = []
            cursor = self.cursor
            if cursor is None or now - self.last_fetch > timedelta(days=2):
                history, _ = await self.client.read(
                    self.meters, today - timedelta(days=31), energy_only=True
                )
                rows.extend(history)
                cursor = None
            start = today - timedelta(days=2)
            recent, new_cursor = await self.client.read(self.meters, start, cursor)
            rows.extend(recent)
            result = merge(self.data or {}, rows, self.station, self.meters, datetime.now(timezone.utc))
            if not any(item["history"] for item in result.values()):
                raise UpdateFailed("Keine Wärmemengen für diese Station")
        except InvalidKey as exc:
            raise ConfigEntryAuthFailed(str(exc)) from exc
        except ApiError as exc:
            raise UpdateFailed(str(exc), retry_after=exc.retry_after) from exc
        except (KeyError, TypeError, ValueError, OverflowError) as exc:
            raise UpdateFailed("Ungültiges BEW-Messdatenformat") from exc
        self.cursor = new_cursor
        self.last_fetch = now
        return result


async def async_setup(hass, config):
    card = Path(__file__).with_name("fernwaerme-card.js")
    await hass.http.async_register_static_paths([StaticPathConfig(CARD, str(card), False)])
    frontend.add_extra_js_url(hass, CARD + "?v=1.4.0")
    return True


async def async_setup_entry(hass, entry):
    coordinator = Coordinator(hass, entry)
    await coordinator.async_config_entry_first_refresh()
    entry.runtime_data = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, [Platform.SENSOR])
    return True


async def async_unload_entry(hass, entry):
    return await hass.config_entries.async_unload_platforms(entry, [Platform.SENSOR])
