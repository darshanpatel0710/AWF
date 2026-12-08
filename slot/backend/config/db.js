// Connects to MongoDB using the connection string in .env
const dns = require('dns');
const mongoose = require('mongoose');

// Some networks refuse the SRV DNS lookup that Atlas needs; use public DNS servers instead
dns.setServers(['8.8.8.8', '1.1.1.1']);

async function connectDB() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is missing in .env');
  await mongoose.connect(process.env.MONGO_URI);
  console.log(`[DB] Connected to MongoDB: ${mongoose.connection.name}`);
}

module.exports = connectDB;