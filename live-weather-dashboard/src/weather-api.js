(function (globalScope) {
  "use strict";

  const BASE_URL = "https://api.openweathermap.org/data/2.5";
  const DEFAULT_TIMEOUT_MS = 10000;

  class WeatherApiError extends Error {
    constructor(message, code, status = 0) {
      super(message);
      this.name = "WeatherApiError";
      this.code = code;
      this.status = status;
    }
  }

  function buildEndpointUrl(endpoint, params) {
    const url = new URL(`${BASE_URL}/${endpoint}`);
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    });
    return url.toString();
  }

  function mapHttpError(status, apiMessage) {
    const detail = apiMessage ? ` (${apiMessage})` : "";
    if (status === 401) {
      return new WeatherApiError(
        `Invalid or inactive OpenWeatherMap API key${detail}. Please check your key or switch to Demo Mode.`,
        "UNAUTHORIZED",
        status
      );
    }
    if (status === 404) {
      return new WeatherApiError(
        `City not found${detail}. Check the spelling or include a country code like "Paris,FR".`,
        "NOT_FOUND",
        status
      );
    }
    if (status === 429) {
      return new WeatherApiError(
        "OpenWeatherMap API rate limit reached. Please wait a moment and try again.",
        "RATE_LIMIT",
        status
      );
    }
    if (status >= 500) {
      return new WeatherApiError(
        `OpenWeatherMap service is temporarily unavailable (${status}).`,
        "SERVER",
        status
      );
    }
    return new WeatherApiError(
      `Request failed with status ${status}${detail}.`,
      "HTTP_ERROR",
      status
    );
  }

  async function fetchJsonWithTimeout(url, externalSignal, timeoutMs = DEFAULT_TIMEOUT_MS) {
    const controller = new AbortController();
    let timedOut = false;

    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }

    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      const response = await fetch(url, { signal: controller.signal });
      let payload = null;
      try {
        payload = await response.json();
      } catch (_parseErr) {
        payload = null;
      }

      if (!response.ok) {
        throw mapHttpError(response.status, payload && payload.message);
      }

      if (!payload || typeof payload !== "object") {
        throw new WeatherApiError("Received an unexpected empty response from OpenWeatherMap.", "INVALID_JSON");
      }

      return payload;
    } catch (error) {
      if (error instanceof WeatherApiError) {
        throw error;
      }
      if (error && error.name === "AbortError") {
        if (timedOut) {
          throw new WeatherApiError(
            "Request timed out while contacting OpenWeatherMap. Check your connection and retry.",
            "TIMEOUT"
          );
        }
        throw error;
      }
      throw new WeatherApiError(
        "Network error: unable to reach OpenWeatherMap. Check your internet connection.",
        "NETWORK"
      );
    } finally {
      clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener("abort", onExternalAbort);
      }
    }
  }

  async function fetchCityWeather(city, options) {
    const { apiKey, units = "metric", signal } = options || {};
    const trimmedCity = (city || "").trim();

    if (!trimmedCity) {
      throw new WeatherApiError("Please enter a city name to search.", "VALIDATION");
    }
    if (!apiKey || !apiKey.trim()) {
      throw new WeatherApiError(
        "No OpenWeatherMap API key is configured. Add one in API Key settings or enable Demo Mode.",
        "UNAUTHORIZED",
        401
      );
    }

    const common = { q: trimmedCity, units, appid: apiKey.trim() };
    const currentUrl = buildEndpointUrl("weather", common);
    const forecastUrl = buildEndpointUrl("forecast", common);

    const [current, forecast] = await Promise.all([
      fetchJsonWithTimeout(currentUrl, signal),
      fetchJsonWithTimeout(forecastUrl, signal)
    ]);

    return { current, forecast };
  }

  async function fetchCoordsWeather(lat, lon, options) {
    const { apiKey, units = "metric", signal } = options || {};
    if (!apiKey || !apiKey.trim()) {
      throw new WeatherApiError(
        "No OpenWeatherMap API key is configured. Add one in API Key settings or enable Demo Mode.",
        "UNAUTHORIZED",
        401
      );
    }

    const common = { lat, lon, units, appid: apiKey.trim() };
    const currentUrl = buildEndpointUrl("weather", common);
    const forecastUrl = buildEndpointUrl("forecast", common);

    const [current, forecast] = await Promise.all([
      fetchJsonWithTimeout(currentUrl, signal),
      fetchJsonWithTimeout(forecastUrl, signal)
    ]);

    return { current, forecast };
  }

  /**
   * Condenses OpenWeatherMap's 3-hour /forecast list (up to 40 entries)
   * into 5 daily summary cards using the city's UTC timezone offset.
   */
  function summarizeFiveDayForecast(forecastJson) {
    const list = Array.isArray(forecastJson && forecastJson.list) ? forecastJson.list : [];
    const tzOffsetSec =
      forecastJson && forecastJson.city && typeof forecastJson.city.timezone === "number"
        ? forecastJson.city.timezone
        : 0;

    const nowLocalMs = Date.now() + tzOffsetSec * 1000;
    const todayKey = new Date(nowLocalMs).toISOString().slice(0, 10);

    const buckets = new Map();

    list.forEach((entry) => {
      if (!entry || typeof entry.dt !== "number" || !entry.main) return;
      const localDate = new Date((entry.dt + tzOffsetSec) * 1000);
      const dateKey = localDate.toISOString().slice(0, 10);
      const localHour = localDate.getUTCHours();

      if (!buckets.has(dateKey)) {
        buckets.set(dateKey, {
          dateKey,
          localDate,
          entries: []
        });
      }
      buckets.get(dateKey).entries.push({ entry, localHour });
    });

    const allDays = Array.from(buckets.values());
    const upcomingDays = allDays.filter((day) => day.dateKey > todayKey);
    const selectedDays = (upcomingDays.length >= 5 ? upcomingDays : allDays).slice(0, 5);

    return selectedDays.map((day) => {
      let minTemp = Infinity;
      let maxTemp = -Infinity;
      let humiditySum = 0;
      let windSum = 0;
      let representative = day.entries[0];
      let bestHourDiff = Infinity;

      day.entries.forEach((item) => {
        const { main, wind } = item.entry;
        const low = typeof main.temp_min === "number" ? main.temp_min : main.temp;
        const high = typeof main.temp_max === "number" ? main.temp_max : main.temp;
        if (low < minTemp) minTemp = low;
        if (high > maxTemp) maxTemp = high;

        humiditySum += typeof main.humidity === "number" ? main.humidity : 0;
        windSum += wind && typeof wind.speed === "number" ? wind.speed : 0;

        const diffFromMidday = Math.abs(item.localHour - 12);
        if (diffFromMidday < bestHourDiff) {
          bestHourDiff = diffFromMidday;
          representative = item;
        }
      });

      const weatherInfo =
        representative &&
        Array.isArray(representative.entry.weather) &&
        representative.entry.weather[0]
          ? representative.entry.weather[0]
          : { main: "Clear", description: "clear sky", icon: "01d" };

      const count = day.entries.length || 1;
      const weekday = day.localDate.toLocaleDateString("en-US", {
        weekday: "short",
        timeZone: "UTC"
      });
      const dateLabel = day.localDate.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC"
      });

      return {
        dateKey: day.dateKey,
        weekday,
        dateLabel,
        tempMax: Math.round(maxTemp),
        tempMin: Math.round(minTemp),
        humidity: Math.round(humiditySum / count),
        windSpeed: Number((windSum / count).toFixed(1)),
        condition: weatherInfo.main,
        description: weatherInfo.description,
        icon: weatherInfo.icon
      };
    });
  }

  function getIconUrl(iconCode) {
    return `https://openweathermap.org/img/wn/${encodeURIComponent(iconCode || "01d")}@2x.png`;
  }

  globalScope.WeatherAPI = {
    WeatherApiError,
    buildEndpointUrl,
    fetchCityWeather,
    fetchCoordsWeather,
    summarizeFiveDayForecast,
    getIconUrl
  };
})(typeof window !== "undefined" ? window : globalThis);
