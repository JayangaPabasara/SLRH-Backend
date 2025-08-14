import Notification from "../models/notification.js";

const checkScheduledNotifications = async (io) => {
  const now = new Date();
  const notifications = await Notification.find({
    status: "offline",
    scheduledPublishTime: { $lte: now },
  });

  for (const notification of notifications) {
    notification.status = "online";
    await notification.save();
    io.emit("new-notification", notification);
  }
};

export default checkScheduledNotifications;
