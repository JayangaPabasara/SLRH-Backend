import express from "express";
import {
  createNotification,
  deleteNotification,
  getAllNotifications,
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

export default notificationRoutes;
