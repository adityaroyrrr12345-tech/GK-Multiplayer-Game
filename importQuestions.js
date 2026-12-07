
const fs = require("fs");
const path = require("path");
const db = require("../db");

const filePath = path.join(
    __dirname,
    "../data/questions.json"
);

if (!fs.existsSync(filePath)) {
    console.error("questions.json not found!");
    process.exit(1);
}

let questions;

try {
    questions = JSON.parse(
        fs.readFileSync(filePath, "utf8")
    );
} catch (error) {
    console.error("Invalid JSON:", error.message);
    process.exit(1);
}

const categories = [
    "General Knowledge",
    "Science",
    "History",
    "Geography",
    "Technology",
    "Sports",
    "Indian GK",
    "Current Affairs",
    "Computer Science",
    "Cybersecurity",
    "Mathematics"
];

const difficulties = ["Easy", "Medium", "Hard"];
const answers = ["A", "B", "C", "D"];

const insert = db.prepare(`
    INSERT OR IGNORE INTO questions
    (category, difficulty, question, options, answer,
     explanation, source)
    VALUES (?, ?, ?, ?, ?, ?, ?)
`);

let added = 0;
let skipped = 0;

const importTransaction = db.transaction((items) => {

    for (const q of items) {

        const valid =
            q &&
            categories.includes(q.category) &&
            difficulties.includes(q.difficulty) &&
            typeof q.question === "string" &&
            q.question.trim().length > 0 &&
            Array.isArray(q.options) &&
            q.options.length === 4 &&
            q.options.every(
                option => typeof option === "string" &&
                option.trim().length > 0
            ) &&
            answers.includes(q.answer);

        if (!valid) {
            skipped++;
            console.log("Skipped invalid question:", q?.question);
            continue;
        }

        const result = insert.run(
            q.category,
            q.difficulty,
            q.question.trim(),
            JSON.stringify(q.options),
            q.answer,
            q.explanation || "",
            q.source || ""
        );

        if (result.changes > 0) {
            added++;
        } else {
            skipped++;
        }
    }
});

importTransaction(questions);

const total = db.prepare(
    "SELECT COUNT(*) AS count FROM questions"
).get().count;

console.log("--------------------------------");
console.log("QUESTION IMPORT COMPLETED");
console.log("--------------------------------");
console.log("New questions:", added);
console.log("Skipped:", skipped);
console.log("Total database questions:", total);
console.log("--------------------------------");

db.close();
