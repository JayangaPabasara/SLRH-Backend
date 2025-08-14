import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
  addPlayer,
  fetchPlayerById,
  fetchPlayers,
  editPlayer,
  deletePlayer,
} from "../controllers/driversAndRidersController.js";
import upload from "../middleware/uploadMiddleware.js";

const driversAndRidersRouter = express.Router();

driversAndRidersRouter.post(
  "/add",
  authMiddleware,
  upload.fields([
    { name: "profilePicture", maxCount: 1 },
    { name: "licenseCardImage", maxCount: 1 },
    { name: "medicalReportImage", maxCount: 1 },
    { name: "highlightPhotos", maxCount: 10 },
    { name: "highlightVideos", maxCount: 5 },
  ]),
  addPlayer
);

driversAndRidersRouter.get("/fetch", authMiddleware, fetchPlayers);
driversAndRidersRouter.get("/fetch/:id", authMiddleware, fetchPlayerById);
driversAndRidersRouter.put(
  "/update/:id",
  authMiddleware,
  upload.fields([
    { name: "profilePicture", maxCount: 1 },
    { name: "licenseCardImage", maxCount: 1 },
    { name: "medicalReportImage", maxCount: 1 },
    { name: "highlightPhotos", maxCount: 10 },
    { name: "highlightVideos", maxCount: 5 },
  ]),
  editPlayer
);
driversAndRidersRouter.delete("/delete/:id", authMiddleware, deletePlayer);

export default driversAndRidersRouter;
