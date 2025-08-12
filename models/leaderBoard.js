import mongoose from "mongoose";

const leaderBoardSchema = mongoose.Schema(
  {
    raceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Race",
      required: true,
    },
    position: {
      type: Number,
      required: true,
    },
    playerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Player",
    },
    driverName: {
      type: String,
      required: true,
      trim: true,
    },
    team: {
      type: String,
      required: true,
      trim: true,
    },
    lap: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["In Track", "Pit Stop", "Injured", "Finished"],
      required: true,
    },
  },
  { timestamps: true }
);

const LeaderBoard = mongoose.model("LeaderBoard", leaderBoardSchema);

leaderBoardSchema.index({ raceId: 1, playerId: 1 }, { unique: true });

export default LeaderBoard;
