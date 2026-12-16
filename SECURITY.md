# Security and privacy

Please report a security issue privately using [GitHub private vulnerability reporting](https://github.com/cybearde/ha-bew-fernwaerme/security/advisories/new).
Use invented examples. Never send a working transfer key, account details, meter or station numbers, a full Home Assistant backup, or raw API responses.

Home Assistant stores the transfer key in its config entry. Protect the configuration directory and its backups. The card reads Home Assistant entity attributes and runs locally. The integration sends the key to the BEW data transfer API over HTTPS. If a key has been disclosed, replace it in the BEW portal and reconfigure the integration promptly.

The integration-specific diagnostics include only meter count, polling interval, last update success and cursor presence. Review the entire downloaded Home Assistant diagnostics file before sharing it, including any metadata supplied by Home Assistant itself.
