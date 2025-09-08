import Notification from "../models/notification.js";
import { getIO } from "../utils/socket.js";
import { v4 as uuidv4 } from "uuid";
import { PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import s3 from "../utils/s3.js";
import sharp from "sharp";

const BUCKET_NAME = process.env.S3_BUCKET_NAME;
const CDN_URL =
  process.env.CLOUDFRONT_URL || "https://d1e47042byy34l.cloudfront.net";

// Create Notification (Admin)
const createNotification = async (req, res) => {
  try {
    // check access role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }

    const {
      heading,
      content,
      actionLink,
      scheduledPublishTime,
      visibility,
      status,
    } = req.body;

    if (!heading || !content) {
      return res
        .status(400)
        .json({ message: "Heading and content are required." });
    }

    let thumbnailUrl = req.body.thumbnail || "";

    // If a file is uploaded, process and upload to S3
    if (req.file) {
      const filename = `${uuidv4()}_${req.file.originalname.replace(
        /\s+/g,
        "_"
      )}`;
      const optimizedImageBuffer = await sharp(req.file.buffer)
        .resize(800)
        .jpeg({ quality: 80 })
        .toBuffer();

      await s3.send(
        new PutObjectCommand({
          Bucket: BUCKET_NAME,
          Key: filename,
          Body: optimizedImageBuffer,
          ContentType: "image/jpeg",
        })
      );

      thumbnailUrl = `${CDN_URL}/${filename}`;
    }

    const notification = new Notification({
      heading,
      content,
      thumbnail: thumbnailUrl || undefined,
      actionLink,
      scheduledPublishTime,
      visibility,
      status: scheduledPublishTime ? "offline" : status || "online",
    });

    const saved = await notification.save();

    // Emit immediately if no schedule and status is online
    if (!scheduledPublishTime && saved.status === "online") {
      getIO.emit("new-notification", saved);
    }

    res.status(201).json({
      message: "Notification created successfully",
      data: saved,
    });
  } catch (err) {
    console.error("Create Notification Error:", err);
    res
      .status(500)
      .json({ message: "Failed to create notification", error: err.message });
  }
};

// Get All Notifications (Admin)
const getAllNotifications = async (req, res) => {
  try {
    // check access role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }

    const notifications = await Notification.find().sort({ createdAt: -1 });
    res.json({
      message: "Notifications fetched successfully",
      data: notifications,
    });
  } catch (err) {
    console.error("Get Notifications Error:", err);
    res
      .status(500)
      .json({ message: "Failed to fetch notifications", error: err.message });
  }
};

// Toggle Notification Status
const toggleNotificationStatus = async (req, res) => {
  try {
    //check access role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }

    const { id } = req.params;
    const notification = await Notification.findById(id);

    if (!notification) {
      return res.status(404).json({ message: "Notification not found" });
    }

    notification.status =
      notification.status === "online" ? "offline" : "online";
    await notification.save();

    if (notification.status === "online") {
      getIO().emit("new-notification", notification);
    }

    res.json({
      message: "Notification status toggled successfully",
      data: notification,
    });
  } catch (err) {
    console.error("Toggle Status Error:", err);
    res
      .status(500)
      .json({ message: "Failed to toggle status", error: err.message });
  }
};

// Delete Notification
const deleteNotification = async (req, res) => {
  try {
    // check access role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }

    const { id } = req.params;
    const notification = await Notification.findById(id);

    if (!notification) {
      return res.status(404).json({ message: "Notification not found" });
    }

    // If the notification has an S3 image, delete it
    if (notification.thumbnail && notification.thumbnail.includes(CDN_URL)) {
      const filename = notification.thumbnail.split("/").pop();
      await s3.send(
        new DeleteObjectCommand({
          Bucket: BUCKET_NAME,
          Key: filename,
        })
      );
    }

    await Notification.findByIdAndDelete(id);

    res.json({
      message: "Notification deleted successfully",
      data: notification,
    });
  } catch (err) {
    console.error("Delete Notification Error:", err);
    res
      .status(500)
      .json({ message: "Failed to delete notification", error: err.message });
  }
};

const publishScheduledNotifications = async () => {
  try {
    const now = new Date();

    // Find notifications scheduled to publish in the past and still offline
    const notificationsToPublish = await Notification.find({
      scheduledPublishTime: { $lte: now },
      status: "offline",
    });

    if (notificationsToPublish.length === 0) return;

    for (const notification of notificationsToPublish) {
      notification.status = "online";
      await notification.save();

      // Emit notification via socket.io
      getIO.emit("new-notification", notification);
      console.log(`Published scheduled notification: ${notification._id}`);
    }
  } catch (err) {
    console.error("Scheduled notification publish error:", err);
  }
};

// Fetch Single Notification (Admin)
const fetchSingleNotification = async (req, res) => {
  try {
    // check access role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }

    const { id } = req.params;
    const notification = await Notification.findById(id);

    if (!notification) {
      return res.status(404).json({ message: "Notification not found" });
    }

    res.json({
      message: "Notification fetched successfully",
      data: notification,
    });
  } catch (err) {
    console.error("Fetch Single Notification Error:", err);
    res
      .status(500)
      .json({ message: "Failed to fetch notification", error: err.message });
  }
};

// Edit Notification (Admin)
const editNotification = async (req, res) => {
  try {
    // check access role
    if (!req.user || req.user.role !== "Admin") {
      return res.status(403).json({ message: "Access denied. Admins only." });
    }

    const { id } = req.params;
    const notification = await Notification.findById(id);

    if (!notification) {
      return res.status(404).json({ message: "Notification not found" });
    }

    // Update fields
    const {
      heading,
      content,
      actionLink,
      scheduledPublishTime,
      visibility,
      status,
    } = req.body;

    if (heading !== undefined) notification.heading = heading;
    if (content !== undefined) notification.content = content;
    if (actionLink !== undefined) notification.actionLink = actionLink;
    if (scheduledPublishTime !== undefined)
      notification.scheduledPublishTime = scheduledPublishTime;
    if (visibility !== undefined) notification.visibility = visibility;
    if (status !== undefined) notification.status = status;

    // Handle new thumbnail
    if (req.file) {
      // delete old thumbnail if exists
      if (notification.thumbnail && notification.thumbnail.includes(CDN_URL)) {
        const oldFile = notification.thumbnail.split("/").pop();
        await s3.send(
          new DeleteObjectCommand({ Bucket: BUCKET_NAME, Key: oldFile })
        );
      }

      const filename = `${uuidv4()}_${req.file.originalname.replace(
        /\s+/g,
        "_"
      )}`;
      const optimizedImageBuffer = await sharp(req.file.buffer)
        .resize(800)
        .jpeg({ quality: 80 })
        .toBuffer();

      await s3.send(
        new PutObjectCommand({
          Bucket: BUCKET_NAME,
          Key: filename,
          Body: optimizedImageBuffer,
          ContentType: "image/jpeg",
        })
      );

      notification.thumbnail = `${CDN_URL}/${filename}`;
    }

    const updated = await notification.save();

    // Emit via socket if status is online
    if (updated.status === "online") {
      getIO.emit("new-notification", updated);
    }

    res.json({
      message: "Notification updated successfully",
      data: updated,
    });
  } catch (err) {
    console.error("Edit Notification Error:", err);
    res
      .status(500)
      .json({ message: "Failed to edit notification", error: err.message });
  }
};

const sendNotification = async ({ to, race }) => {
  const subject = `🏎️ Reminder: ${race.name} is starting soon!`;
  const text = `Hello,

You requested a reminder for the upcoming race.

🏁 Race: ${race.name}
📅 Date: ${race.date}
⏰ Time: ${race.startTime}
📍 Location: ${race.location}

We’ll see you at the race! 🚦

- Racing App Team
`;

  try {
    await sendEmail({ to, subject, text });
    console.log(`Notification email sent to ${to}`);
  } catch (error) {
    console.error("Error sending notification:", error);
    throw error;
  }
};

export {
  createNotification,
  getAllNotifications,
  toggleNotificationStatus,
  sendNotification,
  deleteNotification,
  publishScheduledNotifications,
  fetchSingleNotification,
  editNotification,
};
