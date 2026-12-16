"""Allowlist operational metadata. Never include API data or config dumps."""


async def async_get_config_entry_diagnostics(hass, entry):
    """Return coarse status without identifiers, readings, times, or credentials."""
    coordinator = entry.runtime_data
    return {
        "meter_count": len(coordinator.meters),
        "poll_minutes": int(coordinator.update_interval.total_seconds() / 60),
        "last_update_success": bool(coordinator.last_update_success),
        "has_cursor": coordinator.cursor is not None,
    }
