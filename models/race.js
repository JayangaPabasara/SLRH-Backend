import mongoose from "mongoose";

// --- Medical Members Schema ---
const MedicalMemberSchema = mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      required: true,
    },
  },
  { _id: false }
);

// --- Players Schema ---
const PlayerSchema = mongoose.Schema(
  {
    playerId: {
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
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: false,
    },
    teamName: {
      type: String,
      required: false,
    },
  },
  { _id: false }
);

// --- Fan Ratings Schema ---
const FanRatingSchema = mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Fan",
      required: true,
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      required: true,
    },
    comment: {
      type: String,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

// --- Race Schema ---
const RaceSchema = mongoose.Schema(
  {
    // --- Basic Info ---
    name: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
    },
    season: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      default: "",
    },

    // --- Venue ---
    trackName: {
      type: String,
      required: true,
    },
    location: {
      type: String,
      required: true,
    },
    lapDistance: {
      type: Number,
      required: true,
    },
    lapCount: {
      type: Number,
      required: true,
    },

    // --- Timing ---
    date: {
      type: Date,
      required: true,
    },
    startTime: {
      type: String,
      required: true,
    },
    duration: {
      type: String,
      required: true,
    },

    // --- Officials ---
    raceDirectorName: {
      type: String,
      required: true,
    },
    medicalTeam: {
      type: [MedicalMemberSchema],
      default: [],
    },
    participants: {
      type: [PlayerSchema],
      default: [],
    },

    // --- Weather ---
    weatherCondition: {
      type: String,
      default: "",
    },
    temperature: {
      type: Number,
      default: null,
    },
    trackStatus: {
      type: String,
      enum: ["Dry", "Wet", "Slippery"],
      default: "",
    },

    // --- Prize ---
    prizes: {
      firstPlace: {
        type: String,
        default: "",
      },
      secondPlace: {
        type: String,
        default: "",
      },
      thirdPlace: {
        type: String,
        default: "",
      },
      otherPrizes: {
        type: String,
        default: "",
      },
    },

    // --- Championship ---
    isChampionship: {
      type: Boolean,
      default: false,
    },

    // --- Banner ---
    banner: {
      type: String,
      default: "",
    },

    // --- Fan Ratings ---
    fanRatings: {
      type: [FanRatingSchema],
      default: [],
    },

    // --- Live Coverage ---
    liveCoverage: {
      liveRaceLink: {
        type: String,
        default: "",
        trim: true,
      },
      streamStatus: {
        type: String,
        enum: ["Schedule", "Live", "Offline", "Ended"],
        default: "Offline",
      },
      scheduledDateTime: {
        type: Date,
        default: null,
      },
      platform: {
        type: String,
        default: "",
        trim: true,
      },
      privacy: {
        type: String,
        enum: ["Public", "LoggedIn", "VIP"],
        default: "Public",
      },
      chatEmbed: {
        type: Boolean,
        default: false,
      },
    },
  },
  { timestamps: true }
);

const Race = mongoose.model("Race", RaceSchema);

export default Race;
