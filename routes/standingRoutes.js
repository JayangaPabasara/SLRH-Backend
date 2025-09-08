import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  applyStandingsForRace,
  fetchAllPlayersPublic,
  fetchTopPlayersPublic,
  getStandings,
} from "../controllers/standingController.js";

const standingRouters = express.Router();

standingRouters.post("/apply/:raceId", authMiddleware, applyStandingsForRace);
standingRouters.get("/", authMiddleware, getStandings);

standingRouters.get("/public/top", fetchTopPlayersPublic);
standingRouters.get("/public/all", fetchAllPlayersPublic);

export default standingRouters;
