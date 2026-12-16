# Daily costs · Tageskosten

**Estimates only.** Meter data comes from BEW. Rates come from the dashboard configuration. The card does not retrieve a personal contract or an invoice. Costs start hidden. In the card editor choose **Usage only** or **Total including standing charge**, expand **Rates and calculation** and select the year. Choose a matching preset or enter custom net rates. Supply your own contracted flow for totals. Tap the amount for a breakdown.

**Die Kosten sind Schätzungen.** Die BEW liefert Messdaten. Preise werden auf der Karte konfiguriert. Persönliche Verträge und Rechnungen werden nicht abgerufen. Unter **Kostenanzeige** die Verbrauchskosten oder Gesamtkosten wählen. Unter **Preise und Berechnung** das Tarifjahr, ein passendes Profil oder eigene Nettopreise eintragen. Für Gesamtkosten ist der vertragliche Volumenstrom erforderlich. Ein Tipp auf den Betrag zeigt die Einzelposten.

## Rates · Preise

The optional 2026 profiles are based on [BEW PB-629](https://www.bew.berlin/binaries/content/assets/website/warme/fernwarme/q-bestandsvertrage/2026/preisblatt-fernwarme-klassik-ohne-zonung-2026.pdf) and the [2026 price notice, p. 4](https://www.bew.berlin/binaries/content/assets/website/warme/fernwarme/bekanntmachung---preisanderung-2026.pdf#page=4). They assume separate metering and a 55 K temperature difference for the base rate. Choose the version without an emissions charge only if it matches the contract. Check every field. The model supports one set of rates and one standing charge per station per calendar year.

Die optionalen Profile für 2026 gelten für Fernwärme Klassik ohne Zonung mit getrennter Messung und 55 K für den Grundpreis. Die Variante ohne Emissionspreis nur bei entsprechendem Vertrag wählen. Alle Felder mit dem Vertrag abgleichen. Je Station und Kalenderjahr ist ein Satz Preise mit einem Grundpreis möglich.

| Field / Feld | PB-629 (2026) |
| --- | ---: |
| Heating / Heizung | 8.105 ct/kWh |
| Hot water / Warmwasser | 8.860 ct/kWh |
| Emissions / Emissionen | 1.478 or 0 ct/kWh |
| Allocation factor / Zuteilungsfaktor | 0.7 |
| VAT / Umsatzsteuer | 19 % |
| Annual net rate / Jahresgrundpreis netto | 4.089 € per (L/h) |
| Contracted flow / Vertraglicher Volumenstrom | User input / Eigene Eingabe |

## Calculation · Berechnung

For each role multiply the daily kWh by its net rate plus the emissions rate times the allocation factor. Divide cents by 100 and apply VAT. For the daily standing charge multiply the annual rate by the contracted flow, apply VAT and divide by 365 or 366. A partial day or a day with zero usage counts as a full day for this charge. Values are rounded for display only. Missing readings, unknown roles or incomplete rates prevent a cost estimate. A new calendar year requires a new tariff.

Je Zählerart wird der Verbrauch in kWh mit der Summe aus Arbeitspreis und gewichtetem Emissionspreis multipliziert. Cent durch 100 teilen und Umsatzsteuer aufschlagen. Für den täglichen Grundpreis Jahrespreis mit dem vereinbarten Volumenstrom multiplizieren, Umsatzsteuer aufschlagen und durch 365 oder 366 teilen. Auch bei 0 kWh oder einem laufenden Tag zählt der volle Tagesanteil. Rundung erfolgt erst bei der Anzeige. Bei fehlenden Messwerten, unklarer Zuordnung oder unvollständigen Preisen bleibt der Betrag offen. Für ein neues Jahr sind neue Preise nötig.

The following example uses a fictional flow. Das folgende Beispiel verwendet einen erfundenen Volumenstrom.

```yaml
type: custom:fernwaerme-card
entity: sensor.fernwarme_heute
view: wochenblick
cost_mode: total
prices:
  "2026":
    profile: pb629
    flow: 64
```

Valid cost modes are `"off"`, `consumption` and `total`. Profile identifiers are `custom`, `pb629` and `pb629_no_ep`. The custom fields are `heating`, `water`, `emissions`, `factor`, `vat`, `base_rate` and `flow`. Use the visual editor to avoid unit errors.
