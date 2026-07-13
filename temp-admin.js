import { MongoClient } from 'mongodb';

async function run() {
  const uri = "mongodb://db_user:2441139@ac-m0qkzgq-shard-00-00.34kl52y.mongodb.net:27017,ac-m0qkzgq-shard-00-01.34kl52y.mongodb.net:27017,ac-m0qkzgq-shard-00-02.34kl52y.mongodb.net:27017/servicehub_auth?ssl=true&replicaSet=atlas-gghf9y-shard-0&authSource=admin&appName=Database";
  const client = new MongoClient(uri);
  
  try {
    await client.connect();
    const db = client.db('servicehub_auth');
    await db.collection('user').updateOne({ email: 'shihab@gmail.com' }, { $set: { role: 'admin' } });
    console.log('Updated shihab@gmail.com to admin role!');
  } finally {
    await client.close();
  }
}

run();
