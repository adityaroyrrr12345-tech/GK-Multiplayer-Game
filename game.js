
const socket = io();

// HTML ELEMENTS
const username = document.getElementById("username");
const roomInput = document.getElementById("room");

const joinScreen = document.getElementById("joinScreen");
const lobbyScreen = document.getElementById("lobbyScreen");
const gameScreen = document.getElementById("gameScreen");
const resultScreen = document.getElementById("resultScreen");

const statusText = document.getElementById("status");

const roomCodeDisplay = document.getElementById("roomCode");
const playerList = document.getElementById("playerList");
const lobbyStatus = document.getElementById("lobbyStatus");

const questionNumber = document.getElementById("questionNumber");
const questionText = document.getElementById("questionText");
const optionsBox = document.getElementById("options");

const gameStatus = document.getElementById("gameStatus");
const timerDisplay = document.getElementById("timer");
const progressBar = document.getElementById("progressBar");
const scoresBox = document.getElementById("scores");

let currentRoom = "";
let countdown = null;
let answerLocked = false;

// SOCKET CONNECTION
socket.on("connect", () => {
    statusText.textContent = "Connected to game server!";
});

socket.on("disconnect", () => {
    statusText.textContent = "Disconnected from server. Reconnecting...";
});

socket.on("connect_error", () => {
    statusText.textContent = "Cannot connect to server!";
});

// CREATE ROOM
document.getElementById("createBtn").addEventListener("click", () => {

    const playerName = username.value.trim();

    if (!playerName) {
        statusText.textContent = "Please enter your name!";
        return;
    }

    socket.emit("createRoom", {
        playerName
    });
});

// JOIN ROOM
document.getElementById("joinBtn").addEventListener("click", () => {

    const playerName = username.value.trim();
    const roomCode = roomInput.value.trim().toUpperCase();

    if (!playerName || !roomCode) {
        statusText.textContent = "Enter your name and room code!";
        return;
    }

    socket.emit("joinRoom", {
        playerName,
        roomCode
    });
});

// ROOM JOINED
socket.on("roomJoined", (data) => {

    currentRoom = data.roomCode;

    roomCodeDisplay.textContent = currentRoom;

    joinScreen.hidden = true;
    gameScreen.hidden = true;
    resultScreen.hidden = true;
    lobbyScreen.hidden = false;

    statusText.textContent = "Successfully joined room!";

    console.log("Joined room:", currentRoom);
});

// ROOM UPDATE
socket.on("roomUpdate", (data) => {

    playerList.innerHTML = "";

    data.players.forEach((player) => {

        const li = document.createElement("li");

        // Player data is an object, not a string
        li.textContent = player.name;

        playerList.appendChild(li);
    });

    if (data.players.length === 2) {

        lobbyStatus.textContent =
            "Both players connected! Starting match...";

    } else {

        lobbyStatus.textContent =
            "Waiting for another player...";

    }
});

// COPY ROOM CODE
document.getElementById("copyBtn").addEventListener("click", async () => {

    try {

        await navigator.clipboard.writeText(currentRoom);

        document.getElementById("copyBtn").textContent = "COPIED!";

    } catch (error) {

        statusText.textContent =
            "Copy failed. Please copy the code manually.";

    }
});

// RECEIVE NEW QUESTION
socket.on("newQuestion", (data) => {

    clearInterval(countdown);

    answerLocked = false;

    joinScreen.hidden = true;
    lobbyScreen.hidden = true;
    resultScreen.hidden = true;
    gameScreen.hidden = false;

    questionNumber.textContent =
        `QUESTION ${data.number} / ${data.total}`;

    questionText.textContent = data.question;

    gameStatus.textContent = "Choose your answer!";
    gameStatus.style.color = "#65d6ff";

    showScores(data.scores);

    optionsBox.innerHTML = "";

    const letters = ["A", "B", "C", "D"];

    data.options.forEach((option, index) => {

        const button = document.createElement("button");

        button.textContent = `${letters[index]}. ${option}`;

        button.addEventListener("click", () => {

            if (answerLocked) return;

            answerLocked = true;

            document.querySelectorAll("#options button")
                .forEach(btn => btn.disabled = true);

            button.classList.add("selected");

            gameStatus.textContent =
                "Answer submitted! Waiting for result...";

            socket.emit("submitAnswer", {
                answer: letters[index]
            });

        });

        optionsBox.appendChild(button);

    });

    startCountdown(data.duration);
});

// COUNTDOWN
function startCountdown(seconds) {

    clearInterval(countdown);

    let time = seconds;

    timerDisplay.textContent = time;
    progressBar.style.width = "100%";

    countdown = setInterval(() => {

        time--;

        timerDisplay.textContent = Math.max(0, time);

        progressBar.style.width =
            (Math.max(0, time) / seconds * 100) + "%";

        if (time <= 0) {

            clearInterval(countdown);

            answerLocked = true;

            document.querySelectorAll("#options button")
                .forEach(btn => btn.disabled = true);

        }

    }, 1000);
}

// WRONG ANSWER
socket.on("answerFeedback", (data) => {

    gameStatus.textContent = data.message;
    gameStatus.style.color = "#ff7777";

    answerLocked = false;

    document.querySelectorAll("#options button")
        .forEach(button => {
            button.disabled = false;
        });

});

// ROUND RESULT
socket.on("roundResult", (data) => {

    clearInterval(countdown);

    answerLocked = true;

    gameStatus.textContent = data.message;
    gameStatus.style.color = "#65d6ff";

    showScores(data.scores);

    document.querySelectorAll("#options button")
        .forEach(button => {
            button.disabled = true;
        });

});

// DISPLAY SCORES
function showScores(scores) {

    scoresBox.innerHTML = "";

    scores.forEach(player => {

        const div = document.createElement("div");
        div.className = "score-item";

        const name = document.createElement("span");
        name.textContent = player.name;

        const score = document.createElement("strong");
        score.textContent = player.score + " points";

        div.appendChild(name);
        div.appendChild(score);

        scoresBox.appendChild(div);

    });

}

// GAME OVER
socket.on("gameOver", (data) => {

    clearInterval(countdown);

    answerLocked = true;

    gameScreen.hidden = true;
    lobbyScreen.hidden = true;
    joinScreen.hidden = true;
    resultScreen.hidden = false;

    document.getElementById("winnerText").textContent =
        data.winner;

    const finalScores = document.getElementById("finalScores");

    finalScores.innerHTML = "";

    data.scores.forEach(player => {

        const p = document.createElement("p");

        p.textContent =
            `${player.name} — ${player.score} points`;

        finalScores.appendChild(p);

    });

    statusText.textContent = "Match completed!";

});

// PLAYER DISCONNECTED
socket.on("opponentLeft", (data) => {

    clearInterval(countdown);

    answerLocked = true;

    if (!gameScreen.hidden) {

        gameStatus.textContent = data.message;

        document.querySelectorAll("#options button")
            .forEach(btn => btn.disabled = true);

    } else {

        lobbyStatus.textContent = data.message;

    }

    statusText.textContent = "Opponent disconnected.";

});

// ROOM ERRORS
socket.on("roomError", (message) => {

    statusText.textContent = message;

});

// PLAY AGAIN
document.getElementById("playAgainBtn").addEventListener("click", () => {

    location.reload();

});
