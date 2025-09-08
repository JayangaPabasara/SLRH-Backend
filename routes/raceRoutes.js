import express from "express";
import {
  addBehindTheScenesPhoto,
  addBehindTheScenesVideo,
  addMedicalMember,
  addParticipant,
  addRace,
  addRaceRating,
  deleteBehindTheScenesPhoto,
  deleteBehindTheScenesVideo,
  deleteRace,
  editBehindTheScenesPhoto,
  editBehindTheScenesVideo,
  editRaceById,
  fetchAllRacesPublic,
  fetchLatestRace,
  fetchRaceById,
  fetchRaceByIdPublic,
  fetchRaces,
  fetchRaceWithDetails,
  getBehindTheScenesMedia,
  getRaceRatings,
  getRaceVotes,
  removeMedicalMember,
  removeParticipant,
  toggleRaceVote,
} from "../controllers/raceController.js";
import authMiddleWare from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const raceRouter = express.Router();

raceRouter.post(
  "/add",
  authMiddleWare,
  upload.fields([
    { name: "banner", maxCount: 1 },
    { name: "btsPhotos", maxCount: 10 },
  ]),
  addRace
);
raceRouter.get("/fetch", authMiddleWare, fetchRaces);
raceRouter.get("/fetch/:id", authMiddleWare, fetchRaceById);
raceRouter.put(
  "/update/:id",
  authMiddleWare,
  upload.single("banner"),
  editRaceById
);
raceRouter.delete("/delete/:id", authMiddleWare, deleteRace);
raceRouter.post("/:id/medical/add", authMiddleWare, addMedicalMember);
raceRouter.delete("/:id/medical/:index", authMiddleWare, removeMedicalMember);
raceRouter.delete("/:id/medical", authMiddleWare, removeMedicalMember);
raceRouter.post("/:id/participant/add", authMiddleWare, addParticipant);
raceRouter.delete(
  "/:id/participant/:playerId",
  authMiddleWare,
  removeParticipant
);

// Behind The Scenes Photos
raceRouter.post(
  "/:id/bts/photos",
  upload.single("photo"),
  authMiddleWare,
  addBehindTheScenesPhoto
);
raceRouter.delete(
  "/:id/bts/photos/:photoId",
  authMiddleWare,
  deleteBehindTheScenesPhoto
);
raceRouter.put(
  "/:id/bts/photos/:photoId",
  authMiddleWare,
  upload.single("photo"),
  editBehindTheScenesPhoto
);

// Behind The Scenes Videos
raceRouter.post("/:id/bts/videos", authMiddleWare, addBehindTheScenesVideo);
raceRouter.delete(
  "/:id/bts/videos/:videoId",
  authMiddleWare,
  deleteBehindTheScenesVideo
);
raceRouter.put(
  "/:id/bts/videos/:videoId",
  authMiddleWare,
  editBehindTheScenesVideo
);

// Get Behind The Scenes Media
raceRouter.get("/:id/bts", getBehindTheScenesMedia);

//hero section routes
raceRouter.get("/public/fetch", fetchAllRacesPublic);
raceRouter.get("/public/fetch/latest", fetchLatestRace);
raceRouter.get("/public/fetch/:id", fetchRaceByIdPublic);

// Get race with detailed information and ratings (public)
raceRouter.get("/public/fetch-with-details/:id", fetchRaceWithDetails);

// Add rating to a race (requires authentication)
raceRouter.post("/add-rating/:id", authMiddleWare, addRaceRating);

// Get race ratings (public)
raceRouter.get("/ratings/:id", getRaceRatings);

//voting
raceRouter.post("/:id/vote", authMiddleWare, toggleRaceVote);
raceRouter.get("/:id/votes", getRaceVotes);

export default raceRouter;
