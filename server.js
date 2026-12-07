
const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, "public")));

const PORT = 3000;
const rooms = new Map();

const questions = [
    {
        question: "Which planet is known as the Red Planet?",
        options: ["Venus", "Mars", "Jupiter", "Saturn"],
        answer: "B"
    },
    {
        question: "What is the capital of Japan?",
        options: ["Beijing", "Seoul", "Tokyo", "Bangkok"],
        answer: "C"
    },
    {
        question: "Who invented the telephone?",
        options: ["Thomas Edison", "Alexander Graham Bell", "Newton", "Einstein"],
        answer: "B"
    },
    {
        question: "Which is the largest ocean?",
        options: ["Atlantic", "Indian", "Arctic", "Pacific"],
        answer: "D"
    },
    {
        question: "How many continents are there?",
        options: ["Five", "Six", "Seven", "Eight"],
        answer: "C"
    },
    {
        question: "Which gas do plants absorb?",
        options: ["Oxygen", "Carbon dioxide", "Nitrogen", "Hydrogen"],
        answer: "B"
    },
    {
        question: "What is the currency of the UK?",
        options: ["Euro", "Dollar", "Pound sterling", "Yen"],
        answer: "C"
    },
    {
        question: "Which is the fastest land animal?",
        options: ["Lion", "Horse", "Cheetah", "Tiger"],
        answer: "C"
    },
    {
        question: "Who wrote Romeo and Juliet?",
        options: ["Charles Dickens", "William Shakespeare", "Jane Austen", "Mark Twain"],
        answer: "B"
    },
    {
        question: "Which is the largest mammal?",
        options: ["Elephant", "Giraffe", "Blue whale", "Shark"],
        answer: "C"
    }
];

function getScores(room) {
    return room.players.map(player => ({
        id: player.id,
        name: player.name,
        score: room.scores[player.id] || 0
    }));
}

function updateRoom(roomCode) {
    const room = rooms.get(roomCode);
    if (!room) return;

    io.to(roomCode).emit("roomUpdate", {
        players: getScores(room)
    });
}

function startQuestion(roomCode) {
    const room = rooms.get(roomCode);

    if (!room || room.players.length !== 2 || room.finished) {
        return;
    }

    if (room.questionIndex >= questions.length) {
        finishGame(roomCode);
        return;
    }

    clearTimeout(room.roundTimer);

    const q = questions[room.questionIndex];

    room.roundActive = true;

    console.log("Question started:", room.questionIndex + 1);
    console.log("Room:", roomCode);
    console.log("Question:", q.question);

    io.to(roomCode).emit("newQuestion", {
        number: room.questionIndex + 1,
        total: questions.length,
        question: q.question,
        options: q.options,
        duration: 15,
        scores: getScores(room)
    });

    room.roundTimer = setTimeout(() => {
        if (!room.roundActive) return;

        room.roundActive = false;

        io.to(roomCode).emit("roundResult", {
            message: "Time is up! Nobody scored this round.",
            scores: getScores(room)
        });

        room.nextTimer = setTimeout(() => {
            room.questionIndex++;
            startQuestion(roomCode);
        }, 3000);

    }, 15000);
}

function finishGame(roomCode) {
    const room = rooms.get(roomCode);
    if (!room || room.finished) return;

    room.finished = true;
    room.roundActive = false;

    clearTimeout(room.roundTimer);
    clearTimeout(room.nextTimer);

    const scores = getScores(room);

    let winner = "It's a Draw!";

    if (scores[0].score > scores[1].score) {
        winner = scores[0].name + " wins!";
    } else if (scores[1].score > scores[0].score) {
        winner = scores[1].name + " wins!";
    }

    io.to(roomCode).emit("gameOver", {
        winner,
        scores
    });

    console.log("Game finished:", winner);
}

