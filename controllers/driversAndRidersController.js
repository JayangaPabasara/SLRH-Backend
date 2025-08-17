import Player from "../models/player.js";
import Team from "../models/team.js";
import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { v4 as uuidv4 } from "uuid";
import sharp from "sharp";
import s3 from "../utils/s3.js";

const BUCKET_NAME = process.env.S3_BUCKET_NAME;
const CDN_URL = "https://d1e47042byy34l.cloudfront.net";

const uploadToS3 = async (file, folder = "") => {
  const extension = file.mimetype.split("/")[1];
  const filename = `${folder}${uuidv4()}.${extension}`;

  let buffer = file.buffer;

  // Optimize images
  if (file.mimetype.startsWith("image/")) {
    buffer = await sharp(file.buffer)
      .resize(1280)
      .jpeg({ quality: 80 })
      .toBuffer();
  }

  const params = {
    Bucket: BUCKET_NAME,
    Key: filename,
    Body: buffer,
    ContentType: file.mimetype,
  };

  const command = new PutObjectCommand(params);
  await s3.send(command);

  return `${CDN_URL}/${filename}`;
};

const addPlayer = async (req, res) => {
  try {
    // Authorization check
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }

    const playerData = { ...req.body }; // make shallow copy to modify safely

    if (!playerData.team) {
      return res.status(409).json({
        message: "Please Select A Team.",
      });
    }

    // If team id provided, fetch team and set teamName
    if (playerData.team) {
      const teamDoc = await Team.findById(playerData.team).lean();
      if (!teamDoc) {
        return res.status(404).json({ message: "Selected team not found." });
      }
      playerData.teamName = teamDoc.teamName;
    }

    // Duplicate license check
    const existingPlayer = await Player.findOne({
      licenseSerialNumber: playerData.licenseSerialNumber,
    });

    if (existingPlayer) {
      return res.status(409).json({
        message: "A player with this license serial number already exists.",
      });
    }

    // Handle file uploads
    if (req.files) {
      if (req.files.profilePicture) {
        playerData.profilePicture = await uploadToS3(
          req.files.profilePicture[0],
          "players/"
        );
      }

      if (req.files.licenseCardImage) {
        playerData.licenseCardImage = await uploadToS3(
          req.files.licenseCardImage[0],
          "licenses/"
        );
      }

      if (req.files.medicalReportImage) {
        playerData.medicalReportImage = await uploadToS3(
          req.files.medicalReportImage[0],
          "medical/"
        );
      }

      if (req.files.highlightPhotos) {
        const photos = await Promise.all(
          req.files.highlightPhotos.map((file) =>
            uploadToS3(file, "highlight/photos/")
          )
        );
        playerData.highlightPhotos = photos;
      }

      if (req.files.highlightVideos) {
        const videos = await Promise.all(
          req.files.highlightVideos.map((file) =>
            uploadToS3(file, "highlight/videos/")
          )
        );
        playerData.highlightVideos = videos;
      }
    }

    // Create and save
    const newPlayer = new Player(playerData);
    const savedPlayer = await newPlayer.save();

    return res.status(201).json({
      message: "Player added successfully.",
      data: savedPlayer,
    });
  } catch (error) {
    console.error("Upload error:", error);

    if (error.name === "ValidationError") {
      const errors = Object.keys(error.errors).reduce((acc, key) => {
        acc[key] = error.errors[key].message;
        return acc;
      }, {});
      return res.status(400).json({
        message: "Player validation failed",
        errors,
      });
    }

    return res.status(500).json({
      message: "Error adding player.",
      error: error.message,
    });
  }
};

// Fetch all players (Admin only)
const fetchPlayers = async (req, res) => {
  try {
    // Check for Admin role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }

    const players = await Player.find()
      .populate({ path: "team", select: "teamName" })
      .lean();
    res.status(200).json({
      message: "Players fetched successfully.",
      data: players,
    });
  } catch (error) {
    res.status(500).json({
      message: "Error fetching players.",
      error: error.message,
    });
  }
};

