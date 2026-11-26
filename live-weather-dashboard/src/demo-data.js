(function (globalScope) {
  "use strict";

  const PRESET_CITIES = {
    london: {
      name: "London",
      country: "GB",
      timezone: 0,
      tempC: 14,
      feelsLikeC: 13,
      humidity: 76,
      windMs: 5.2,
      windDeg: 240,
      pressure: 1012,
      visibility: 10000,
      condition: "Clouds",
      description: "scattered clouds",
      icon: "03d",
      forecastPattern: [
        { offsetMax: 2, offsetMin: -3, condition: "Clouds", description: "broken clouds", icon: "04d", humidity: 74, windMs: 4.8 },
        { offsetMax: 0, offsetMin: -5, condition: "Rain", description: "light rain", icon: "10d", humidity: 85, windMs: 6.1 },
        { offsetMax: 3, offsetMin: -2, condition: "Clear", description: "clear sky", icon: "01d", humidity: 62, windMs: 3.7 },
        { offsetMax: 4, offsetMin: -1, condition: "Clouds", description: "few clouds", icon: "02d", humidity: 66, windMs: 4.1 },
        { offsetMax: 1, offsetMin: -4, condition: "Rain", description: "moderate rain", icon: "10d", humidity: 88, windMs: 6.8 }
      ]
    },
    tokyo: {
      name: "Tokyo",
      country: "JP",
      timezone: 32400,
      tempC: 19,
      feelsLikeC: 18,
      humidity: 58,
      windMs: 4.1,
      windDeg: 135,
      pressure: 1018,
      visibility: 10000,
      condition: "Clear",
      description: "clear sky",
      icon: "01d",
      forecastPattern: [
        { offsetMax: 2, offsetMin: -4, condition: "Clear", description: "clear sky", icon: "01d", humidity: 54, windMs: 3.9 },
        { offsetMax: 1, offsetMin: -5, condition: "Clouds", description: "few clouds", icon: "02d", humidity: 61, windMs: 4.4 },
        { offsetMax: -1, offsetMin: -6, condition: "Rain", description: "light rain", icon: "10d", humidity: 80, windMs: 5.5 },
        { offsetMax: 3, offsetMin: -3, condition: "Clear", description: "sunny", icon: "01d", humidity: 50, windMs: 3.2 },
        { offsetMax: 2, offsetMin: -4, condition: "Clouds", description: "scattered clouds", icon: "03d", humidity: 64, windMs: 4.0 }
      ]
    },
    "new york": {
      name: "New York",
      country: "US",
      timezone: -18000,
      tempC: 11,
      feelsLikeC: 9,
      humidity: 63,
      windMs: 6.4,
      windDeg: 300,
      pressure: 1015,
      visibility: 10000,
      condition: "Clouds",
      description: "few clouds",
      icon: "02d",
      forecastPattern: [
        { offsetMax: 1, offsetMin: -5, condition: "Clear", description: "clear sky", icon: "01d", humidity: 55, windMs: 5.1 },
        { offsetMax: 3, offsetMin: -3, condition: "Clouds", description: "scattered clouds", icon: "03d", humidity: 60, windMs: 4.7 },
        { offsetMax: -2, offsetMin: -7, condition: "Rain", description: "rain showers", icon: "09d", humidity: 82, windMs: 7.4 },
        { offsetMax: -3, offsetMin: -8, condition: "Snow", description: "light snow", icon: "13d", humidity: 78, windMs: 6.0 },
        { offsetMax: 2, offsetMin: -4, condition: "Clear", description: "clear sky", icon: "01d", humidity: 52, windMs: 4.2 }
      ]
    },
    karachi: {
      name: "Karachi",
      country: "PK",
      timezone: 18000,
      tempC: 29,
      feelsLikeC: 31,
      humidity: 64,
      windMs: 5.8,
      windDeg: 250,
      pressure: 1010,
      visibility: 9000,
      condition: "Clear",
      description: "clear sky",
      icon: "01d",
      forecastPattern: [
        { offsetMax: 2, offsetMin: -5, condition: "Clear", description: "sunny", icon: "01d", humidity: 60, windMs: 5.6 },
        { offsetMax: 3, offsetMin: -5, condition: "Clear", description: "clear sky", icon: "01d", humidity: 58, windMs: 6.0 },
        { offsetMax: 1, offsetMin: -6, condition: "Clouds", description: "few clouds", icon: "02d", humidity: 67, windMs: 6.4 },
        { offsetMax: 2, offsetMin: -5, condition: "Clear", description: "clear sky", icon: "01d", humidity: 61, windMs: 5.2 },
        { offsetMax: 3, offsetMin: -4, condition: "Clear", description: "warm breeze", icon: "01d", humidity: 57, windMs: 5.9 }
      ]
    },
    paris: {
      name: "Paris",
      country: "FR",
      timezone: 3600,
      tempC: 16,
      feelsLikeC: 15,
      humidity: 68,
      windMs: 3.9,
      windDeg: 210,
      pressure: 1016,
      visibility: 10000,
      condition: "Clouds",
      description: "overcast clouds",
      icon: "04d",
      forecastPattern: [
        { offsetMax: 2, offsetMin: -4, condition: "Clouds", description: "scattered clouds", icon: "03d", humidity: 65, windMs: 3.6 },
        { offsetMax: 4, offsetMin: -2, condition: "Clear", description: "clear sky", icon: "01d", humidity: 58, windMs: 2.9 },
        { offsetMax: 1, offsetMin: -4, condition: "Rain", description: "light rain", icon: "10d", humidity: 81, windMs: 5.0 },
        { offsetMax: 0, offsetMin: -5, condition: "Thunderstorm", description: "thunderstorm", icon: "11d", humidity: 86, windMs: 6.7 },
        { offsetMax: 3, offsetMin: -3, condition: "Clouds", description: "few clouds", icon: "02d", humidity: 63, windMs: 3.5 }
      ]
    }
  };

  function toUnitTemp(tempC, units) {
    if (units === "imperial") {
      return Math.round((tempC * 9) / 5 + 32);
    }
    return Math.round(tempC);
  }

  function toUnitWind(windMs, units) {
    if (units === "imperial") {
      return Number((windMs * 2.23694).toFixed(1));
    }
    return Number(windMs.toFixed(1));
  }

  function hashCity(name) {
    let hash = 0;
    for (let i = 0; i < name.length; i += 1) {
      hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
    }
    return hash;
  }

  function buildDynamicSeed(cityName) {
    const clean = cityName.trim();
    const h = hashCity(clean.toLowerCase());
    const conditions = [
      { condition: "Clear", description: "clear sky", icon: "01d" },
      { condition: "Clouds", description: "scattered clouds", icon: "03d" },
      { condition: "Rain", description: "light rain", icon: "10d" },
      { condition: "Clouds", description: "few clouds", icon: "02d" }
    ];
    const base = conditions[h % conditions.length];
    const tempC = 8 + (h % 22);

    return {
      name: clean
        .split(/\s+/)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" "),
      country: "DEMO",
      timezone: 0,
      tempC,
      feelsLikeC: tempC - 1,
      humidity: 45 + (h % 40),
      windMs: 2.5 + ((h % 55) / 10),
      windDeg: (h * 17) % 360,
      pressure: 1006 + (h % 18),
      visibility: 10000,
      condition: base.condition,
      description: base.description,
      icon: base.icon,
      forecastPattern: Array.from({ length: 5 }, (_, idx) => {
        const cond = conditions[(h + idx + 1) % conditions.length];
        return {
          offsetMax: (idx % 3) + 1,
          offsetMin: -3 - (idx % 3),
          condition: cond.condition,
          description: cond.description,
          icon: cond.icon,
          humidity: 50 + ((h + idx * 7) % 38),
          windMs: 2.8 + (((h + idx * 9) % 45) / 10)
        };
      })
    };
  }

  function buildDemoPayload(cityQuery, units) {
    const normalized = (cityQuery || "London").trim().toLowerCase();
    const seed = PRESET_CITIES[normalized] || buildDynamicSeed(cityQuery || "London");
    const nowSec = Math.floor(Date.now() / 1000);

    const current = {
      name: seed.name,
      sys: { country: seed.country },
      timezone: seed.timezone,
      dt: nowSec,
      visibility: seed.visibility,
      main: {
        temp: toUnitTemp(seed.tempC, units),
        feels_like: toUnitTemp(seed.feelsLikeC, units),
        temp_min: toUnitTemp(seed.tempC - 3, units),
        temp_max: toUnitTemp(seed.tempC + 2, units),
        humidity: seed.humidity,
        pressure: seed.pressure
      },
      wind: {
        speed: toUnitWind(seed.windMs, units),
        deg: seed.windDeg
      },
      weather: [
        {
          main: seed.condition,
          description: seed.description,
          icon: seed.icon
        }
      ]
    };

    const list = [];
    const todayMidnightUtc = new Date();
    todayMidnightUtc.setUTCHours(0, 0, 0, 0);

    seed.forecastPattern.forEach((day, index) => {
      const dayBaseSec = Math.floor(todayMidnightUtc.getTime() / 1000) + (index + 1) * 86400;
      const hours = [6, 12, 18];
      hours.forEach((hour) => {
        const isMidday = hour === 12;
        const tempC = isMidday ? seed.tempC + day.offsetMax : seed.tempC + day.offsetMin;
        list.push({
          dt: dayBaseSec + hour * 3600,
          main: {
            temp: toUnitTemp(tempC, units),
            temp_min: toUnitTemp(seed.tempC + day.offsetMin, units),
            temp_max: toUnitTemp(seed.tempC + day.offsetMax, units),
            humidity: day.humidity
          },
          wind: {
            speed: toUnitWind(day.windMs, units)
          },
          weather: [
            {
              main: day.condition,
              description: day.description,
              icon: day.icon
            }
          ]
        });
      });
    });

    const forecast = {
      city: {
        name: seed.name,
        country: seed.country,
        timezone: seed.timezone
      },
      list
    };

    return { current, forecast };
  }

  function getWeatherSvgMarkup(iconCode) {
    const code = (iconCode || "01d").slice(0, 2);
    switch (code) {
      case "01":
        return iconCode && iconCode.endsWith("n")
          ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'
          : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77"/></svg>';
      case "02":
      case "03":
      case "04":
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M17.5 19a4.5 4.5 0 0 0 .4-8.98A6 6 0 0 0 6.2 8.7 4 4 0 0 0 6.5 19Z"/></svg>';
      case "09":
      case "10":
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M17.5 16a4.5 4.5 0 0 0 .4-8.98A6 6 0 0 0 6.2 5.7 4 4 0 0 0 6.5 16Z"/><path d="M8 19l-1 3M12 19l-1 3M16 19l-1 3"/></svg>';
      case "11":
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M17.5 16a4.5 4.5 0 0 0 .4-8.98A6 6 0 0 0 6.2 5.7 4 4 0 0 0 6.5 16Z"/><path d="m13 15-2 4h3l-2 4"/></svg>';
      case "13":
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/></svg>';
      default:
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 10h18M5 14h14M7 18h10"/></svg>';
    }
  }

  globalScope.WeatherDemo = {
    PRESET_CITY_NAMES: ["London", "Tokyo", "New York", "Karachi", "Paris"],
    buildDemoPayload,
    getWeatherSvgMarkup
  };
})(typeof window !== "undefined" ? window : globalThis);