// SOCKET CONNECTION
io.on("connection", socket => {

    console.log("Player connected:", socket.id);

    // CREATE ROOM
    socket.on("createRoom", ({ playerName } = {}) => {

        playerName = String(playerName || "").trim().slice(0, 20);

        if (!playerName) {
            socket.emit("roomError", "Please enter your name!");
            return;
        }

        if (socket.data.roomCode) {
            socket.emit("roomError", "You are already in a room!");
            return;
        }

        let roomCode;

        do {
            roomCode = Math.random()
                .toString(36)
                .substring(2, 8)
                .toUpperCase();
        } while (rooms.has(roomCode));

        const room = {
            players: [
                { id: socket.id, name: playerName }
            ],
            scores: {
                [socket.id]: 0
            },
            questionIndex: 0,
            roundActive: false,
            started: false,
            finished: false,
            startTimer: null,
            roundTimer: null,
            nextTimer: null
        };

        rooms.set(roomCode, room);

        socket.join(roomCode);
        socket.data.roomCode = roomCode;

        socket.emit("roomJoined", {
            roomCode,
            isHost: true
        });

        updateRoom(roomCode);

        console.log("Room created:", roomCode);
    });

    // JOIN ROOM
    socket.on("joinRoom", ({ playerName, roomCode } = {}) => {

        playerName = String(playerName || "").trim().slice(0, 20);
        roomCode = String(roomCode || "").trim().toUpperCase();

        if (!playerName || !roomCode) {
            socket.emit("roomError", "Enter your name and room code!");
            return;
        }

        if (socket.data.roomCode) {
            socket.emit("roomError", "You are already in a room!");
            return;
        }

        const room = rooms.get(roomCode);

        if (!room) {
            socket.emit("roomError", "Room not found!");
            return;
        }

        if (room.players.length >= 2 || room.started) {
            socket.emit("roomError", "Room is full or match has started!");
            return;
        }

        room.players.push({
            id: socket.id,
            name: playerName
        });

        room.scores[socket.id] = 0;

        socket.join(roomCode);
        socket.data.roomCode = roomCode;

        socket.emit("roomJoined", {
            roomCode,
            isHost: false
        });

        updateRoom(roomCode);

        console.log(playerName + " joined room:", roomCode);

        // START MATCH ONLY ONCE
        if (room.players.length === 2 && !room.started) {

            room.started = true;

            console.log("Both players connected!");

            room.startTimer = setTimeout(() => {
                const currentRoom = rooms.get(roomCode);

                if (!currentRoom || currentRoom.players.length !== 2) {
                    return;
                }

                startQuestion(roomCode);

            }, 2000);
        }
    });

    // SUBMIT ANSWER
    socket.on("submitAnswer", ({ answer } = {}) => {

        const roomCode = socket.data.roomCode;
        const room = rooms.get(roomCode);

        if (!room || !room.roundActive || room.finished) {
            return;
        }

        const playerExists = room.players.some(
            player => player.id === socket.id
        );

        if (!playerExists) return;

        const selectedAnswer = String(answer || "").toUpperCase();

        if (!["A", "B", "C", "D"].includes(selectedAnswer)) {
            return;
        }

        const q = questions[room.questionIndex];

        // WRONG ANSWER
        if (selectedAnswer !== q.answer) {

            socket.emit("answerFeedback", {
                message: "Wrong answer! Try again."
            });

            return;
        }

        // FIRST CORRECT ANSWER WINS
        room.roundActive = false;

        clearTimeout(room.roundTimer);

        room.scores[socket.id] += 10;

        const winner = room.players.find(
            player => player.id === socket.id
        );

        io.to(roomCode).emit("roundResult", {
            message: winner.name + " answered correctly first! +10 points",
            scores: getScores(room)
        });

        console.log(winner.name + " scored 10 points!");

        room.nextTimer = setTimeout(() => {
            room.questionIndex++;
            startQuestion(roomCode);
        }, 3000);
    });

    // PLAYER DISCONNECT
    socket.on("disconnect", () => {

        const roomCode = socket.data.roomCode;
        if (!roomCode) return;

        const room = rooms.get(roomCode);
        if (!room) return;

        clearTimeout(room.startTimer);
        clearTimeout(room.roundTimer);
        clearTimeout(room.nextTimer);

        room.roundActive = false;

        io.to(roomCode).emit("opponentLeft", {
            message: "A player disconnected. The match has ended."
        });

        rooms.delete(roomCode);

        console.log("Player disconnected:", socket.id);
    });

});

server.listen(PORT, () => {
    console.log("--------------------------------");
    console.log("GK QUIZ BATTLE SERVER RUNNING");
    console.log("http://localhost:" + PORT);
    console.log("--------------------------------");
});
