import Race from "../models/race.js";
import { PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import s3 from "../utils/s3.js";
import sharp from "sharp";
import { v4 as uuidv4 } from "uuid";

const BUCKET_NAME = process.env.S3_BUCKET_NAME;
const CDN_URL = "https://d1e47042byy34l.cloudfront.net";

async function uploadImageBufferToS3(buffer, originalname) {
  const safeName = originalname
    ? String(originalname).replace(/\s+/g, "_")
    : "banner.jpg";
  const filename = `${uuidv4()}_${safeName}`;

  const optimizedBuffer = await sharp(buffer)
    .resize({ width: 1280, withoutEnlargement: true })
    .jpeg({ quality: 80 })
    .toBuffer();

  const params = {
    Bucket: BUCKET_NAME,
    Key: filename,
    Body: optimizedBuffer,
    ContentType: "image/jpeg",
  };

  const command = new PutObjectCommand(params);
  await s3.send(command);

  return { url: `${CDN_URL}/${filename}`, filename };
}

async function deleteS3ObjectByUrl(url) {
  if (!url) return;
  // try to parse key from URL
  try {
    const key = url.split("/").pop();
    if (!key) return;
    const command = new DeleteObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
    });
    await s3.send(command);
  } catch (err) {
    console.warn("Failed to delete S3 object:", err?.message || err);
  }
}

// Add a new race
const addRace = async (req, res) => {
  try {
    // Check for Admin role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }

    const raceData = { ...req.body };

    if (raceData.medicalTeam && !Array.isArray(raceData.medicalTeam)) {
      try {
        raceData.medicalTeam =
          typeof raceData.medicalTeam === "string"
            ? JSON.parse(raceData.medicalTeam)
            : [raceData.medicalTeam];
      } catch {
        raceData.medicalTeam = [raceData.medicalTeam];
      }
    }
    if (raceData.participants && !Array.isArray(raceData.participants)) {
      try {
        raceData.participants =
          typeof raceData.participants === "string"
            ? JSON.parse(raceData.participants)
            : [raceData.participants];
      } catch {
        raceData.participants = [raceData.participants];
      }
    }

    if (raceData.liveCoverage && typeof raceData.liveCoverage === "string") {
      try {
        raceData.liveCoverage = JSON.parse(raceData.liveCoverage);
      } catch {
        raceData.liveCoverage = {};
      }
    }

    if (raceData.prizes && typeof raceData.prizes === "string") {
      try {
        raceData.prizes = JSON.parse(raceData.prizes);
      } catch (err) {
        raceData.prizes = {};
      }
    }

    // Handle banner upload if a file was provided
    const incomingFile =
      req.file || (req.files && req.files.length ? req.files[0] : null);
    if (incomingFile && incomingFile.buffer) {
      const { url } = await uploadImageBufferToS3(
        incomingFile.buffer,
        incomingFile.originalname || "banner.jpg"
      );
      raceData.banner = url;
    } else if (raceData.banner === "null" || raceData.banner === "undefined") {
      raceData.banner = "";
    }

    // Handle BTS photos
    if (req.files?.btsPhotos?.length) {
      raceData.behindTheScenes = raceData.behindTheScenes || {};
      raceData.behindTheScenes.photos = [];

      for (const file of req.files.btsPhotos) {
        const { url } = await uploadImageBufferToS3(
          file.buffer,
          file.originalname || "bts.jpg"
        );
        raceData.behindTheScenes.photos.push({
          url,
          filename: file.originalname,
          uploadedAt: new Date(),
        });
      }
    }

    // Handle BTS videos
    if (req.body.btsVideos) {
      try {
        raceData.behindTheScenes = raceData.behindTheScenes || {};
        raceData.behindTheScenes.videos = JSON.parse(req.body.btsVideos);
      } catch {
        raceData.behindTheScenes.videos = [];
      }
    }

    // Cast numeric fields sent as strings
    if (raceData.lapDistance)
      raceData.lapDistance = Number(raceData.lapDistance);
    if (raceData.lapCount) raceData.lapCount = Number(raceData.lapCount);
    if (raceData.temperature)
      raceData.temperature =
        raceData.temperature === "" ? null : Number(raceData.temperature);

    const newRace = new Race(raceData);
    await newRace.save();

    res.status(201).json({
      message: "Race added successfully",
      race: newRace,
    });
  } catch (error) {
    console.error("Add race error:", error);
    res
      .status(500)
      .json({ message: "Error adding race", error: error.message });
  }
};

