import express from "express";
import {
  createNotification,
  deleteNotification,
  editNotification,
  fetchSingleNotification,
  getAllNotifications,
  sendNotification,
  toggleNotificationStatus,
} from "../controllers/notificationController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const notificationRoutes = express.Router();

notificationRoutes.post(
  "/create",
  authMiddleware,
  upload.single("thumbnail"),
  createNotification
);
notificationRoutes.get("/fetch", authMiddleware, getAllNotifications);
notificationRoutes.put("/toggle/:id", authMiddleware, toggleNotificationStatus);
notificationRoutes.delete("/delete/:id", authMiddleware, deleteNotification);
notificationRoutes.get("/fetch/:id", authMiddleware, fetchSingleNotification);
notificationRoutes.put(
  "/edit/:id",
  authMiddleware,
  upload.single("thumbnail"),
  editNotification
);

//send a notification race details
notificationRoutes.post("/notify", async (req, res) => {
  const { email, raceId } = req.body;
  if (!email || !raceId) {
    return res.status(400).json({ message: "Email and raceId required" });
  }

  try {
    const race = await Race.findById(raceId);
    if (!race) return res.status(404).json({ message: "Race not found" });

    const raceDateTime = new Date(`${race.date.toISOString().split("T")[0]}T${race.startTime}:00`);
    const notifyTime = new Date(raceDateTime.getTime() - 30 * 60 * 1000);

    if (notifyTime <= new Date()) {
      return res.status(400).json({ message: "Too late to schedule notification" });
    }

    // Schedule job
    schedule.scheduleJob(notifyTime, async () => {
      try {
        await sendNotification({ to: email, race });
        console.log(`Notification sent to ${email} at ${new Date().toISOString()}`);
      } catch (err) {
        console.error("Scheduled notification failed:", err);
      }
    });

    res.status(200).json({ message: "Notification scheduled" });
  } catch (error) {
    res.status(500).json({ message: "Failed to schedule notification", error });
  }
});

export default notificationRoutes;
