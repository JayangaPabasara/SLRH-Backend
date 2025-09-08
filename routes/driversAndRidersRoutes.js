import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import {
   addPlayer,
  fetchPlayerById,
  fetchPlayers,
  editPlayer,
  deletePlayer,
  addHighlightPhoto,
  deleteHighlightPhoto,
  addHighlightVideo,
  deleteHighlightVideo,
  editHighlightPhoto,
  editHighlightVideo,
  publicAddRating,
  publicFetchFilters,
  publicFetchPlayerById,
  publicFetchPlayers,
  togglePlayerVote,
  getPlayerVotes,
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
// Highlight photos
driversAndRidersRouter.post(
  "/highlight/photo/:playerId",
  authMiddleware,
  upload.single("photo"),
  addHighlightPhoto
);
driversAndRidersRouter.put(
  "/highlight/photo/:playerId/:index",
  authMiddleware,
  upload.single("photo"),
  editHighlightPhoto
);
driversAndRidersRouter.delete(
  "/highlight/photo/:playerId/:index",
  authMiddleware,
  deleteHighlightPhoto
);

// Highlight videos
driversAndRidersRouter.post(
  "/highlight/video/:playerId",
  authMiddleware,
  addHighlightVideo
);
driversAndRidersRouter.put(
  "/highlight/video/:playerId/:index",
  authMiddleware,
  editHighlightVideo
);
driversAndRidersRouter.delete(
  "/highlight/video/:playerId/:index",
  authMiddleware,
  deleteHighlightVideo
);

// public routes
driversAndRidersRouter.get("/public/fetch", publicFetchPlayers);
driversAndRidersRouter.get("/public/fetch/filters", publicFetchFilters);
driversAndRidersRouter.get("/public/fetch/:id", publicFetchPlayerById);
driversAndRidersRouter.post(
  "/public/rate/:id",
  authMiddleware,
  publicAddRating
);

//voting
driversAndRidersRouter.post("/:id/vote", authMiddleware, togglePlayerVote);
driversAndRidersRouter.get("/:id/votes", getPlayerVotes);

export default driversAndRidersRouter;
