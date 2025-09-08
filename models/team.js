import mongoose from "mongoose";
import slugify from "slugify";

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
      trim: true,
    },
    bestAchievements: {
      type: [String],
      required: false,
      trim: true,
    },
    sponsors: {
      type: [String],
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
    // --- Fan Ratings ---
    fanRatings: [
      {
        fan: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Fan",
        },
        rating: {
          type: Number,
          min: 1,
          max: 5,
        },
        comment: {
          type: String,
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    // --- Fan Votes ---
    votes: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Fan",
          required: true,
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  {
    timestamps: true,
  }
);

teamSchema.index({ teamName: "text", description: "text", location: "text" });

teamSchema.add({ slug: { type: String, index: true } });

teamSchema.pre('save', function(next) {
  if (this.isModified('name') || !this.slug) {
    const base = slugify(this.name || '', { lower: true, strict: true }).slice(0, 80);
    const suffix = this._id ? String(this._id).slice(-6) : Date.now().toString().slice(-6);
    this.slug = `${base}-${suffix}`;
  }
  next();
});

const Team = mongoose.model("Team", teamSchema);

export default Team;
