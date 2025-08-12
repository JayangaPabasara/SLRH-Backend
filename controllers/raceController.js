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

    // Ensure medicalTeam & participants are arrays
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
};
