import mongoose from "mongoose";

const notificationSchema = mongoose.Schema(
  {
    heading: {
      type: String,
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    thumbnail: {
      type: String,
      required: false,
    },
    actionLink: {
      type: String,
      required: false,
    },
    scheduledPublishTime: {
      type: Date,
      required: false,
    },
    visibility: {
      type: String,
      enum: ["Public", "LogedIn", "VIP"],
      default: "Public",
    },
    status: {
      type: String,
      enum: ["online", "offline"],
      default: "offline",
    },
  },
  {
    timestamps: true,
  }
);

const Notification = mongoose.model("Notification", notificationSchema);

export default Notification;
