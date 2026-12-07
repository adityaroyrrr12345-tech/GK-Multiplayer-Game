
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const databaseFolder = path.join(__dirname, "database");

if (!fs.existsSync(databaseFolder)) {
    fs.mkdirSync(databaseFolder, { recursive: true });
}

const db = new Database(
    path.join(databaseFolder, "quiz.db")
);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
    CREATE TABLE IF NOT EXISTS questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,

        category TEXT NOT NULL,

        difficulty TEXT NOT NULL
            CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),

        question TEXT NOT NULL UNIQUE,

        options TEXT NOT NULL,

        answer TEXT NOT NULL
            CHECK (answer IN ('A', 'B', 'C', 'D')),

        explanation TEXT DEFAULT '',

        source TEXT DEFAULT '',

        created_at TEXT DEFAULT CURRENT_TIMESTAMP,

        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_questions_category
    ON questions(category);

    CREATE INDEX IF NOT EXISTS idx_questions_difficulty
    ON questions(difficulty);
`);

module.exports = db;
