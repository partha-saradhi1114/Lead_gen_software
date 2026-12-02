import mongoose from "mongoose";

const downloadRequestSchema = new mongoose.Schema(
  {
    requestedBy: {
      type: String,
      required: true,
      trim: true,
    },
    requestedByEmail: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },
    requestedByRole: {
      type: String,
      default: "support_admin",
    },
    sourcePage: {
      type: String,
      default: "Reports & Analytics",
    },
    recordCount: {
      type: Number,
      default: 0,
    },
    filterSummary: {
      type: String,
      default: "",
    },
    reason: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "consumed"],
      default: "pending",
      index: true,
    },
    reviewedBy: {
      type: String,
      default: "",
    },
    reviewedOn: {
      type: String,
      default: "",
    },
    rejectionReason: {
      type: String,
      default: "",
    },
    consumedOn: {
      type: String,
      default: "",
    },
    requestedOn: {
      type: String,
      default: () => new Date().toISOString().slice(0, 10),
    },
  },
  {
    timestamps: true,
  },
);

export const DownloadRequest = mongoose.model(
  "DownloadRequest",
  downloadRequestSchema,
);
