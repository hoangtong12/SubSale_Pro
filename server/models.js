import mongoose from "mongoose";
const { Schema, model, models } = mongoose;
const userSchema = new Schema({
  username: { type: String, required: true, unique: true, trim: true, lowercase: true },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ["member", "admin"], default: "member" },
  status: { type: String, enum: ["active", "blocked"], default: "active" },
  balance: { type: Number, default: 0, min: 0 }
}, { timestamps: true });
const platformSchema = new Schema({ name: { type: String, required: true }, slug: { type: String, unique: true }, active: { type: Boolean, default: true } }, { timestamps: true });
const categorySchema = new Schema({ platform: { type: Schema.Types.ObjectId, ref: "Platform", required: true }, name: { type: String, required: true }, active: { type: Boolean, default: true } }, { timestamps: true });
const packageSchema = new Schema({
  category: { type: Schema.Types.ObjectId, ref: "Category", required: true },
  name: { type: String, required: true }, description: String,
  pricePer1000: { type: Number, required: true, min: 0 },
  minQuantity: { type: Number, default: 1, min: 1 },
  maxQuantity: { type: Number, default: 100000, min: 1 },
  estimatedMinutes: { type: Number, default: 1440, min: 1 },
  warrantyDays: { type: Number, default: 0, min: 0 },
  active: { type: Boolean, default: true }
}, { timestamps: true });
const orderSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  package: { type: Schema.Types.ObjectId, ref: "Package", required: true },
  packageName: String, targetUrl: { type: String, required: true },
  quantity: { type: Number, required: true }, unitPrice: Number, total: Number,
  status: { type: String, enum: ["pending", "processing", "completed", "partial", "canceled", "refunded"], default: "pending" },
  providerOrderId: String, notes: String
}, { timestamps: true });
const transactionSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  type: { type: String, enum: ["deposit", "order", "refund", "adjustment"], required: true },
  amount: { type: Number, required: true },
  status: { type: String, enum: ["pending", "completed", "failed"], default: "pending" },
  reference: { type: String, unique: true, sparse: true },
  description: String,
  providerTransactionId: { type: String, unique: true, sparse: true }
}, { timestamps: true });
const auditSchema = new Schema({ actor: String, action: String, target: String, detail: Schema.Types.Mixed, ip: String }, { timestamps: true });
export const User = models.User || model("User", userSchema);
export const Platform = models.Platform || model("Platform", platformSchema);
export const Category = models.Category || model("Category", categorySchema);
export const Package = models.Package || model("Package", packageSchema);
export const Order = models.Order || model("Order", orderSchema);
export const Transaction = models.Transaction || model("Transaction", transactionSchema);
export const AuditLog = models.AuditLog || model("AuditLog", auditSchema);
