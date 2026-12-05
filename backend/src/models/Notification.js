import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    type: {
      type: String,
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ["admin", "ra", "bde"],
      required: true,
      index: true,
    },
    targetRole: {
      type: String,
      default: null,
    },
    targetUser: {
      type: String,
      default: null,
      index: true,
    },
    targetEmail: {
      type: String,
      default: null,
      lowercase: true,
      trim: true,
    },
    leadId: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    batchId: {
      type: String,
      default: null,
    },
    requestId: {
      type: String,
      default: null,
    },
    company: {
      type: String,
      default: "",
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      default: "",
      trim: true,
    },
    time: {
      type: String,
      default: "Just now",
    },
    tone: {
      type: String,
      enum: ["blue", "green", "amber", "red"],
      default: "blue",
    },
    urgent: {
      type: Boolean,
      default: false,
    },
    completed: {
      type: Boolean,
      default: false,
    },
    actionUrl: {
      type: String,
      default: null,
    },
    actionLabel: {
      type: String,
      default: null,
    },
    category: {
      type: String,
      default: null,
    },
    readBy: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

notificationSchema.index({ role: 1, targetUser: 1, createdAt: -1 });

export const Notification =
  mongoose.models.Notification ||
  mongoose.model("Notification", notificationSchema);
