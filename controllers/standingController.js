import Race from "../models/race.js";
import RaceResult from "../models/raceResults.js";
import StandingPointAllocation from "../models/standingPointAlocation.js";
import PlayerStanding from "../models/playerStanding.js";
import mongoose from "mongoose";

const normalize = (s = "") =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .trim();

const buildAllocationMap = (allocations) => {
  const map = {
    first: null,
    second: null,
    third: null,
    championshipWinner: null,
    raw: {},
  };

  for (const a of allocations) {
    const key = normalize(a.achievementOrPosition || "");
    map.raw[key] = a.point;

    // heuristics
    if (/^1(st)?place?$/.test(key) || /(first|1st|1)/.test(key)) {
      if (map.first === null) map.first = a.point;
    }
    if (/^2(nd)?place?$/.test(key) || /(second|2nd|2)/.test(key)) {
      if (map.second === null) map.second = a.point;
    }
    if (/^3(rd)?place?$/.test(key) || /(third|3rd|3)/.test(key)) {
      if (map.third === null) map.third = a.point;
    }
    if (
      key.includes("championship") ||
      key.includes("champion") ||
      key.includes("winner")
    ) {
      if (map.championshipWinner === null) map.championshipWinner = a.point;
    }
  }

  return map;
};

const determinePointsForPosition = (
  position,
  isChampionship,
  allocationMap
) => {
  if (!position || typeof position !== "number") return 0;

  if (isChampionship && position === 1) {
    if (typeof allocationMap.championshipWinner === "number") {
      return allocationMap.championshipWinner;
    }
    if (typeof allocationMap.first === "number") return allocationMap.first;
    return 0;
  }

  // non-champ or other positions
  if (position === 1 && typeof allocationMap.first === "number")
    return allocationMap.first;
  if (position === 2 && typeof allocationMap.second === "number")
    return allocationMap.second;
  if (position === 3 && typeof allocationMap.third === "number")
    return allocationMap.third;

  return 0;
};

// apply standing allocation points to the players
const applyStandingsForRace = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    await session.startTransaction();

    // Check for Admin role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }

    const { raceId } = req.params;
    if (!raceId || !mongoose.Types.ObjectId.isValid(raceId)) {
      return res.status(400).json({ message: "Invalid race id" });
    }

    // Check if standings have already been applied for this race
    const existingRace = await Race.findById(raceId).session(session);
    if (!existingRace) {
      return res.status(404).json({ message: "Race not found" });
    }

    if (existingRace.standingsApplied) {
      return res.status(400).json({
        message: "Standings have already been applied for this race.",
        raceId,
        awards: [],
      });
    }

    // Mark race as having standings applied
    const updatedRace = await Race.findByIdAndUpdate(
      raceId,
      {
        $set: {
          standingsApplied: true,
          standingsAppliedAt: new Date(),
        },
      },
      { new: true, session }
    );

    // Load results for awarding
    const results = await RaceResult.find({ race: raceId })
      .sort({ finishingPosition: 1 })
      .session(session);

    if (!results || results.length === 0) {
      // Rollback the race update if no results found
      await Race.findByIdAndUpdate(
        raceId,
        { $unset: { standingsApplied: "", standingsAppliedAt: "" } },
        { session }
      );
      await session.abortTransaction();
      return res.status(404).json({
        message: "No race results found for this race",
      });
    }

    // Load allocation map
    const allocations = await StandingPointAllocation.find({}).session(session);
    const allocationMap = buildAllocationMap(allocations);

    // Determine awards
    const awards = [];
    for (const rr of results) {
      const pos = Number(rr.finishingPosition);
      const pts = determinePointsForPosition(
        pos,
        !!updatedRace.isChampionship,
        allocationMap
      );
      if (pts > 0) {
        awards.push({
          player: rr.player,
          playerName: rr.playerName,
          finishingPosition: pos,
          points: pts,
        });
      }
    }

    if (awards.length === 0) {
      await session.commitTransaction();
      return res.status(200).json({
        message: "No allocations configured; race marked as applied",
        raceId,
        awards: [],
      });
    }

    const updateOps = awards.map((award) =>
      PlayerStanding.findOneAndUpdate(
        { player: award.player },
        {
          $inc: { points: award.points },
          $setOnInsert: {
            player: award.player,
            playerName: award.playerName,
          },
        },
        {
          upsert: true,
          new: true,
          setDefaultsOnInsert: true,
          session,
        }
      )
    );

    await Promise.all(updateOps);

    // Get updated standings
    const aggregated = await PlayerStanding.aggregate([
      {
        $lookup: {
          from: "players",
          localField: "player",
          foreignField: "_id",
          as: "playerDoc",
        },
      },
      {
        $unwind: {
          path: "$playerDoc",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          _id: 0,
          player: "$player",
          playerName: {
            $ifNull: ["$playerDoc.name", "$playerName"],
          },
          points: 1,
          playerDoc: {
            _id: "$playerDoc._id",
            name: "$playerDoc.name",
            teamName: "$playerDoc.teamName",
            profilePicture: "$playerDoc.profilePicture",
          },
        },
      },
      { $sort: { points: -1 } },
    ]).session(session);

    await session.commitTransaction();

    return res.status(200).json({
      message: "Standings applied for race successfully.",
      raceId,
      awards,
      standings: aggregated,
    });
  } catch (err) {
    console.error("applyStandingsForRace err:", err);

    // Rollback transaction
    await session.abortTransaction();

    return res.status(500).json({
      message: "Server error",
      error: err.message,
    });
  } finally {
    session.endSession();
  }
};

// get complete standing board
const getStandings = async (req, res) => {
  try {
    // Check for Admin role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({
        message: "Access denied. Admins only.",
      });
    }

    const aggregated = await PlayerStanding.aggregate([
      {
        $lookup: {
          from: "players",
          localField: "player",
          foreignField: "_id",
          as: "playerDoc",
        },
      },
      {
        $unwind: {
          path: "$playerDoc",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          _id: 0,
          player: "$player",
          playerName: {
            $ifNull: ["$playerDoc.name", "$playerName"],
          },
          points: 1,
          playerDoc: {
            _id: "$playerDoc._id",
            name: "$playerDoc.name",
            teamName: "$playerDoc.teamName",
            profilePicture: "$playerDoc.profilePicture",
          },
        },
      },
      { $sort: { points: -1 } },
    ]);

    return res.status(200).json({
      message: "Standings fetched successfully",
      data: aggregated,
    });
  } catch (err) {
    console.error("getStandings err:", err);
    return res.status(500).json({
      message: "Server error",
      error: err.message,
    });
  }
};

// get latest players
const fetchTopPlayersPublic = async (req, res) => {
  try {
    const limit = Math.max(1, parseInt(req.query.limit) || 2);
    const standings = await PlayerStanding.getStandingsWithPlayerData();
    const sliced = standings.slice(0, limit);
    res.status(200).json({ message: "Top players fetched", data: sliced });
  } catch (err) {
    console.error("fetchTopPlayersPublic:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// get all players in standings (public)
const fetchAllPlayersPublic = async (req, res) => {
  try {
    const standings = await PlayerStanding.getStandingsWithPlayerData();
    res.status(200).json({ message: "All players fetched", data: standings });
  } catch (err) {
    console.error("fetchAllPlayersPublic:", err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

export {
  applyStandingsForRace,
  getStandings,
  fetchTopPlayersPublic,
  fetchAllPlayersPublic,
};
