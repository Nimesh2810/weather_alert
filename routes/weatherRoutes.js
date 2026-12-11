const express = require("express");
const Weather = require("../models/Weather");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const latitude = Number(req.query.latitude);
    const longitude = Number(req.query.longitude);

    const timezone = req.query.timezone || "auto";

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid coordinates",
      });
    }

    const locationKey = `${latitude.toFixed(3)}_${longitude.toFixed(3)}_${timezone}`;

    // Check MongoDB cache (10 minutes)
    const cached = await Weather.findOne({
      locationKey,
      expiresAt: { $gt: new Date() },
    });

    if (cached) {
      return res.json({
        success: true,
        cached: true,
        fetchedAt: cached.fetchedAt,
        data: cached.data,
      });
    }

    // Get weather from Open-Meteo
    const params = new URLSearchParams({
      latitude: latitude.toString(),
      longitude: longitude.toString(),
      current: [
        "temperature_2m",
        "relative_humidity_2m",
        "apparent_temperature",
        "precipitation",
        "weather_code",
        "wind_speed_10m",
        "wind_direction_10m",
        "cloud_cover",
      ].join(","),
      hourly: [
        "temperature_2m",
        "precipitation_probability",
        "weather_code",
        "is_day",
      ].join(","),
      daily: [
        "temperature_2m_max",
        "temperature_2m_min",
        "precipitation_sum",
        "uv_index_max",
      ].join(","),
      timezone,
      forecast_days: "7",
    });

    const response = await fetch(
      `https://api.open-meteo.com/v1/forecast?${params}`,
    );

    if (!response.ok) {
      throw new Error(`Weather provider returned ${response.status}`);
    }

    const weatherData = await response.json();

    const fetchedAt = new Date();

    // Save latest result in MongoDB
    await Weather.findOneAndUpdate(
      { locationKey },
      {
        locationKey,
        latitude,
        longitude,
        timezone,
        data: weatherData,
        fetchedAt,
        expiresAt: new Date(fetchedAt.getTime() + 60 * 60 * 1000),
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
      },
    );

    return res.json({
      success: true,
      cached: false,
      fetchedAt,
      data: weatherData,
    });
  } catch (error) {
    console.error("Weather API error:", error);

    return res.status(502).json({
      success: false,
      message: "Unable to retrieve weather information",
    });
  }
});

module.exports = router;
