// app.js

import dotenv from "dotenv";
import express from "express";
import cors from "cors";

import authRoutes from "./routes/auth.routes.js";

dotenv.config();

const app = express();

// Allow JSON
app.use(express.json());

// CORS Setup
const allowedOrigins = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://13.201.80.65:3000",
  "http://13.201.80.65:3001",
];

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("CORS policy violation"));
      }
    },
    methods: "GET,HEAD,PUT,PATCH,POST,DELETE",
    allowedHeaders: "Content-Type, Authorization",
    credentials: true,
  })
);

// Register Auth Routes
app.use("/users/auth", authRoutes);

// Test route
app.get("/", (req, res) => {
  res.send("Express CORS working!");
});

// Export in ESM style
export default app;
