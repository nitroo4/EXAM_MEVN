import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    nom: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    motDePasse: {
      type: String,
      required: true
    },
    role: {
      type: String,
      enum: ["ADMIN"],
      default: "ADMIN"
    }
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
