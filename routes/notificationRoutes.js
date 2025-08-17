import express from "express";
import {
  createNotification,
  deleteNotification,
  getAllNotifications,
  toggleNotificationStatus,
  fetchSingleNotification,
  editNotification,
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

export default notificationRoutes;
