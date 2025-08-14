import express from "express";
import serverless from "serverless-http";
import mongoose from "mongoose";
import dotenv from "dotenv";
import bodyParser from "body-parser";
import cors from "cors";

// Routes (example)
import userRouter from "../routes/userRoute.js";

dotenv.config();

const app = express();

// Middleware
app.use(bodyParser.json());
app.use(cors());

// Test route
app.get("/", (req, res) => {
  res.json({ message: "API is working!" });
});

// Example API route
app.use("/api/user", userRouter);

// Connect DB (optional for serverless, careful with cold starts)
mongoose.connect(process.env.MONGODB_URI);

// Export as serverless function
export const handler = serverless(app);
