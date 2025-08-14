import RaceResult from "../models/raceResults.js";
import LeaderBoard from "../models/leaderBoard.js";
import Race from "../models/race.js";

const saveRaceResults = async (req, res) => {
  try {
    const { raceId } = req.body;

    // Admin check
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied." });
    }

    // Check if race exists
    const race = await Race.findById(raceId);
    if (!race) {
      return res.status(404).json({ message: "Race not found." });
    }

    // Check if results already saved
    const existingResults = await RaceResult.find({ race: raceId });
    if (existingResults.length > 0) {
      return res
        .status(400)
        .json({ message: "Results already saved for this race." });
    }

    // Get final leaderboard data (sorted by final position)
    const leaderboard = await LeaderBoard.find({ raceId }).sort("position");

    if (leaderboard.length === 0) {
      return res.status(404).json({ message: "No leaderboard data found." });
    }

    // Transform leaderboard data into RaceResult format
    const resultEntries = leaderboard.map((entry) => ({
      race: entry.raceId,
      player: entry.playerId,
      playerName: entry.driverName,
      startingPosition:
        race.participants.find(
          (p) => p.playerId.toString() === entry.playerId.toString()
        )?.startingPosition || 0,
      finishingPosition: entry.position,
      totalTime: "Pending",
      bestLapTime: "Pending",
      status: entry.status === "Finished" ? "Finished" : "Did Not Finish",
    }));

    // Save results
    const saved = await RaceResult.insertMany(resultEntries);

    res.status(201).json({
      message: "Race results saved successfully.",
      data: saved,
    });
  } catch (error) {
    console.error("Error saving race results:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

const updateRaceResult = async (req, res) => {
  try {
    const { id } = req.params;
    const updateFields = req.body;

    const updated = await RaceResult.findByIdAndUpdate(id, updateFields, {
      new: true,
    });

    if (!updated) {
      return res.status(404).json({ message: "Race result not found." });
    }

    res.status(200).json({
      message: "Race result updated.",
      data: updated,
    });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Error updating result", error: err.message });
  }
};

const fetchRaceResultByRaceId = async (req, res) => {
  try {
    const { id } = req.params;

    // Find all results for the given race and populate player & race details
    const results = await RaceResult.find({ race: id })
      .populate({
        path: "race",
        select: "raceName location date",
      })
      .populate({
        path: "player",
        select: "name nationality profilePicture",
      })
      .sort({ finishingPosition: 1 });

    if (!results || results.length === 0) {
      return res
        .status(404)
        .json({ message: "No results found for this race." });
    }

    res.status(200).json({
      message: "Race results fetched successfully.",
      data: results,
    });
  } catch (error) {
    console.error("Error fetching race results:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export { saveRaceResults, updateRaceResult, fetchRaceResultByRaceId };
