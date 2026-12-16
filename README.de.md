<div align="center">
  <img src="custom_components/bew_fernwaerme/brand/icon.png" width="82" alt="">
  <h1>BEW Fernwärme für Home Assistant</h1>
  <p>Heizung und Warmwasser in Berlin auf dem eigenen Dashboard verfolgen.</p>

[English](README.md) · [Installation](docs/installation.md) · [Kostenberechnung](docs/tariffs.md) · [Versionen](https://github.com/cybearde/ha-bew-fernwaerme/releases)

<img src="docs/screenshots/wochenblick.png" width="414" alt="Wochenblick mit Heizung und Warmwasser">
</div>

Dieses unabhängige Community-Projekt liest Fernwärmezähler über den Datentransfer der Berliner Energie und Wärme (BEW). Die Dashboard-Karte wird automatisch mitgeliefert. Das Projekt steht in keiner offiziellen Verbindung zur BEW.

## Einrichtung

1. Home Assistant ab 2026.9.1 und einen freigeschalteten Datentransfer für den eigenen Zähler bereithalten. Unter [Meine BEW → Datentransfer](https://kundenportal.bew.berlin/Datentransfer/) einen Transfer-Key erzeugen.
2. Das [Repository in HACS hinzufügen](https://my.home-assistant.io/redirect/hacs_repository/?owner=cybearde&repository=ha-bew-fernwaerme&category=integration), **BEW Fernwärme** herunterladen und Home Assistant neu starten. Alternativ ist eine [manuelle Installation](docs/installation.md) möglich.
3. Unter **Einstellungen → Geräte & Dienste → Integration hinzufügen** nach **BEW Fernwärme** suchen. Schlüssel eintragen und bei Bedarf Station auswählen. Weitere Stationen einzeln hinzufügen.
4. Dashboard neu laden, die Karte **BEW Fernwärme** hinzufügen und den Summensensor der Station wählen.

## Karte bedienen

Der Wochenblick zeigt sieben oder 30 Tage. Tippen auf einen Balken wählt den Tag aus, erneutes Tippen kehrt zu heute zurück. Im Tagesring und Schmalband öffnet **Verlauf** die Balkenansicht. Ein Tipp auf den Titel öffnet die Sensordetails. Alle Beispiele zeigen erfundene Messwerte.

| Tagesring | Schmalband |
| --- | --- |
| ![Tagesring](docs/screenshots/tagesring.png) | ![Schmalband](docs/screenshots/schmalband.png) |

**Kosten sind standardmäßig ausgeblendet.** Im Karteneditor lassen sich Verbrauchskosten oder Gesamtkosten mit täglichem Grundpreisanteil einblenden. Die [Preise](docs/tariffs.md) müssen zum jeweiligen Vertrag und Tarifjahr passen. Ein Tipp auf den Betrag zeigt die Aufschlüsselung.

<details><summary>Beispiel mit Tageskosten</summary>
<img src="docs/screenshots/costs.png" width="414" alt="Aufschlüsselung der geschätzten Tageskosten">
</details>

## Sensoren und Datenqualität

Pro Zähler gibt es Wärmemenge, Leistung, Vorlauf, Rücklauf, Durchfluss, Volumen, Messzeit und Tagesverbrauch. Der Summensensor fasst die Station zusammen. Für Langzeitstatistiken eignen sich die kumulierten Wärmemengen. Warmwasser bezeichnet die Wärme zur Trinkwassererwärmung. Das Volumen bezieht sich auf das Wärmeträgermedium.

Für jeden Berliner Tageswechsel zählt der nächstgelegene Stand innerhalb von 20 Minuten. Lücken und Rücksprünge können Tageswerte verhindern. Der laufende Tag endet am letzten verfügbaren Messpunkt. Die Karte kennzeichnet über zwei Stunden alte Daten. Fehlende Werte bleiben offen.

Das Abrufintervall beträgt anfangs 15 Minuten. In den Integrationsoptionen lassen sich das Intervall und die Zählerzuordnung ändern. [Hinweise zu Limits und Fehlern](docs/installation.md) helfen bei der Einrichtung.

[Datenschutz](SECURITY.md) · [Mitwirken](CONTRIBUTING.md) · [Änderungen](CHANGELOG.md) · [MIT-Lizenz](LICENSE)