// Fetch all races
const fetchRaces = async (req, res) => {
  try {
    // Check for Admin role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }

    const races = await Race.find();
    res.status(200).json({
      message: "Races fetched successfully",
      data: races,
    });
  } catch (error) {
    console.error("Fetch races error:", error);
    res
      .status(500)
      .json({ message: "Error fetching races", error: error.message });
  }
};

// Fetch race by id
const fetchRaceById = async (req, res) => {
  try {
    // Check for Admin role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }

    const { id } = req.params;
    const race = await Race.findById(id);
    if (!race) {
      return res.status(404).json({ message: "Race not found" });
    }
    res.status(200).json({
      message: "Race fetched successfully",
      data: race,
    });
  } catch (error) {
    console.error("Fetch race by id error:", error);
    res
      .status(500)
      .json({ message: "Error fetching race", error: error.message });
  }
};

// Edit race by id
const editRaceById = async (req, res) => {
  try {
    // Check for Admin role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }

    const { id } = req.params;
    let updatedData = { ...req.body };

    // Ensure arrays
    if (updatedData.medicalTeam && !Array.isArray(updatedData.medicalTeam)) {
      try {
        updatedData.medicalTeam =
          typeof updatedData.medicalTeam === "string"
            ? JSON.parse(updatedData.medicalTeam)
            : [updatedData.medicalTeam];
      } catch {
        updatedData.medicalTeam = [updatedData.medicalTeam];
      }
    }
    if (updatedData.participants && !Array.isArray(updatedData.participants)) {
      try {
        updatedData.participants =
          typeof updatedData.participants === "string"
            ? JSON.parse(updatedData.participants)
            : [updatedData.participants];
      } catch {
        updatedData.participants = [updatedData.participants];
      }
    }

    if (
      updatedData.liveCoverage &&
      typeof updatedData.liveCoverage === "string"
    ) {
      try {
        updatedData.liveCoverage = JSON.parse(updatedData.liveCoverage);
      } catch {
        updatedData.liveCoverage = {};
      }
    }

    if (updatedData.prizes && typeof updatedData.prizes === "string") {
      try {
        updatedData.prizes = JSON.parse(updatedData.prizes);
      } catch (err) {
        updatedData.prizes = {};
      }
    }

    const incomingFile =
      req.file || (req.files && req.files.length ? req.files[0] : null);

    if (incomingFile && incomingFile.buffer) {
      // get current race to possibly delete old banner
      const existingRace = await Race.findById(id);
      if (!existingRace) {
        return res.status(404).json({ message: "Race not found" });
      }

      // Upload new banner
      const { url } = await uploadImageBufferToS3(
        incomingFile.buffer,
        incomingFile.originalname || "banner.jpg"
      );
      updatedData.banner = url;

      // delete old banner from S3 if present
      if (existingRace.banner) {
        await deleteS3ObjectByUrl(existingRace.banner);
      }
    } else if (
      updatedData.banner === "null" ||
      updatedData.banner === "undefined"
    ) {
      // sanitize
      updatedData.banner = "";
    }

    // Cast numbers
    if (updatedData.lapDistance)
      updatedData.lapDistance = Number(updatedData.lapDistance);
    if (updatedData.lapCount)
      updatedData.lapCount = Number(updatedData.lapCount);
    if (updatedData.temperature)
      updatedData.temperature =
        updatedData.temperature === "" ? null : Number(updatedData.temperature);

    const race = await Race.findByIdAndUpdate(id, updatedData, { new: true });
    if (!race) {
      return res.status(404).json({ message: "Race not found" });
    }

    res.status(200).json({
      message: "Race updated successfully",
      data: race,
    });
  } catch (error) {
    console.error("Edit race error:", error);
    res
      .status(500)
      .json({ message: "Error updating race", error: error.message });
  }
};

