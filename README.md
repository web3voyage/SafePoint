# SafePoint

SafePoint is a clean, map-based web app that helps people quickly find nearby essential care in unfamiliar locations.

## What it does

- Finds nearby **hospitals, pharmacies, clinics, and doctors**.
- Supports both:
  - **Current GPS location**
  - **Manual city/state search**
- Displays places on an interactive map with a **hovering popup layout** for details.
- Uses a refreshed **round SafePoint logo** and modern UI with subtle 3D card styling.

## Stack

- Vanilla HTML, CSS, JavaScript
- [Leaflet](https://leafletjs.com/) for map rendering
- OpenStreetMap services:
  - Nominatim (geocoding)
  - Overpass API (nearby places)

## Run locally

Because browsers block some API requests from direct `file://` pages, run with a simple local server:

```bash
python3 -m http.server 4173
```

Then open:

```text
http://localhost:4173
```

## Notes

- Geolocation requires user permission in the browser.
- Nearby search radius is currently set to **5km** and capped to **20 results** per query.
