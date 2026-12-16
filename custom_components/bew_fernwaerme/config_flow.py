"""Set up a station, change its transfer key or adjust polling."""
import voluptuous as vol

from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.selector import TextSelector, TextSelectorConfig, TextSelectorType

from .api import DOMAIN, DEFAULT_MINUTES, ApiError, Client, InvalidKey

KEY_FORM = vol.Schema({
    vol.Required("api_key"): TextSelector(TextSelectorConfig(type=TextSelectorType.PASSWORD)),
})


class BewFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        return await self._key_step("user", user_input)

    async def async_step_reauth(self, entry_data):
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(self, user_input=None):
        return await self._key_step("reauth_confirm", user_input)

    async def async_step_reconfigure(self, user_input=None):
        return await self._key_step("reconfigure", user_input)

    async def _key_step(self, step, user_input):
        errors = {}
        if user_input is not None:
            self.key = user_input["api_key"].strip()
            try:
                if len(self.key) != 128 or not self.key.isascii() or not self.key.isprintable():
                    raise InvalidKey()
                self.stations = await Client(async_get_clientsession(self.hass), self.key).stations()
            except InvalidKey:
                errors["base"] = "invalid_auth"
            except (ApiError, ValueError, TypeError, KeyError):
                errors["base"] = "cannot_connect"
            else:
                if not self.stations:
                    errors["base"] = "no_meters"
                elif step == "user":
                    if len(self.stations) == 1:
                        return await self._create(next(iter(self.stations)))
                    return await self.async_step_station()
                else:
                    entry = (self._get_reauth_entry() if step == "reauth_confirm"
                             else self._get_reconfigure_entry())
                    station = entry.data["station"]
                    if station in self.stations:
                        return self.async_update_reload_and_abort(
                            entry, data_updates=self._data(station),
                            reason="reauth_successful" if step == "reauth_confirm" else "reconfigure_successful",
                        )
                    errors["base"] = "wrong_station"
        return self.async_show_form(
            step_id=step, data_schema=KEY_FORM, errors=errors,
            description_placeholders={"portal_url": "https://kundenportal.bew.berlin/Datentransfer/"},
        )

    def _data(self, station):
        return {"station": station, "api_key": self.key, "meters": self.stations[station]}

    async def async_step_station(self, user_input=None):
        if user_input:
            return await self._create(user_input["station"])
        return self.async_show_form(step_id="station", data_schema=vol.Schema({
            vol.Required("station"): vol.In(list(self.stations)),
        }))

    async def _create(self, station):
        await self.async_set_unique_id(station)
        self._abort_if_unique_id_configured()
        return self.async_create_entry(title=f"BEW Fernwärme {station}", data=self._data(station))

    @staticmethod
    @callback
    def async_get_options_flow(config_entry):
        return Options()


class Options(config_entries.OptionsFlowWithReload):
    async def async_step_init(self, user_input=None):
        errors = {}
        if user_input is not None:
            if set(user_input.get("heating", [])) & set(user_input.get("water", [])):
                errors["base"] = "ambiguous"
            else:
                return self.async_create_entry(title="", data=user_input)
        meters = self.config_entry.data["meters"]
        choices = {k: f"{v['name']} ({k})" for k, v in meters.items()}
        options = self.config_entry.options
        fields = {
            vol.Required("minutes", default=options.get("minutes", DEFAULT_MINUTES)):
                vol.All(vol.Coerce(int), vol.Range(min=5, max=1440)),
        }
        for role in ("heating", "water"):
            selected = [k for k in options.get(role, []) if k in choices]
            fields[vol.Optional(role, default=selected)] = cv.multi_select(choices)
        return self.async_show_form(step_id="init", data_schema=vol.Schema(fields), errors=errors)
