import mongoose from "mongoose";

const RaceResultSchema = new mongoose.Schema(
  {
    race: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Race",
      required: true,
    },
    player: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Player",
      required: true,
    },
    playerName: {
      type: String,
      required: true,
    },
    startingPosition: {
      type: Number,
      required: true,
    },
    finishingPosition: {
      type: Number,
      required: true,
    },
    totalTime: {
      type: String,
      required: true,
    },
    bestLapTime: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["Finished", "Did Not Finish", "Disqualified", "Did Not Start"],
      default: "Finished",
    },
  },
  { timestamps: true }
);

const RaceResult = mongoose.model("RaceResult", RaceResultSchema);

export default RaceResult;
