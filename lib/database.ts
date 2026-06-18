import * as SQLite from 'expo-sqlite';

const db = SQLite.openDatabaseSync('allerguard.db');

// ✅ Initialize tables if they don’t exist
export async function initDatabase() {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS allergens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      severity TEXT,
      summary TEXT
    );

    CREATE TABLE IF NOT EXISTS user_allergens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      allergen_id INTEGER,
      notes TEXT,
      FOREIGN KEY(allergen_id) REFERENCES allergens(id)
    );

    CREATE TABLE IF NOT EXISTS scans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT,
      text TEXT,
      detected_allergens TEXT,
      scanned_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);
  console.log("✅ SQLite tables ready");
}

export { db };
