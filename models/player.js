import mongoose from "mongoose";

const playerSchema = new mongoose.Schema(
  {
    // --- Personal Details ---
    profilePicture: {
      type: String,
      required: false,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    dateOfBirth: {
      type: Date,
      required: true,
    },
    nationality: {
      type: String,
      required: true,
    },
    addressLineOne: {
      type: String,
    },
    addressLineTwo: {
      type: String,
    },
    city: {
      type: String,
    },
    postalCode: {
      type: String,
    },
    contactNumber: {
      type: String,
    },

    // --- License Details ---
    licenseSerialNumber: {
      type: String,
      required: true,
      unique: true,
    },
    licenseCardImage: {
      type: String,
    },

    // --- Medical Details ---
    medicalIssueDate: {
      type: Date,
    },
    medicalDueDate: {
      type: Date,
    },
    medicalReportImage: {
      type: String,
    },

    // --- Official Details ---
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: false,
    },
    teamName: {
      type: String,
      required: true,
    },
    sponsors: {
      type: [String],
    },
    raceCategory: {
      type: String,
      required: true,
    },

    // --- Achievements ---
    bestAchievements: {
      type: [String],
    },
    championshipNames: {
      type: [String],
    },

    // --- Statistics ---
    numberOfRacesParticipated: {
      type: Number,
      default: 0,
    },
    numberOfTrophies: {
      type: Number,
      default: 0,
    },
    numberOfFirstPlaces: {
      type: Number,
      default: 0,
    },
    totalWinningPrizeAmount: {
      type: Number,
      default: 0,
    },

    // --- Highilights ---
    highlightPhotos: {
      type: [String],
    },
    highlightVideos: {
      type: [String],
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

    // --- Featured Flag ---
    isFeatured: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const Player = mongoose.model("Player", playerSchema);
export default Player;
