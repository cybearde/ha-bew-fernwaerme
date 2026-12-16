"""Meter entities and a compact summary for the dashboard."""
from datetime import datetime, timezone

from homeassistant.components.sensor import SensorDeviceClass as DeviceClass
from homeassistant.components.sensor import SensorEntity, SensorStateClass
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .api import DOMAIN
from .readings import BERLIN, meter_role

METRICS = {
    "energy": ("Wärmemenge", DeviceClass.ENERGY, "kWh"),
    "power": ("Leistung", DeviceClass.POWER, "kW"),
    "supply": ("Vorlauf", DeviceClass.TEMPERATURE, "°C"),
    "return": ("Rücklauf", DeviceClass.TEMPERATURE, "°C"),
    "flow": ("Durchfluss", DeviceClass.VOLUME_FLOW_RATE, "L/h"),
    "volume": ("Volumen", DeviceClass.VOLUME, "m³"),
    "time": ("Letzte Messung", DeviceClass.TIMESTAMP, None),
    "today": ("Heute", DeviceClass.ENERGY, "kWh"),
}


async def async_setup_entry(hass, entry, async_add_entities):
    coordinator = entry.runtime_data
    entities = [Summary(coordinator)]
    for number in coordinator.meters:
        entities.extend(MeterSensor(coordinator, number, metric) for metric in METRICS)
    async_add_entities(entities)


def today():
    return datetime.now(BERLIN).date().isoformat()


class MeterSensor(CoordinatorEntity, SensorEntity):
    _attr_has_entity_name = True

    def __init__(self, coordinator, number, metric):
        super().__init__(coordinator)
        self.number = number
        self.metric = metric
        self._attr_unique_id = f"{coordinator.station}_{number}_{metric}"
        name = coordinator.meters[number]["name"]
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, f"{coordinator.station}_{number}")},
            manufacturer="BEW", name=f"Fernwärme {name}", serial_number=number,
        )
        self._attr_translation_key = metric
        _, self._attr_device_class, self._attr_native_unit_of_measurement = METRICS[metric]
        if metric in ("energy", "volume"):
            self._attr_state_class = SensorStateClass.TOTAL_INCREASING
        elif metric not in ("time", "today"):
            self._attr_state_class = SensorStateClass.MEASUREMENT

    @property
    def native_value(self):
        item = self.coordinator.data[self.number]
        if self.metric == "today":
            return item["days"].get(today())
        if self.metric == "time":
            if "energy" in item["latest"]:
                return datetime.fromtimestamp(item["latest"]["energy"][0], timezone.utc)
            return None
        reading = item["latest"].get(self.metric)
        if reading is None:
            return None
        if self.metric not in ("energy", "volume") and datetime.now(timezone.utc).timestamp() - reading[0] > 7200:
            return None
        return reading[1]


class Summary(CoordinatorEntity, SensorEntity):
    _attr_has_entity_name = True
    _attr_translation_key = "summary"
    _attr_icon = "mdi:radiator"
    _attr_native_unit_of_measurement = "kWh"
    _attr_device_class = DeviceClass.ENERGY
    _unrecorded_attributes = frozenset({"meters"})

    def __init__(self, coordinator):
        super().__init__(coordinator)
        self._attr_unique_id = f"{coordinator.station}_summary"

    @property
    def native_value(self):
        values = [item["days"].get(today()) for item in self.coordinator.data.values()]
        return None if None in values else round(sum(values), 3)

    @property
    def extra_state_attributes(self):
        meters = []
        for number, item in self.coordinator.data.items():
            latest = item["latest"]
            name = self.coordinator.meters[number]["name"]
            meters.append({
                "name": name,
                "role": meter_role(number, name, self.coordinator.config_entry.options),
                "days": item["days"],
                "timestamp": latest.get("energy", (None,))[0],
                "power": latest.get("power", (None, None))[1],
                "power_timestamp": latest.get("power", (None,))[0],
            })
        return {"meters": meters, "interval_minutes": self.coordinator.update_interval.total_seconds() / 60}
