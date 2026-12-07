import mongoose from "mongoose";

const settingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: "workspace",
    },
    general: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    credits: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    rules: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    notifications: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    strict: false,
  },
);

export const Setting = mongoose.model("Setting", settingSchema);