// Fetch a single player by ID (Admin only)
const fetchPlayerById = async (req, res) => {
  try {
    // Check for Admin role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }

    const playerId = req.params.id;
    const player = await Player.findById(playerId);
    if (!player) {
      return res.status(404).json({
        message: "Player not found.",
      });
    }

    res.status(200).json({
      message: "Player fetched successfully.",
      data: player,
    });
  } catch (error) {
    res.status(500).json({
      message: "Error fetching player.",
      error: error.message,
    });
  }
};

const deleteFromS3 = async (cdnUrl) => {
  if (!cdnUrl) return;

  // Extract the S3 key from the full CDN URL
  const key = cdnUrl.replace(`${CDN_URL}/`, "");
  if (!key) return;

  const command = new DeleteObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  await s3.send(command);
};

// editPlayer
const editPlayer = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }

    const playerId = req.params.id;
    const player = await Player.findById(playerId);
    if (!player) {
      return res.status(404).json({ message: "Player not found." });
    }

    const playerData = req.body;

    // Handle file updates
    if (req.files) {
      // profilePicture
      if (req.files.profilePicture) {
        if (player.profilePicture) await deleteFromS3(player.profilePicture);

        playerData.profilePicture = await uploadToS3(
          req.files.profilePicture[0],
          "players/"
        );
      }

      // licenseCardImage
      if (req.files.licenseCardImage) {
        if (player.licenseCardImage)
          await deleteFromS3(player.licenseCardImage);
        playerData.licenseCardImage = await uploadToS3(
          req.files.licenseCardImage[0],
          "licenses/"
        );
      }

      // medicalReportImage
      if (req.files.medicalReportImage) {
        if (player.medicalReportImage)
          await deleteFromS3(player.medicalReportImage);
        playerData.medicalReportImage = await uploadToS3(
          req.files.medicalReportImage[0],
          "medical/"
        );
      }

      // highlightPhotos
      if (req.files.highlightPhotos) {
        if (player.highlightPhotos && player.highlightPhotos.length > 0) {
          const deletePhotos = player.highlightPhotos.map((photoUrl) =>
            deleteFromS3(photoUrl)
          );
          await Promise.all(deletePhotos);
        }

        const photos = await Promise.all(
          req.files.highlightPhotos.map((file) =>
            uploadToS3(file, "highlight/photos/")
          )
        );
        playerData.highlightPhotos = photos;
      }

      // highlightVideos
      if (req.files.highlightVideos) {
        if (player.highlightVideos && player.highlightVideos.length > 0) {
          const deleteVideos = player.highlightVideos.map((videoUrl) =>
            deleteFromS3(videoUrl)
          );
          await Promise.all(deleteVideos);
        }

        const videos = await Promise.all(
          req.files.highlightVideos.map((file) =>
            uploadToS3(file, "highlight/videos/")
          )
        );
        playerData.highlightVideos = videos;
      }
    }

    Object.assign(player, playerData);
    const updatedPlayer = await player.save();

    res.status(200).json({
      message: "Player updated successfully.",
      data: updatedPlayer,
    });
  } catch (error) {
    console.error("Error updating player:", error);
    res.status(500).json({
      message: "Error updating player.",
      error: error.message,
    });
  }
};

// deletePlayer
const deletePlayer = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }

    const playerId = req.params.id;
    const player = await Player.findById(playerId);
    if (!player) {
      return res.status(404).json({ message: "Player not found." });
    }

    const deletePromises = [];

    if (player.profilePicture)
      deletePromises.push(deleteFromS3(player.profilePicture));
    if (player.licenseCardImage)
      deletePromises.push(deleteFromS3(player.licenseCardImage));
    if (player.medicalReportImage)
      deletePromises.push(deleteFromS3(player.medicalReportImage));

    if (player.highlightPhotos && player.highlightPhotos.length > 0) {
      player.highlightPhotos.forEach((url) =>
        deletePromises.push(deleteFromS3(url))
      );
    }

    if (player.highlightVideos && player.highlightVideos.length > 0) {
      player.highlightVideos.forEach((url) =>
        deletePromises.push(deleteFromS3(url))
      );
    }

    await Promise.all(deletePromises);

    await player.deleteOne();

    res.status(200).json({ message: "Player deleted successfully." });
  } catch (error) {
    console.error("Error deleting player:", error);
    res.status(500).json({
      message: "Error deleting player.",
      error: error.message,
    });
  }
};