// Delete a race by id
const deleteRace = async (req, res) => {
  try {
    // Check for Admin role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }

    const { id } = req.params;
    const deletedRace = await Race.findByIdAndDelete(id);
    if (!deletedRace) {
      return res.status(404).json({ message: "Race not found" });
    }

    // delete banner from S3 if present
    if (deletedRace.banner) {
      await deleteS3ObjectByUrl(deletedRace.banner);
    }

    res.status(200).json({
      message: "Race deleted successfully",
      race: deletedRace,
    });
  } catch (error) {
    console.error("Delete race error:", error);
    res
      .status(500)
      .json({ message: "Error deleting race", error: error.message });
  }
};

// Add indivijual members
const addMedicalMember = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }
    const { id } = req.params;
    const { name, role } = req.body;

    if (!name || !role) {
      return res.status(400).json({ message: "name and role are required." });
    }

    const race = await Race.findById(id);
    if (!race) return res.status(404).json({ message: "Race not found." });

    const exists = race.medicalTeam.some(
      (m) => m.name === name.trim() && m.role === role.trim()
    );
    if (exists) {
      return res
        .status(409)
        .json({ message: "Medical member already exists." });
    }

    race.medicalTeam.push({ name: name.trim(), role: role.trim() });
    await race.save();

    return res
      .status(200)
      .json({ message: "Medical member added.", data: race });
  } catch (err) {
    console.error("addMedicalMember error:", err);
    return res
      .status(500)
      .json({ message: "Server error", error: err.message });
  }
};

// Remove a medical member
const removeMedicalMember = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }
    const { id } = req.params;
    const indexParam = req.params.index;
    const { name, role } = req.body || {};

    const race = await Race.findById(id);
    if (!race) return res.status(404).json({ message: "Race not found." });

    if (typeof indexParam !== "undefined") {
      const index = Number(indexParam);
      if (
        Number.isNaN(index) ||
        index < 0 ||
        index >= race.medicalTeam.length
      ) {
        return res.status(400).json({ message: "Invalid index." });
      }
      const removed = race.medicalTeam.splice(index, 1);
      await race.save();
      return res
        .status(200)
        .json({ message: "Medical member removed.", removed, data: race });
    }

    if (!name || !role) {
      return res
        .status(400)
        .json({ message: "Provide index param or body { name, role }." });
    }

    const originalLength = race.medicalTeam.length;
    race.medicalTeam = race.medicalTeam.filter(
      (m) => !(m.name === name && m.role === role)
    );

    if (race.medicalTeam.length === originalLength) {
      return res
        .status(404)
        .json({ message: "No matching medical member found." });
    }

    await race.save();
    return res
      .status(200)
      .json({ message: "Medical member(s) removed.", data: race });
  } catch (err) {
    console.error("removeMedicalMember error:", err);
    return res
      .status(500)
      .json({ message: "Server error", error: err.message });
  }
};

// Add a single participant to a race
const addParticipant = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }
    const { id } = req.params;
    const { playerId, playerName, startingPosition, team, teamName } = req.body;

    if (!playerId || !playerName || typeof startingPosition === "undefined") {
      return res.status(400).json({
        message: "playerId, playerName and startingPosition are required.",
      });
    }

    // validate playerId is a valid ObjectId
    if (!mongoose.Types.ObjectId.isValid(playerId)) {
      return res.status(400).json({ message: "Invalid playerId." });
    }
    if (team && !mongoose.Types.ObjectId.isValid(team)) {
      return res.status(400).json({ message: "Invalid team id." });
    }

    const race = await Race.findById(id);
    if (!race) return res.status(404).json({ message: "Race not found." });

    // duplicate player check
    if (
      race.participants.some((p) => String(p.playerId) === String(playerId))
    ) {
      return res.status(409).json({
        message: "Participant with this playerId already exists in race.",
      });
    }

    // starting position conflict check
    if (
      race.participants.some(
        (p) => Number(p.startingPosition) === Number(startingPosition)
      )
    ) {
      return res.status(409).json({
        message: "Starting position already taken by another participant.",
      });
    }

    // push participant
    race.participants.push({
      playerId,
      playerName: playerName.trim(),
      startingPosition: Number(startingPosition),
      team: team ? team : undefined,
      teamName: teamName ? teamName.trim() : undefined,
    });

    await race.save();
    return res.status(200).json({ message: "Participant added.", data: race });
  } catch (err) {
    console.error("addParticipant error:", err);
    return res
      .status(500)
      .json({ message: "Server error", error: err.message });
  }
};

