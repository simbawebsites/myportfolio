const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const db = new Database(path.join(DATA_DIR, 'marketplace.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function init() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      email         TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role          TEXT NOT NULL DEFAULT 'talent',
      created_at    TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      slug        TEXT NOT NULL UNIQUE,
      name        TEXT NOT NULL,
      description TEXT,
      icon        TEXT
    );

    CREATE TABLE IF NOT EXISTS talent_profiles (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id         INTEGER REFERENCES users(id) ON DELETE CASCADE,
      name            TEXT NOT NULL,
      category_id     INTEGER REFERENCES categories(id),
      location        TEXT,
      bio             TEXT,
      profile_photo   TEXT,
      portfolio       TEXT,
      services        TEXT,
      starting_rate   TEXT,
      availability    TEXT,
      instagram       TEXT,
      website         TEXT,
      contact_email   TEXT,
      phone           TEXT,
      approved        INTEGER NOT NULL DEFAULT 0,
      featured        INTEGER NOT NULL DEFAULT 0,
      created_at      TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS booking_inquiries (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT NOT NULL,
      email         TEXT NOT NULL,
      phone         TEXT,
      project_type  TEXT,
      date_needed   TEXT,
      budget        TEXT,
      location      TEXT,
      message       TEXT,
      talent_id     INTEGER REFERENCES talent_profiles(id) ON DELETE SET NULL,
      category_id   INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      status        TEXT NOT NULL DEFAULT 'new',
      created_at    TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

init();

module.exports = db;
