import mongoose from "mongoose";

const fanSchema = mongoose.Schema(
  {
    // --- Personal Details ---
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    profilePicture: {
      type: String,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phoneNumber: {
      type: String,
      required: true,
      trim: true,
    },
    addressLineOne: {
      type: String,
      required: true,
    },
    addressLineTwo: {
      type: String,
      required: true,
    },
    city: {
      type: String,
      required: true,
    },
    zipCode: {
      type: String,
      required: true,
    },

    // --- Authentication ---
    password: {
      type: String,
      required: true,
      select: false,
    },
    passwordResetToken: {
      type: String,
      select: false,
    },
    passwordResetExpires: {
      type: Date,
      select: false,
    },

    // --- Preferences ---
    favoriteDriverOrRider: {
      type: String,
    },
    favoriteEvent: {
      type: String,
    },
    subscribedEmail: {
      type: String,
      lowercase: true,
      trim: true,
    },

    // --- Activity Tracking ---
    comments: {
      type: [String],
      default: [],
    },
    restrictedBehaviors: {
      type: [String],
      default: [],
    },
    lastLoginDate: {
      type: Date,
    },
    status: {
      type: String,
      enum: ["Active", "Inactive", "Suspended"],
      default: "Active",
    },
  },
  { timestamps: true }
);

const Fan = mongoose.model("Fan", fanSchema);

export default Fan;
