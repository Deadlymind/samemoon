# SameMoon

[Open SameMoon](https://samemoon.deadlymind.com/). Pick two to four cities and find a minute when the Moon is at least 10° above every horizon. Share the selected minute by link, picture or calendar file. This branch previews changes before release.

**Moon in each city** rotates the lit side towards the Sun projected on the local sky. The texture follows the ecliptic pole, an approximation that omits libration. **Sky now** shows current directions in the selected cities. A phone with an absolute heading can turn the arrows as you turn. Hold it flat in the selected city. Magnetic north, compass calibration and screen orientation can affect the reading. Denying the sensor still leaves the true bearings. No compass readings leave your device.

**Lunar eclipses** estimates up to three future common views in ten years. It follows the geometric cone of Earth's shadow at full moons. It selects the deepest minute with all cities at least 10° up and more than 5.5% of a lunar diameter inside the umbra. It excludes penumbral and grazing events. These are approximate viewing times, unsuitable for predicting exact contacts. The phase picture does not simulate Earth's shadow.

## Start

Use the globe to choose among 20 languages. An explicit choice in a link such as `?look=new&lang=ja` comes first, followed by the saved preference, the browser languages and English. A link copied from the tool leaves the language to the recipient. The browser stores the language on this device under `loadout.language`. Once the offline files have finished loading, you can return in the chosen language or English. City names come from the supplied geographical data.

The two designs share the language files in `locales/`. The release workflow prepares localized search pages for each design and checks their metadata and share pictures. The interface also works directly from the local server without a packaging step.

Run `node tools/serve.mjs` and open [SameMoon on this computer](http://127.0.0.1:4404/). No build, packages or accounts are needed. The server listens on loopback. A local link requires the app at that same address on the other device.

The static site needs JavaScript modules and a current browser with time zone data. After the first visit the service worker caches the app and city list on localhost or HTTPS. Clearing site data removes that copy.

## How the plan works

The browser stores the latest cloud reply locally for reuse for up to six hours. SameMoon removes expired replies while open. If the page is suspended or closed at expiry, it removes the old reply when it wakes or next opens. You can clear site data in the browser at any time.

- The search starts at the next whole UTC minute. It checks seven days, skipping minutes where even 0.30° of lunar motion per minute would leave the Moon too low. The calculation uses city centres, an oblate Earth and airless positions. It cannot see hills, buildings or haze.
- The score favours darkness in both cities, elevation, illumination, earlier opportunities and convenient five-minute marks. The app calls a sky dark when the Sun is at least 9° below the horizon. It prefers alternatives at least 16 hours apart and relaxes this for short windows. Fewer than three usable minutes means fewer choices.
- If the week is empty the app gives both local dates of the first overlap, then ranks the week beginning there. The look-ahead stops at 19 years. Cities more than 160° apart cannot share a view 10° high. Far-future times depend on time zone rules and are less reliable.
- Times use the browser’s IANA time zone data, including the UTC offset at the chosen moment. The calendar event lasts one minute and uses UTC. The central drawing shows a conventional Moon phase. The skyline is decorative.
- The Paris and New York example uses a real calculation on the current date. The lunar drawing, buildings, stars and reflections are drawn in the browser.

## Privacy and data

No location or account is requested. City IDs and the UTC minute travel in the link fragment after `#`. Anyone who has the link can read them. The fragment stays out of requests to the site.

Only pressing **Check clouds** or **Update clouds** sends city coordinates to [Open-Meteo](https://open-meteo.com/). That service also sees the visitor’s IP address. SameMoon requests nine calendar days to cover the nearest hour throughout the next seven days, including late-night checks. It reuses the last response for up to six hours if it still covers the full week. A time you pick stays selected when the forecast arrives. Forecasts are uncertain. The free service is for non-commercial use within its [published limits](https://open-meteo.com/en/terms). The forecast data are [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The searchable list uses 34,319 places adapted from [GeoNames cities15000](https://download.geonames.org/export/dump/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Entries are sorted by source population. Only names, IDs, country, some regional codes, coordinates and time zones remain. Most coordinates are rounded to three decimals. The eight reference cities use the coordinates in [the proof](tests/sites.mjs). New York City is labelled New York.

## Checks

Run `node tests/proof.mjs` to compare against saved [NASA/JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) answers. Each of eight sites has 30 instants spread over 2027 for each body, including daytime, below-horizon views and a Moon above 80°. All 480 centre elevations and all 480 compass directions are checked.

| Worst absolute error | Elevation | Azimuth |
| --- | ---: | ---: |
| Moon | 0.02183° | 0.09706° |
| Sun | 0.00372° | 0.01385° |
| Allowed | 0.5° | 1° |

All 20 clock readings passed immediately before and at 10 seasonal clock changes in Paris, New York, Anchorage, Sydney and Lord Howe Island. The JPL fixtures contain the full response, signature and exact [Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html) URL. They use observer quantity 4, airless apparent coordinates, zero site elevation and a 295-hour step starting 1 January 2027 at 03:17 UTC. The separate `tests/capture.mjs` was used for acquisition. It skips existing files and is never invoked by the app or tests.

`node tests/planning.mjs` checks the city data, sharing, an impossible pair, calendar encoding, ranking and the first future overlap against every minute. The saved cloud fixture is synthetic, with one clear interval amid full cloud. Tests never request live forecasts.

Every push to main runs the checks and a Playwright exercise in Chromium, Firefox and WebKit in [GitHub Actions](https://github.com/Deadlymind/samemoon/actions). A successful run updates the `live` release archive and checksum. Only the CI runner installs test dependencies.

## Not tested

Real sky visibility at the chosen moment, compass readings on physical phones, live forecasts, external eclipse tables, calendar imports in native apps and long-term cache retention remain unverified. The numerical comparison covers the stated sites and dates only.
