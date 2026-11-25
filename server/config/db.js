
import mongoose from "mongoose";
import dns from "node:dns";

// Sử dụng Google DNS để xử lý truy vấn MongoDB Atlas SRV
dns.setServers(["8.8.8.8", "8.8.4.4"]);

let connection;

export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing");
  }

  if (!connection) {
    connection = mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 15000,
    });
  }

  await connection;

  console.log("MongoDB connected successfully");

  return mongoose.connection;
}
