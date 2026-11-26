(function () {
  "use strict";

  const STORAGE_KEYS = {
    API_KEY: "owm_api_key",
    DEMO_MODE: "owm_demo_mode",
    UNITS: "owm_units",
    LAST_CITY: "owm_last_city",
    RECENT_CITIES: "owm_recent_cities"
  };

  const state = {
    apiKey: localStorage.getItem(STORAGE_KEYS.API_KEY) || "",
    demoMode:
      localStorage.getItem(STORAGE_KEYS.DEMO_MODE) !== null
        ? localStorage.getItem(STORAGE_KEYS.DEMO_MODE) === "true"
        : !(localStorage.getItem(STORAGE_KEYS.API_KEY) || "").trim(),
    units: localStorage.getItem(STORAGE_KEYS.UNITS) || "metric",
    lastCity: localStorage.getItem(STORAGE_KEYS.LAST_CITY) || "London",
    lastQueryType: "city",
    lastCoords: null,
    recentCities: loadRecentCities(),
    activeController: null
  };

  const dom = {
    modeBadge: document.getElementById("modeBadge"),
    unitMetricBtn: document.getElementById("unitMetricBtn"),
    unitImperialBtn: document.getElementById("unitImperialBtn"),
    toggleSettingsBtn: document.getElementById("toggleSettingsBtn"),
    apiSettingsPanel: document.getElementById("apiSettingsPanel"),
    demoModeToggle: document.getElementById("demoModeToggle"),
    apiKeyForm: document.getElementById("apiKeyForm"),
    apiKeyInput: document.getElementById("apiKeyInput"),
    toggleKeyVisibilityBtn: document.getElementById("toggleKeyVisibilityBtn"),
    clearApiKeyBtn: document.getElementById("clearApiKeyBtn"),
    settingsStatus: document.getElementById("settingsStatus"),
    searchForm: document.getElementById("searchForm"),
    cityInput: document.getElementById("cityInput"),
    searchBtn: document.getElementById("searchBtn"),
    geoBtn: document.getElementById("geoBtn"),
    recentCities: document.getElementById("recentCities"),
    loadingState: document.getElementById("loadingState"),
    loadingText: document.getElementById("loadingText"),
    errorBanner: document.getElementById("errorBanner"),
    errorTitle: document.getElementById("errorTitle"),
    errorMessage: document.getElementById("errorMessage"),
    retryBtn: document.getElementById("retryBtn"),
    useDemoFallbackBtn: document.getElementById("useDemoFallbackBtn"),
    weatherContent: document.getElementById("weatherContent"),
    cityName: document.getElementById("cityName"),
    countryBadge: document.getElementById("countryBadge"),
    observedAt: document.getElementById("observedAt"),
    weatherDescription: document.getElementById("weatherDescription"),
    weatherIcon: document.getElementById("weatherIcon"),
    weatherSvgFallback: document.getElementById("weatherSvgFallback"),
    currentTemp: document.getElementById("currentTemp"),
    feelsLike: document.getElementById("feelsLike"),
    humidityValue: document.getElementById("humidityValue"),
    windValue: document.getElementById("windValue"),
    windDirection: document.getElementById("windDirection"),
    tempRangeValue: document.getElementById("tempRangeValue"),
    pressureValue: document.getElementById("pressureValue"),
    visibilityValue: document.getElementById("visibilityValue"),
    forecastSourceNote: document.getElementById("forecastSourceNote"),
    forecastGrid: document.getElementById("forecastGrid")
  };

  function loadRecentCities() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.RECENT_CITIES) || "[]");
      if (Array.isArray(saved) && saved.length > 0) {
        return saved;
      }
    } catch (_err) {
      // Fallback to preset list below
    }
    return [...window.WeatherDemo.PRESET_CITY_NAMES];
  }

  function saveRecentCity(cityName) {
    const clean = (cityName || "").trim();
    if (!clean) return;
    const filtered = state.recentCities.filter(
      (item) => item.toLowerCase() !== clean.toLowerCase()
    );
    state.recentCities = [clean, ...filtered].slice(0, 6);
    localStorage.setItem(STORAGE_KEYS.RECENT_CITIES, JSON.stringify(state.recentCities));
    renderRecentCities();
  }

  function renderRecentCities() {
    dom.recentCities.replaceChildren();
    state.recentCities.forEach((city) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chip";
      button.textContent = city;
      button.addEventListener("click", () => {
        dom.cityInput.value = city;
        loadWeatherByCity(city);
      });
      dom.recentCities.appendChild(button);
    });
  }

  function formatWindDirection(deg) {
    if (typeof deg !== "number" || Number.isNaN(deg)) return "Direction --";
    const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    const idx = Math.round(((deg % 360) / 45)) % 8;
    return `From ${dirs[idx]} (${Math.round(deg)}°)`;
  }

  function formatLocalTime(dtSec, tzOffsetSec) {
    const ts = (dtSec + (tzOffsetSec || 0)) * 1000;
    return new Date(ts).toLocaleString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC"
    });
  }

  function resolveTheme(iconCode) {
    const code = (iconCode || "01d").slice(0, 2);
    if (code === "01") return iconCode.endsWith("n") ? "clear-night" : "clear-day";
    if (code === "02" || code === "03" || code === "04") return "clouds";
    if (code === "09" || code === "10") return "rain";
    if (code === "11") return "storm";
    if (code === "13") return "snow";
    return "clouds";
  }

  function setLoading(isLoading, message) {
    dom.loadingState.hidden = !isLoading;
    dom.weatherContent.classList.toggle("is-loading", isLoading);
    dom.searchBtn.disabled = isLoading;
    dom.geoBtn.disabled = isLoading;
    if (message) {
      dom.loadingText.textContent = message;
    }
  }

  function showError(title, message, offerDemoFallback = false) {
    dom.errorTitle.textContent = title;
    dom.errorMessage.textContent = message;
    dom.useDemoFallbackBtn.hidden = !offerDemoFallback;
    dom.errorBanner.hidden = false;
  }

  function clearError() {
    dom.errorBanner.hidden = true;
  }

  function syncModeAndUnitUI() {
    dom.demoModeToggle.checked = state.demoMode;
    dom.apiKeyInput.value = state.apiKey;

    if (state.demoMode) {
      dom.modeBadge.textContent = "Demo Mode";
      dom.modeBadge.className = "mode-badge mode-badge--demo";
      dom.forecastSourceNote.textContent = "Simulated 5-day forecast (Demo Mode)";
    } else {
      dom.modeBadge.textContent = "Live API";
      dom.modeBadge.className = "mode-badge mode-badge--live";
      dom.forecastSourceNote.textContent = "Live OpenWeatherMap 5-day / 3-hour forecast";
    }

    const isMetric = state.units === "metric";
    dom.unitMetricBtn.classList.toggle("is-active", isMetric);
    dom.unitMetricBtn.setAttribute("aria-pressed", String(isMetric));
    dom.unitImperialBtn.classList.toggle("is-active", !isMetric);
    dom.unitImperialBtn.setAttribute("aria-pressed", String(!isMetric));
  }

  function renderIcon(imgEl, fallbackEl, iconCode, altText) {
    fallbackEl.innerHTML = window.WeatherDemo.getWeatherSvgMarkup(iconCode);

    if (state.demoMode || !navigator.onLine) {
      imgEl.hidden = true;
      fallbackEl.hidden = false;
      return;
    }

    imgEl.alt = altText;
    imgEl.hidden = false;
    fallbackEl.hidden = true;
    imgEl.onerror = () => {
      imgEl.hidden = true;
      fallbackEl.hidden = false;
    };
    imgEl.src = window.WeatherAPI.getIconUrl(iconCode);
  }

  function renderWeatherDashboard(current, forecast) {
    const unitSymbol = state.units === "metric" ? "°C" : "°F";
    const windUnit = state.units === "metric" ? "m/s" : "mph";
    const weather = Array.isArray(current.weather) && current.weather[0]
      ? current.weather[0]
      : { main: "Clear", description: "clear sky", icon: "01d" };

    document.body.setAttribute("data-weather", resolveTheme(weather.icon));

    dom.cityName.textContent = current.name || "Unknown City";
    dom.countryBadge.textContent = (current.sys && current.sys.country) || "--";
    dom.observedAt.textContent = `Local time: ${formatLocalTime(current.dt, current.timezone)}`;
    dom.weatherDescription.textContent = weather.description || weather.main;

    renderIcon(dom.weatherIcon, dom.weatherSvgFallback, weather.icon, weather.description || "Weather icon");

    dom.currentTemp.textContent = `${Math.round(current.main.temp)}${unitSymbol}`;
    dom.feelsLike.textContent = `Feels like ${Math.round(current.main.feels_like)}${unitSymbol}`;
    dom.humidityValue.textContent = `${current.main.humidity}%`;
    dom.windValue.textContent = `${Number(current.wind.speed).toFixed(1)} ${windUnit}`;
    dom.windDirection.textContent = formatWindDirection(current.wind.deg);
    dom.tempRangeValue.textContent = `${Math.round(current.main.temp_max)}° / ${Math.round(current.main.temp_min)}°`;
    dom.pressureValue.textContent = `${current.main.pressure} hPa`;

    const visibilityKm =
      typeof current.visibility === "number"
        ? `${(current.visibility / 1000).toFixed(1)} km`
        : "--";
    dom.visibilityValue.textContent = `Visibility ${visibilityKm}`;

    renderForecastCards(forecast, unitSymbol, windUnit);
  }

  function renderForecastCards(forecastJson, unitSymbol, windUnit) {
    const days = window.WeatherAPI.summarizeFiveDayForecast(forecastJson);
    dom.forecastGrid.replaceChildren();

    days.forEach((day) => {
      const card = document.createElement("article");
      card.className = "forecast-card";

      const dayEl = document.createElement("div");
      dayEl.className = "forecast-day";
      dayEl.textContent = day.weekday;

      const dateEl = document.createElement("div");
      dateEl.className = "forecast-date";
      dateEl.textContent = day.dateLabel;

      const iconBox = document.createElement("div");
      iconBox.className = "forecast-icon-box";
      const img = document.createElement("img");
      img.width = 60;
      img.height = 60;
      const svgFallback = document.createElement("div");
      renderIcon(img, svgFallback, day.icon, day.description);
      iconBox.append(img, svgFallback);

      const condEl = document.createElement("div");
      condEl.className = "forecast-condition";
      condEl.textContent = day.description;

      const tempsEl = document.createElement("div");
      tempsEl.className = "forecast-temps";
      const highEl = document.createElement("span");
      highEl.className = "forecast-high";
      highEl.textContent = `${day.tempMax}${unitSymbol}`;
      const lowEl = document.createElement("span");
      lowEl.className = "forecast-low";
      lowEl.textContent = `${day.tempMin}${unitSymbol}`;
      tempsEl.append(highEl, lowEl);

      const metaEl = document.createElement("div");
      metaEl.className = "forecast-meta";
      const humSpan = document.createElement("span");
      humSpan.textContent = `Hum ${day.humidity}%`;
      const windSpan = document.createElement("span");
      windSpan.textContent = `${day.windSpeed} ${windUnit}`;
      metaEl.append(humSpan, windSpan);

      card.append(dayEl, dateEl, iconBox, condEl, tempsEl, metaEl);
      dom.forecastGrid.appendChild(card);
    });
  }

  function cancelInFlightRequest() {
    if (state.activeController) {
      state.activeController.abort();
      state.activeController = null;
    }
  }

  async function loadWeatherByCity(city) {
    const trimmed = (city || "").trim();
    if (!trimmed) {
      showError("City Required", "Please enter a city name before searching.");
      dom.cityInput.focus();
      return;
    }

    cancelInFlightRequest();
    const controller = new AbortController();
    state.activeController = controller;
    state.lastQueryType = "city";
    state.lastCity = trimmed;
    localStorage.setItem(STORAGE_KEYS.LAST_CITY, trimmed);

    clearError();
    setLoading(true, `Fetching weather for "${trimmed}"...`);

    try {
      let data;
      if (state.demoMode) {
        await new Promise((resolve) => setTimeout(resolve, 380));
        if (controller.signal.aborted) return;
        data = window.WeatherDemo.buildDemoPayload(trimmed, state.units);
      } else {
        data = await window.WeatherAPI.fetchCityWeather(trimmed, {
          apiKey: state.apiKey,
          units: state.units,
          signal: controller.signal
        });
      }

      renderWeatherDashboard(data.current, data.forecast);
      saveRecentCity(data.current.name || trimmed);
    } catch (error) {
      if (error && error.name === "AbortError") return;
      const canFallback =
        error.code === "UNAUTHORIZED" || error.code === "NETWORK" || error.code === "TIMEOUT";
      showError("Weather Lookup Failed", error.message, canFallback && !state.demoMode);
    } finally {
      if (state.activeController === controller) {
        state.activeController = null;
        setLoading(false);
      }
    }
  }

  async function loadWeatherByCoords(lat, lon) {
    cancelInFlightRequest();
    const controller = new AbortController();
    state.activeController = controller;
    state.lastQueryType = "coords";
    state.lastCoords = { lat, lon };

    clearError();
    setLoading(true, "Fetching weather for your current location...");

    try {
      let data;
      if (state.demoMode) {
        await new Promise((resolve) => setTimeout(resolve, 380));
        if (controller.signal.aborted) return;
        data = window.WeatherDemo.buildDemoPayload("London", state.units);
      } else {
        data = await window.WeatherAPI.fetchCoordsWeather(lat, lon, {
          apiKey: state.apiKey,
          units: state.units,
          signal: controller.signal
        });
      }

      renderWeatherDashboard(data.current, data.forecast);
      if (data.current && data.current.name) {
        dom.cityInput.value = data.current.name;
        state.lastCity = data.current.name;
        localStorage.setItem(STORAGE_KEYS.LAST_CITY, data.current.name);
        saveRecentCity(data.current.name);
      }
    } catch (error) {
      if (error && error.name === "AbortError") return;
      const canFallback =
        error.code === "UNAUTHORIZED" || error.code === "NETWORK" || error.code === "TIMEOUT";
      showError("Location Weather Failed", error.message, canFallback && !state.demoMode);
    } finally {
      if (state.activeController === controller) {
        state.activeController = null;
        setLoading(false);
      }
    }
  }

  function reloadCurrentQuery() {
    if (state.lastQueryType === "coords" && state.lastCoords) {
      loadWeatherByCoords(state.lastCoords.lat, state.lastCoords.lon);
    } else {
      loadWeatherByCity(state.lastCity);
    }
  }

  function bindEvents() {
    dom.searchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      loadWeatherByCity(dom.cityInput.value);
    });

    dom.retryBtn.addEventListener("click", reloadCurrentQuery);

    dom.useDemoFallbackBtn.addEventListener("click", () => {
      state.demoMode = true;
      localStorage.setItem(STORAGE_KEYS.DEMO_MODE, "true");
      syncModeAndUnitUI();
      reloadCurrentQuery();
    });

    dom.geoBtn.addEventListener("click", () => {
      if (state.demoMode) {
        loadWeatherByCoords(51.5072, -0.1276);
        return;
      }
      if (!navigator.geolocation) {
        showError("Geolocation Unsupported", "Your browser does not support location lookup.");
        return;
      }
      setLoading(true, "Requesting device location...");
      navigator.geolocation.getCurrentPosition(
        (pos) => loadWeatherByCoords(pos.coords.latitude, pos.coords.longitude),
        (geoErr) => {
          setLoading(false);
          showError("Location Permission Denied", geoErr.message || "Unable to read your location.");
        },
        { timeout: 8000 }
      );
    });

    [dom.unitMetricBtn, dom.unitImperialBtn].forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextUnit = btn.dataset.unit;
        if (nextUnit === state.units) return;
        state.units = nextUnit;
        localStorage.setItem(STORAGE_KEYS.UNITS, nextUnit);
        syncModeAndUnitUI();
        reloadCurrentQuery();
      });
    });

    dom.toggleSettingsBtn.addEventListener("click", () => {
      const willOpen = dom.apiSettingsPanel.hidden;
      dom.apiSettingsPanel.hidden = !willOpen;
      dom.toggleSettingsBtn.setAttribute("aria-expanded", String(willOpen));
    });

    dom.toggleKeyVisibilityBtn.addEventListener("click", () => {
      const isPassword = dom.apiKeyInput.type === "password";
      dom.apiKeyInput.type = isPassword ? "text" : "password";
      dom.toggleKeyVisibilityBtn.textContent = isPassword ? "Hide" : "Show";
    });

    dom.demoModeToggle.addEventListener("change", () => {
      if (!dom.demoModeToggle.checked && !state.apiKey.trim()) {
        dom.settingsStatus.textContent = "Enter and save an OpenWeatherMap API key to disable Demo Mode.";
        dom.demoModeToggle.checked = true;
        return;
      }
      state.demoMode = dom.demoModeToggle.checked;
      localStorage.setItem(STORAGE_KEYS.DEMO_MODE, String(state.demoMode));
      dom.settingsStatus.textContent = state.demoMode
        ? "Demo Mode enabled."
        : "Switched to Live OpenWeatherMap API.";
      syncModeAndUnitUI();
      reloadCurrentQuery();
    });

    dom.apiKeyForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const enteredKey = dom.apiKeyInput.value.trim();
      if (!enteredKey) {
        dom.settingsStatus.textContent = "Please paste a valid OpenWeatherMap API key first.";
        return;
      }
      state.apiKey = enteredKey;
      state.demoMode = false;
      localStorage.setItem(STORAGE_KEYS.API_KEY, enteredKey);
      localStorage.setItem(STORAGE_KEYS.DEMO_MODE, "false");
      dom.settingsStatus.textContent = "API key saved to localStorage. Fetching live weather...";
      syncModeAndUnitUI();
      reloadCurrentQuery();
    });

    dom.clearApiKeyBtn.addEventListener("click", () => {
      state.apiKey = "";
      state.demoMode = true;
      localStorage.removeItem(STORAGE_KEYS.API_KEY);
      localStorage.setItem(STORAGE_KEYS.DEMO_MODE, "true");
      dom.apiKeyInput.value = "";
      dom.settingsStatus.textContent = "API key cleared. Reverted to Demo Mode.";
      syncModeAndUnitUI();
      reloadCurrentQuery();
    });
  }

  function init() {
    syncModeAndUnitUI();
    renderRecentCities();
    bindEvents();
    dom.cityInput.value = state.lastCity;
    loadWeatherByCity(state.lastCity);
  }

  init();
})();
