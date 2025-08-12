import mongoose from "mongoose";

const adminPanelUserSchema = mongoose.Schema(
  {
    // --- Personal Details ---
    fullName: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      unique: true,
      lowercase: true,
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
    // --- Other Details ---
    role: {
      type: String,
      enum: ["Admin", "Photographer", "Editor", "Reporter"],
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const AdminPanelUser = mongoose.model("AdminPanelUser", adminPanelUserSchema);

export default AdminPanelUser;