// Remove a participant by playerId
const removeParticipant = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }
    const { id, playerId } = req.params;

    if (!playerId)
      return res.status(400).json({ message: "playerId param required." });
    if (!mongoose.Types.ObjectId.isValid(playerId)) {
      return res.status(400).json({ message: "Invalid playerId." });
    }

    const race = await Race.findById(id);
    if (!race) return res.status(404).json({ message: "Race not found." });

    const originalLength = race.participants.length;
    race.participants = race.participants.filter(
      (p) => String(p.playerId) !== String(playerId)
    );

    if (race.participants.length === originalLength) {
      return res
        .status(404)
        .json({ message: "Participant not found in this race." });
    }

    await race.save();
    return res
      .status(200)
      .json({ message: "Participant removed.", data: race });
  } catch (err) {
    console.error("removeParticipant error:", err);
    return res
      .status(500)
      .json({ message: "Server error", error: err.message });
  }
};

const addBehindTheScenesPhoto = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Admins only." });

    const { id } = req.params;
    const incomingFile = req.file;

    if (!incomingFile || !incomingFile.buffer) {
      return res.status(400).json({ message: "Photo file is required." });
    }

    const { url, filename } = await uploadImageBufferToS3(
      incomingFile.buffer,
      incomingFile.originalname
    );

    const race = await Race.findById(id);
    if (!race) return res.status(404).json({ message: "Race not found." });

    race.behindTheScenes.photos.push({ url, filename });
    await race.save();

    res.status(200).json({
      message: "Behind the scenes photo added.",
      data: race.behindTheScenes.photos,
    });
  } catch (err) {
    console.error("addBehindTheScenesPhoto error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

const deleteBehindTheScenesPhoto = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Admins only." });

    const { id, photoId } = req.params;
    console.log(photoId);
    const race = await Race.findById(id);
    if (!race) return res.status(404).json({ message: "Race not found." });

    const photo = race.behindTheScenes.photos.id(photoId);
    if (!photo) return res.status(404).json({ message: "Photo not found." });

    await deleteS3ObjectByUrl(photo.url);
    photo.deleteOne();
    await race.save();

    res.status(200).json({
      message: "Behind the scenes photo deleted.",
      data: race.behindTheScenes.photos,
    });
  } catch (err) {
    console.error("deleteBehindTheScenesPhoto error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

const editBehindTheScenesPhoto = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Admins only." });

    const { id, photoId } = req.params;
    const incomingFile = req.file;

    if (!incomingFile || !incomingFile.buffer) {
      return res.status(400).json({ message: "New photo file required." });
    }

    const race = await Race.findById(id);
    if (!race) return res.status(404).json({ message: "Race not found." });

    const photo = race.behindTheScenes.photos.id(photoId);
    if (!photo) return res.status(404).json({ message: "Photo not found." });

    // Upload new file
    const { url, filename } = await uploadImageBufferToS3(
      incomingFile.buffer,
      incomingFile.originalname
    );

    // Delete old photo from S3
    await deleteS3ObjectByUrl(photo.url);

    // Update photo entry
    photo.url = url;
    photo.filename = filename;
    photo.uploadedAt = new Date();

    await race.save();

    res.status(200).json({
      message: "Behind the scenes photo updated.",
      data: photo,
    });
  } catch (err) {
    console.error("editBehindTheScenesPhoto error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

const addBehindTheScenesVideo = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Admins only." });

    const { id } = req.params;
    const { platform, embedUrl } = req.body;

    if (!embedUrl)
      return res.status(400).json({ message: "Embed URL is required." });

    const race = await Race.findById(id);
    if (!race) return res.status(404).json({ message: "Race not found." });

    race.behindTheScenes.videos.push({ platform, embedUrl });
    await race.save();

    res.status(200).json({
      message: "Behind the scenes video added.",
      data: race.behindTheScenes.videos,
    });
  } catch (err) {
    console.error("addBehindTheScenesVideo error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

const deleteBehindTheScenesVideo = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Admins only." });

    const { id, videoId } = req.params;
    const race = await Race.findById(id);
    if (!race) return res.status(404).json({ message: "Race not found." });

    const video = race.behindTheScenes.videos.id(videoId);
    if (!video) return res.status(404).json({ message: "Video not found." });

    video.deleteOne();
    await race.save();

    res.status(200).json({
      message: "Behind the scenes video deleted.",
      data: race.behindTheScenes.videos,
    });
  } catch (err) {
    console.error("deleteBehindTheScenesVideo error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

const editBehindTheScenesVideo = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Admins only." });

    const { id, videoId } = req.params;
    const { platform, embedUrl } = req.body;

    const race = await Race.findById(id);
    if (!race) return res.status(404).json({ message: "Race not found." });

    const video = race.behindTheScenes.videos.id(videoId);
    if (!video) return res.status(404).json({ message: "Video not found." });

    video.platform = platform || video.platform;
    video.embedUrl = embedUrl || video.embedUrl;
    video.addedAt = new Date();

    await race.save();

    res.status(200).json({
      message: "Behind the scenes video updated.",
      data: video,
    });
  } catch (err) {
    console.error("editBehindTheScenesVideo error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

const getBehindTheScenesMedia = async (req, res) => {
  try {
    const { id } = req.params;

    const race = await Race.findById(id).select("behindTheScenes");
    if (!race) return res.status(404).json({ message: "Race not found." });

    res.status(200).json({
      message: "Behind the scenes media fetched successfully.",
      data: race.behindTheScenes,
    });
  } catch (err) {
    console.error("getBehindTheScenesMedia error:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

//hero section controllers
// Fetch race by id (PUBLIC - for individual race pages)
const fetchRaceByIdPublic = async (req, res) => {
  try {
    const { id } = req.params;
    const race = await Race.findById(id)
      .populate("participants.playerId", "name teamName")
      .populate("participants.team", "name");

    if (!race) {
      return res.status(404).json({ message: "Race not found" });
    }

    res.status(200).json({
      message: "Race fetched successfully",
      data: race,
    });
  } catch (error) {
    console.error("Fetch race by id error:", error);
    res.status(500).json({
      message: "Error fetching race",
      error: error.message,
    });
  }
};

// Fetch latest upcoming race (PUBLIC)
const fetchLatestRace = async (req, res) => {
  try {
    const now = new Date();

    // Find the next upcoming race
    let latestRace = await Race.findOne({
      date: { $gte: now },
    })
      .populate("participants.playerId", "name teamName")
      .populate("participants.team", "name")
      .sort({ date: 1 });

    // If no upcoming races, get the most recent one
    if (!latestRace) {
      latestRace = await Race.findOne()
        .populate("participants.playerId", "name teamName")
        .populate("participants.team", "name")
        .sort({ date: -1 });
    }

    if (!latestRace) {
      return res.status(404).json({
        message: "No races found",
      });
    }

    res.status(200).json({
      message: "Latest race fetched successfully",
      data: latestRace,
    });
  } catch (error) {
    console.error("Fetch latest race error:", error);
    res.status(500).json({
      message: "Error fetching latest race",
      error: error.message,
    });
  }
};

// Fetch all races (PUBLIC - for hero section)
const fetchAllRacesPublic = async (req, res) => {
  try {
    const races = await Race.find()
      .populate("participants.playerId", "name")
      .populate("participants.team", "name")
      .sort({ date: -1 });

    res.status(200).json({
      message: "Races fetched successfully",
      data: races,
    });
  } catch (error) {
    console.error("Fetch races error:", error);
    res.status(500).json({
      message: "Error fetching races",
      error: error.message,
    });
  }
};

function computeRatingStats(ratings = []) {
  const totalRatings = ratings.length;
  const sum = ratings.reduce((s, r) => s + (Number(r.rating) || 0), 0);
  const average = totalRatings > 0 ? sum / totalRatings : 0;

  const ratingDistribution = {
    5: ratings.filter((r) => Number(r.rating) === 5).length,
    4: ratings.filter((r) => Number(r.rating) === 4).length,
    3: ratings.filter((r) => Number(r.rating) === 3).length,
    2: ratings.filter((r) => Number(r.rating) === 2).length,
    1: ratings.filter((r) => Number(r.rating) === 1).length,
  };

  const ratingPercentages = {};
  for (let i = 1; i <= 5; i++) {
    ratingPercentages[i] =
      totalRatings > 0
        ? Math.round((ratingDistribution[i] / totalRatings) * 100)
        : 0;
  }

  return {
    averageRating: Math.round(average * 10) / 10,
    totalRatings,
    ratingDistribution,
    ratingPercentages,
  };
}

const fetchRaceWithDetails = async (req, res) => {
  try {
    const { id } = req.params;

    const race = await Race.findById(id)
      .populate({
        path: "fanRatings.userId",
        select: "fullName profilePicture",
        model: "Fan",
      })
      .populate({
        path: "participants.playerId",
        select: "profilePicture name fullName",
        model: "Player",
      })
      .populate({
        path: "participants.team",
        select: "medicalTeam name",
        model: "Team",
      })
      .lean();

    if (!race) {
      return res.status(404).json({ message: "Race not found." });
    }

    // Normalize participants
    race.participants = (race.participants || []).map((p) => {
      const playerObj = p.playerId || p.player || null;
      const safePlayer = playerObj
        ? {
            _id: playerObj._id,
            profilePicture: playerObj.profilePicture || null,
            name: playerObj.name || playerObj.fullName || p.playerName || "",
          }
        : {
            _id: null,
            profilePicture: null,
            name: p.playerName || "",
          };

      const teamObj = p.team || null;
      const safeTeam = teamObj
        ? {
            _id: teamObj._id,
            name: teamObj.name || p.teamName || "",
            medicalTeam: Array.isArray(teamObj.medicalTeam)
              ? teamObj.medicalTeam
              : [],
          }
        : null;

      return {
        ...p,
        player: safePlayer,
        team: safeTeam,
      };
    });

    // Calculate rating stats
    const stats = computeRatingStats(race.fanRatings || []);

    return res.status(200).json({
      message: "Race details fetched successfully.",
      data: {
        ...race,
        ...stats,
      },
    });
  } catch (error) {
    console.error("Error fetching race details:", error);
    return res
      .status(500)
      .json({ message: "Server error", error: error.message });
  }
};

// Add rating and comment to a race
const addRaceRating = async (req, res) => {
  try {
    const { id } = req.params;
    const userIdFromReq = req.user?.id || req.user?._id || req.user?.userId;
    const userIdFromBody = req.body?.userId || req.body?.fan || req.body?.fanId;
    const userId = userIdFromReq || userIdFromBody;

    console.log("Adding race rating:", {
      body: req.body,
      userId,
      userFromReq: !!req.user,
    });

    if (!userId)
      return res
        .status(401)
        .json({ message: "Authentication required to submit rating." });

    const { rating, comment } = req.body;
    if (!rating || rating < 1 || rating > 5) {
      return res
        .status(400)
        .json({ message: "Rating must be between 1 and 5." });
    }

    if (!mongoose.isValidObjectId(id))
      return res.status(400).json({ message: "Invalid race id." });
    if (!mongoose.isValidObjectId(userId))
      return res.status(400).json({ message: "Invalid userId." });

    const uidStr = String(userId);

    // 1) Try to update an existing rating atomically
    const updatedIfExists = await Race.findOneAndUpdate(
      { _id: id, "fanRatings.userId": uidStr },
      {
        $set: {
          "fanRatings.$.rating": rating,
          "fanRatings.$.comment": comment || "",
          "fanRatings.$.updatedAt": new Date(),
        },
      },
      { new: true }
    ).populate({
      path: "fanRatings.userId",
      select: "fullName profilePicture",
    });

    if (updatedIfExists) {
      return res.status(200).json({
        message: "Rating updated successfully.",
        data: updatedIfExists,
      });
    }

    // 2) Otherwise push a new rating (atomic $push)
    const newRating = {
      userId: new mongoose.Types.ObjectId(uidStr),
      rating,
      comment: comment || "",
      createdAt: new Date(),
    };

    const updatedDoc = await Race.findByIdAndUpdate(
      id,
      { $push: { fanRatings: newRating } },
      { new: true }
    ).populate({
      path: "fanRatings.userId",
      select: "fullName profilePicture",
    });

    if (!updatedDoc)
      return res.status(404).json({ message: "Race not found." });

    return res.status(201).json({
      message: "Rating added successfully.",
      data: updatedDoc,
    });
  } catch (error) {
    console.error("Error adding race rating:", error);
    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: "Validation error",
        error: error.message,
        details: error.errors,
      });
    }
    return res
      .status(500)
      .json({ message: "Server error", error: error.message });
  }
};

const getRaceRatings = async (req, res) => {
  try {
    const { id } = req.params;

    const race = await Race.findById(id)
      .populate({
        path: "fanRatings.userId",
        select: "fullName profilePicture",
        model: "Fan",
      })
      .select("fanRatings");

    if (!race) {
      return res.status(404).json({ message: "Race not found." });
    }

    // Sort ratings by newest first
    const sortedRatings = race.fanRatings.sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    res.status(200).json({
      message: "Race ratings fetched successfully.",
      data: sortedRatings,
    });
  } catch (error) {
    console.error("Error fetching race ratings:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Toggle vote for a race
const toggleRaceVote = async (req, res) => {
  try {
    const { id: raceId } = req.params;
    const userIdFromReq = req.user?.id || req.user?._id || req.user?.userId;
    const userId = userIdFromReq;

    if (!userId) {
      return res.status(401).json({
        message: "Authentication required to vote.",
      });
    }

    if (!mongoose.isValidObjectId(raceId)) {
      return res.status(400).json({ message: "Invalid race id." });
    }

    // Find the race
    const race = await Race.findById(raceId);
    if (!race) {
      return res.status(404).json({ message: "Race not found." });
    }

    // Check if user already voted
    const existingVoteIndex = race.votes
      ? race.votes.findIndex((vote) => String(vote.userId) === String(userId))
      : -1;

    let userVoted = false;
    let voteCount = race.votes ? race.votes.length : 0;

    if (existingVoteIndex > -1) {
      // Remove existing vote
      race.votes.splice(existingVoteIndex, 1);
      voteCount--;
    } else {
      // Add new vote
      if (!race.votes) race.votes = [];
      race.votes.push({
        userId: new mongoose.Types.ObjectId(userId),
        createdAt: new Date(),
      });
      voteCount++;
      userVoted = true;
    }

    await race.save();

    return res.status(200).json({
      message: userVoted
        ? "Vote added successfully."
        : "Vote removed successfully.",
      data: {
        userVoted,
        voteCount,
      },
    });
  } catch (error) {
    console.error("Toggle race vote error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

// Get race votes
const getRaceVotes = async (req, res) => {
  try {
    const { id: raceId } = req.params;

    if (!mongoose.isValidObjectId(raceId)) {
      return res.status(400).json({ message: "Invalid race id." });
    }

    const race = await Race.findById(raceId)
      .populate("votes.userId", "fullName profilePicture")
      .select("votes");

    if (!race) {
      return res.status(404).json({ message: "Race not found." });
    }

    return res.status(200).json({
      message: "Race votes fetched successfully.",
      data: {
        voteCount: race.votes ? race.votes.length : 0,
        votes: race.votes || [],
      },
    });
  } catch (error) {
    console.error("Get race votes error:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

export {
  addRace,
  fetchRaces,
  fetchRaceById,
  editRaceById,
  deleteRace,
  addMedicalMember,
  removeMedicalMember,
  addParticipant,
  removeParticipant,
  fetchAllRacesPublic,
  fetchLatestRace,
  fetchRaceByIdPublic,
  getRaceRatings,
  addRaceRating,
  fetchRaceWithDetails,
  addBehindTheScenesPhoto,
  deleteBehindTheScenesPhoto,
  editBehindTheScenesPhoto,
  addBehindTheScenesVideo,
  deleteBehindTheScenesVideo,
  editBehindTheScenesVideo,
  getBehindTheScenesMedia,
  toggleRaceVote,
  getRaceVotes,
};
