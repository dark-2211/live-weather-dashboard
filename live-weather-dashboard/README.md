# Live Weather Dashboard

A responsive, vanilla HTML/CSS/JavaScript weather dashboard that fetches real-time conditions and a 5-day forecast from the OpenWeatherMap REST API using `fetch()`, `async/await`, and dynamic DOM updates.

## Features
- **Live OpenWeatherMap Integration**: Concurrently fetches current weather (`/data/2.5/weather`) and 5-day / 3-hour forecast (`/data/2.5/forecast`) via `Promise.all` and `AbortController`.
- **Key Metrics**: Displays live temperature, feels-like temperature, city name & country badge, local observation time, weather icon (with SVG fallback), humidity percentage, wind speed & direction, high/low range, pressure, and visibility.
- **5-Day Forecast Cards**: Condenses 3-hour forecast intervals into 5 daily summary cards with daily high/low temperatures, midday weather condition & icon, average humidity, and wind speed.
- **Loading & Network Error Handling**: Shows a spinner during fetches, handles HTTP 401/404/429/5xx, request timeouts, and offline network errors, and offers one-click Retry or Demo Mode fallback.
- **In-App API Key & Demo Mode**: Paste and save your OpenWeatherMap API key into `localStorage` from the **API Key** panel, or explore immediately using the built-in Demo Mode.
- **Unit Toggle & Geolocation**: Switch between `°C` (`metric`) and `°F` (`imperial`), use quick-pick recent cities, or load weather by browser geolocation.

## Running Locally
You can open `index.html` directly in any modern browser, or serve the folder locally:

```bash
npx serve .
```

To switch from Demo Mode to live data, click **API Key** in the top bar, paste your OpenWeatherMap API key, and click **Save Key & Go Live**.