// ---------- Highlight photo helpers ----------

// Add single photo
const addHighlightPhoto = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Admins only." });

    const player = await Player.findById(req.params.playerId);
    if (!player) return res.status(404).json({ message: "Player not found." });

    if (!req.file)
      return res.status(400).json({ message: "No file uploaded." });

    const photoUrl = await uploadToS3(req.file, "highlight/photos/");
    player.highlightPhotos = player.highlightPhotos || [];
    player.highlightPhotos.push(photoUrl);

    await player.save();
    res
      .status(200)
      .json({ message: "Photo added.", data: player.highlightPhotos });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Edit single photo by index
const editHighlightPhoto = async (req, res) => {
  try {
    const { playerId, index } = req.params;
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Admins only." });

    const player = await Player.findById(playerId);
    if (!player) return res.status(404).json({ message: "Player not found." });

    if (!req.file)
      return res.status(400).json({ message: "No file uploaded." });

    const idx = parseInt(index);
    if (idx < 0 || idx >= player.highlightPhotos.length)
      return res.status(400).json({ message: "Invalid index." });

    await deleteFromS3(player.highlightPhotos[idx]);
    player.highlightPhotos[idx] = await uploadToS3(
      req.file,
      "highlight/photos/"
    );
    await player.save();

    res
      .status(200)
      .json({ message: "Photo updated.", data: player.highlightPhotos });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Delete single photo by index
const deleteHighlightPhoto = async (req, res) => {
  try {
    const { playerId, index } = req.params;
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Admins only." });

    const player = await Player.findById(playerId);
    if (!player) return res.status(404).json({ message: "Player not found." });

    const idx = parseInt(index);
    if (idx < 0 || idx >= player.highlightPhotos.length)
      return res.status(400).json({ message: "Invalid index." });

    await deleteFromS3(player.highlightPhotos[idx]);
    player.highlightPhotos.splice(idx, 1);
    await player.save();

    res
      .status(200)
      .json({ message: "Photo deleted.", data: player.highlightPhotos });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Add single video
const addHighlightVideo = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Admins only." });

    const player = await Player.findById(req.params.playerId);
    if (!player) return res.status(404).json({ message: "Player not found." });

    const { url } = req.body;
    if (!url)
      return res.status(400).json({ message: "Video URL is required." });

    player.highlightVideos = player.highlightVideos || [];
    player.highlightVideos.push(url);
    await player.save();

    res
      .status(200)
      .json({ message: "Video added.", data: player.highlightVideos });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Edit single video by index
const editHighlightVideo = async (req, res) => {
  try {
    const { playerId, index } = req.params;
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Admins only." });

    const player = await Player.findById(playerId);
    if (!player) return res.status(404).json({ message: "Player not found." });

    const idx = parseInt(index);
    if (idx < 0 || idx >= player.highlightVideos.length)
      return res.status(400).json({ message: "Invalid index." });

    const { url } = req.body;
    if (!url)
      return res.status(400).json({ message: "Video URL is required." });

    player.highlightVideos[idx] = url;
    await player.save();

    res
      .status(200)
      .json({ message: "Video updated.", data: player.highlightVideos });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Delete single video by index
const deleteHighlightVideo = async (req, res) => {
  try {
    const { playerId, index } = req.params;
    if (!req.user || req.user.role !== "Admin")
      return res.status(403).json({ message: "Admins only." });

    const player = await Player.findById(playerId);
    if (!player) return res.status(404).json({ message: "Player not found." });

    const idx = parseInt(index);
    if (idx < 0 || idx >= player.highlightVideos.length)
      return res.status(400).json({ message: "Invalid index." });

    player.highlightVideos.splice(idx, 1);
    await player.save();

    res
      .status(200)
      .json({ message: "Video deleted.", data: player.highlightVideos });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export {
  addPlayer,
  fetchPlayers,
  fetchPlayerById,
  editPlayer,
  deletePlayer,
  addHighlightPhoto,
  editHighlightPhoto,
  deleteHighlightPhoto,
  addHighlightVideo,
  editHighlightVideo,
  deleteHighlightVideo,
};
