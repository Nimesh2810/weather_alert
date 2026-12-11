const mongoose = require("mongoose");

const weatherSchema = new mongoose.Schema({
  locationKey: {
    type: String,
    required: true,
    unique: true,
  },

  latitude: Number,
  longitude: Number,

  timezone: String,

  data: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
  },

  fetchedAt: {
    type: Date,
    default: Date.now,
  },

  expiresAt: {
    type: Date,
    required: true,
  },
});

weatherSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("Weather", weatherSchema);
