import { MongoClient, Db } from "mongodb";

if (!process.env.MONGODB_URI) {
  throw new Error("MONGODB_URI is not defined in environment variables");
}

let client: MongoClient;
let db: Db;

export async function connectMongo(): Promise<Db> {
  if (db) return db;
  client = new MongoClient(process.env.MONGODB_URI!);
  await client.connect();
  db = client.db(); // uses DB name from URI (servicehub_app)
  console.log("✅ Connected to MongoDB:", db.databaseName);
  return db;
}

export function getDb(): Db {
  if (!db) throw new Error("MongoDB not connected — call connectMongo() first");
  return db;
}
