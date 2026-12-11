
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const weatherRoutes = require("./routes/weatherRoutes");

const app = express();

app.use(cors());
app.use(express.json());

// MongoDB connection cache for Vercel
const cached = global.mongooseCache || {
    conn: null,
    promise: null
};

global.mongooseCache = cached;

async function connectDB() {
    if (!process.env.MONGODB_URI) {
        throw new Error("MONGODB_URI environment variable is missing");
    }

    if (
        cached.conn &&
        mongoose.connection.readyState === 1
    ) {
        return cached.conn;
    }

    if (!cached.promise) {
        cached.promise = mongoose
            .connect(process.env.MONGODB_URI)
            .then((connection) => connection)
            .catch((error) => {
                cached.promise = null;
                throw error;
            });
    }

    cached.conn = await cached.promise;

    return cached.conn;
}

// Health check
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "WeatherGuard API is running"
    });
});

// MongoDB connection before weather routes
app.use("/api/weather", async (req, res, next) => {
    try {
        await connectDB();
        next();
    } catch (error) {
        console.error("MongoDB connection failed:", error);

        res.status(503).json({
            success: false,
            message: "Database connection unavailable"
        });
    }
});

// Weather routes
app.use("/api/weather", weatherRoutes);

// Global error handler
app.use((error, req, res, next) => {
    console.error("API Error:", error);

    res.status(500).json({
        success: false,
        message: "Internal server error"
    });
});

// Export Express application for Vercel
module.exports = app;
