import mongoose from "mongoose";

// What an admin changed, kept on the server so it cannot be cleared from a browser.
const adminAuditSchema = new mongoose.Schema(
  {
    actor: { type: String, default: "admin" },
    action: { type: String, required: true },
    target: { type: String, default: "" },
    details: { type: String, default: "" },
    ip: { type: String, default: "" },
  },
  { timestamps: { createdAt: "at", updatedAt: false } }
);
adminAuditSchema.index({ at: -1 });

export default mongoose.model("AdminAudit", adminAuditSchema);
