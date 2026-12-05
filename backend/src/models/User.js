import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [6, "Password must be at least 6 characters"],
    },
    role: {
      type: String,
      enum: {
        values: ["admin", "support_admin", "ra", "bde"],
        message: "Role must be admin, support_admin, ra, or bde",
      },
      default: "bde",
    },
    phone: {
      type: String,
      default: "",
      trim: true,
    },
    // For BDEs: Assigned Lead Category / Vertical specialization
    category: {
      type: String,
      default: "Students / Education",
    },
    department: {
      type: String,
      default: "Lead Generation",
    },
    // For BDEs: credit balance allocated by Admin
    credits: {
      type: Number,
      default: 500,
    },
    creditsUsed: {
      type: Number,
      default: 0,
    },
    // For Support Admins: Pre-approved direct lead downloads granted by Master Admin
    allowDownload: {
      type: Boolean,
      default: false,
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Hash password with bcrypt before saving to MongoDB
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Compare password method for login
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

export const User = mongoose.model("User", userSchema);
