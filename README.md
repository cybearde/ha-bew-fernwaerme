<div align="center">
  <img src="custom_components/bew_fernwaerme/brand/icon.png" width="82" alt="">
  <h1>BEW Fernwärme for Home Assistant</h1>
  <p>Track district heating and hot water in Berlin, from the meter to your wall panel.</p>

[Deutsch](README.de.md) · [Installation](docs/installation.md) · [Cost estimates](docs/tariffs.md) · [Releases](https://github.com/cybearde/ha-bew-fernwaerme/releases)

[![Tests](https://github.com/cybearde/ha-bew-fernwaerme/actions/workflows/tests.yml/badge.svg)](https://github.com/cybearde/ha-bew-fernwaerme/actions/workflows/tests.yml)
[![Validate](https://github.com/cybearde/ha-bew-fernwaerme/actions/workflows/validate.yml/badge.svg)](https://github.com/cybearde/ha-bew-fernwaerme/actions/workflows/validate.yml)
[![MIT](https://img.shields.io/badge/license-MIT-309c86)](LICENSE)

<img src="docs/screenshots/wochenblick.png" width="414" alt="Weekly view with stacked heating and hot water bars">
</div>

An independent community integration for customers of Berliner Energie und Wärme (BEW). Each station uses your own BEW data transfer key. The dashboard card is bundled with the integration. No separate frontend installation is needed. This project has no affiliation with BEW.

## Quick start

1. Check that [Meine BEW → Datentransfer](https://kundenportal.bew.berlin/Datentransfer/) is enabled for your smart meter and create a transfer key. Home Assistant 2026.9.1 or later is required.
2. [Add the custom repository to HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=cybearde&repository=ha-bew-fernwaerme&category=integration), download **BEW Fernwärme** and restart Home Assistant. [Manual installation](docs/installation.md) is also supported.
3. In **Settings → Devices & services → Add integration**, select **BEW Fernwärme**. Enter the key and choose a station if prompted. Repeat for additional stations.
4. Reload the dashboard, add **BEW Fernwärme** and select the station's summary sensor. The visual editor includes three layouts and optional costs.

## Read the dashboard

Tap a bar for that day's readings, tap again for today, or switch between 7 and 30 days. The two compact layouts have an expandable history. Tap the title for sensor details. Screenshots use invented data.

| Daily ring | Compact bar |
| --- | --- |
| ![Daily ring](docs/screenshots/tagesring.png) | ![Compact bar](docs/screenshots/schmalband.png) |

**Costs are off by default.** Choose usage only or include the daily standing charge. Configure rates for each calendar year and tap the amount to see a breakdown. The optional [tariff profiles](docs/tariffs.md) require verification against your own agreement. All amounts are estimates.

<details><summary>Example with daily costs</summary>
<img src="docs/screenshots/costs.png" width="414" alt="Breakdown with synthetic prices and usage">
</details>

## Sensors and polling

Each meter exposes cumulative energy, heat output, supply and return temperatures, flow, volume, measurement time and today's energy. One station summary combines daily values. For long-term statistics use the cumulative energy sensors. The hot water reading represents heat used to warm water. Volume measures the heat transfer medium.

The integration uses the reading within 20 minutes nearest each Berlin midnight. Gaps and counter resets leave affected days unavailable. Today's figure ends at the latest sample. The card flags readings over two hours old. A missing reading is never counted as zero.

Polling defaults to 15 minutes. Change it in the integration options, where you can also assign heating and hot water meters. Read the [setup, polling and troubleshooting guide](docs/installation.md) before shortening the interval.

[Privacy and security](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE)
