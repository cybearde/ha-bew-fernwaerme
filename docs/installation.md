# Installation · Einrichtung

## HACS

In HACS open the menu → **Custom repositories**. Paste the following URL and select **Integration**. Download **BEW Fernwärme**, restart Home Assistant and follow the [setup steps](../README.md#quick-start).

In HACS im Menü **Benutzerdefinierte Repositories** öffnen. Die folgende URL als Typ **Integration** hinzufügen. **BEW Fernwärme** herunterladen, Home Assistant neu starten und der [Einrichtung](../README.de.md#einrichtung) folgen.

```text
https://github.com/cybearde/ha-bew-fernwaerme
```

## Manual installation · Manuelle Installation

Download `bew_fernwaerme.zip` from [Releases](https://github.com/cybearde/ha-bew-fernwaerme/releases/latest). Extract into the Home Assistant configuration directory. Check for `/config/custom_components/bew_fernwaerme/manifest.json`, restart and add the integration. Use one installation method at a time.

Das Release-Archiv `bew_fernwaerme.zip` in das Home-Assistant-Konfigurationsverzeichnis entpacken. Die Datei `/config/custom_components/bew_fernwaerme/manifest.json` muss dort vorhanden sein. Neu starten und die Integration hinzufügen. Jeweils nur einen Installationsweg verwenden.

## Dashboard

The editor suggests a summary entity. For YAML, replace the example entity with the actual summary sensor. Use `wochenblick`, `tagesring` or `schmalband`. No additional resource URL is required.

Im Editor den passenden Summensensor der Station auswählen. Bei YAML die Beispiel-ID ersetzen. Die Karte wird automatisch registriert.

```yaml
type: custom:fernwaerme-card
entity: sensor.fernwarme_heute
view: wochenblick
cost_mode: "off"
```

## Polling · Abruf

The first refresh fetches up to 31 days of energy data and recent signals. Later refreshes share a cursor across the station's meters. Options allow 5–1440 minutes. At 15 minutes expect about 96 regular requests per station and day, plus setup, pagination, retries and reloads. Additional stations can share a key and its quota. Each station is queried as one filter. Check the current limits in [BEW Datentransfer](https://kundenportal.bew.berlin/Datentransfer/) before connecting a large station.

Der erste Abruf lädt bis zu 31 Tage Wärmemengen und aktuelle Messsignale. Danach teilen sich die Zähler einer Station einen Cursor. Einstellbar sind 5 bis 1440 Minuten. Bei 15 Minuten fallen rund 96 reguläre Anfragen je Station und Tag an. Einrichtung, Folgeseiten, erneute Versuche und Neuladen kommen hinzu. Mehrere Stationen können dasselbe Schlüsselkontingent nutzen.

BEW Datentransfer documentation v1.2.5, sections 10–13 · Stand der [BEW-Dokumentation](https://kundenportal.bew.berlin/Datentransfer/) v1.2.5, Kapitel 10–13

| Limit | Value / Wert |
| --- | ---: |
| Requests per IP in 10 seconds / Anfragen je IP in 10 Sekunden | 30 |
| Requests per minute / Anfragen pro Minute | 60 |
| Requests per key per day / Anfragen je Schlüssel und Tag | 50 000 |
| Meters per filter / Zähler je Filter | 100 |
| Readings per page / Messwerte je Seite | 10 000 |

## Troubleshooting · Fehlerhilfe

| Symptom | English | Deutsch |
| --- | --- | --- |
| 401 | Renew the key and reconfigure the integration. | Schlüssel erneuern und Integration neu konfigurieren. |
| 403 | Check the IP filter and daily quota. | IP-Filter und Tageslimit prüfen. |
| 429 | Allow the client to back off. Increase the polling interval. | Wartezeit abwarten und Abrufintervall erhöhen. |
| Missing card / Karte fehlt | Restart after installation, then refresh the browser. | Nach der Installation neu starten und Browser neu laden. |
| Assign meters / Zähler zuordnen | Assign heating and hot water under integration options. | Unter Konfigurieren Heizung und Warmwasser zuweisen. |

A transfer key is stored locally in the configuration entry. Keep it out of dashboard YAML and issue reports. Check the portal for expiration and IP restrictions. When rotating the key, update all affected stations via **Reconfigure**.

Der Schlüssel wird lokal im Konfigurationseintrag gespeichert. Er gehört weder ins Dashboard noch in Fehlerberichte. Gültigkeit und IP-Filter im Portal prüfen. Bei einem Wechsel den neuen Schlüssel für jede betroffene Station über **Neu konfigurieren** hinterlegen.
