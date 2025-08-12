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

// apply standing alocation points to the players
const applyStandingsForRace = async (req, res) => {
  const session = await mongoose.startSession().catch(() => null);
  try {
    const { raceId } = req.params;
    if (!raceId || !mongoose.Types.ObjectId.isValid(raceId)) {
      return res.status(400).json({ message: "Invalid race id" });
    }

    const lockedRace = await Race.findOneAndUpdate(
      { _id: raceId, standingsApplied: { $ne: true } },
      { $set: { standingsApplied: true, standingsAppliedAt: new Date() } },
      { new: true }
    );

    if (!lockedRace) {
      return res
        .status(400)
        .json({ message: "Standings already applied for this race." });
    }

    // load results for awarding
    const results = await RaceResult.find({ race: raceId }).sort({
      finishingPosition: 1,
    });
    if (!results || results.length === 0) {
      await Race.findByIdAndUpdate(raceId, {
        $unset: { standingsApplied: "", standingsAppliedAt: "" },
      });
      return res
        .status(404)
        .json({ message: "No race results found for this race" });
    }

    // load allocation map
    const allocations = await StandingPointAllocation.find({});
    const allocationMap = buildAllocationMap(allocations);

    // determine awards
    const awards = [];
    for (const rr of results) {
      const pos = Number(rr.finishingPosition);
      const pts = determinePointsForPosition(
        pos,
        !!lockedRace.isChampionship,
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
      return res.status(200).json({
        message: "No allocations configured; race marked as applied",
        awards: [],
      });
    }

    const updateOps = awards.map((a) =>
      PlayerStanding.findOneAndUpdate(
        { player: a.player },
        { $inc: { points: a.points }, $set: { playerName: a.playerName } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      )
    );
    await Promise.all(updateOps);

    // Return aggregated standings
    const aggregated = await PlayerStanding.aggregate([
      {
        $group: {
          _id: "$player",
          points: { $sum: "$points" },
          playerName: { $first: "$playerName" },
        },
      },
      {
        $lookup: {
          from: "players",
          localField: "_id",
          foreignField: "_id",
          as: "playerDoc",
        },
      },
      { $unwind: { path: "$playerDoc", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          player: "$_id",
          playerName: 1,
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
      message: "Standings applied for race.",
      raceId,
      awards,
      standings: aggregated,
    });
  } catch (err) {
    console.error("applyStandingsForRace err:", err);
    try {
      if (req.params && req.params.raceId) {
        await Race.findByIdAndUpdate(req.params.raceId, {
          $unset: { standingsApplied: "", standingsAppliedAt: "" },
        });
      }
    } catch (undoErr) {
      console.error("Failed to rollback race.standingsApplied:", undoErr);
    }
    return res
      .status(500)
      .json({ message: "Server error", error: err.message });
  } finally {
    if (session) session.endSession();
  }
};

// get complete standing board
const getStandings = async (req, res) => {
  try {
    const aggregated = await PlayerStanding.aggregate([
      {
        $group: {
          _id: "$player",
          points: { $sum: "$points" },
          playerName: { $first: "$playerName" },
        },
      },
      {
        $lookup: {
          from: "players",
          localField: "_id",
          foreignField: "_id",
          as: "playerDoc",
        },
      },
      { $unwind: { path: "$playerDoc", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          player: "$_id",
          playerName: 1,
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
    return res
      .status(200)
      .json({ message: "Standings fetched", data: aggregated });
  } catch (err) {
    console.error("getStandings err:", err);
    return res
      .status(500)
      .json({ message: "Server error", error: err.message });
  }
};

export { applyStandingsForRace, getStandings };
