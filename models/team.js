import mongoose from "mongoose";

const teamSchema = new mongoose.Schema(
  {
    bannerPoster: {
      type: String,
      required: false,
    },
    teamLogo: {
      type: String,
      required: false,
    },
    teamLogo: {
      type: String,
      required: false,
    },
    teamName: {
      type: String,
      required: true,
      trim: true,
    },
    raceCategories: {
      type: [String],
      required: true,
      trim: true,
    },
    bestAchievements: {
      type: [String],
      required: false,
      trim: true,
    },
    sponsors: {
      type: [String],
      required: true,
    },
    driversRiders: {
      type: [String],
      required: false,
      trim: true,
    },
    otherMembers: {
      type: [String],
      required: false,
      trim: true,
    },
    numberOfRaceParticipated: {
      type: Number,
      required: false,
      default: 0,
    },
    numberOfTrofie: {
      type: Number,
      required: false,
      default: 0,
    },
    numberOfFirstPlaces: {
      type: Number,
      required: false,
      default: 0,
    },
    totalWinningPrizeAmount: {
      type: Number,
      required: false,
      default: 0,
    },
    teamHighlightPhotos: {
      type: [String],
    },
    teamHighlightVideos: {
      type: [String],
    },
  },
  {
    timestamps: true,
  }
);

const Team = mongoose.model("Team", teamSchema);

export default Team;
