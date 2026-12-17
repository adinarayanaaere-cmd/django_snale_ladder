const board = document.getElementById("board");
const rollButton = document.getElementById("rollButton");
const dice = document.getElementById("dice");
const statusText = document.getElementById("status");
const turnName = document.getElementById("turnName");
const turnToken = document.getElementById("turnToken");
const winnerOverlay = document.getElementById("winnerOverlay");
const winnerName = document.getElementById("winnerName");
const playAgainButton = document.getElementById("playAgainButton");

const ladders = { 4: 25, 13: 46, 33: 49, 42: 63, 50: 69, 62: 81, 74: 92 };
const snakes = { 27: 8, 40: 3, 54: 31, 66: 45, 76: 58, 89: 68, 99: 77 };
const players = [
    { name: "Player 1", position: 1 },
    { name: "Player 2", position: 1 }
];
let currentPlayer = 0;
let gameOver = false;

function createBoard() {
    board.replaceChildren();
    for (let row = 9; row >= 0; row -= 1) {
        const leftToRight = row % 2 === 0;
        for (let column = 0; column < 10; column += 1) {
            const actualColumn = leftToRight ? column : 9 - column;
            const squareNumber = row * 10 + actualColumn + 1;
            const square = document.createElement("div");
            square.className = "square";
            square.dataset.square = squareNumber;

            const number = document.createElement("span");
            number.className = "square-number";
            number.textContent = squareNumber;
            square.appendChild(number);

            board.appendChild(square);
        }
    }
    drawRoutes();
    renderPieces();
}

function squareCenter(squareNumber) {
    const row = Math.floor((squareNumber - 1) / 10);
    const positionInRow = (squareNumber - 1) % 10;
    const column = row % 2 === 0 ? positionInRow : 9 - positionInRow;
    return {
        x: (column + 0.5) * 100,
        y: (9 - row + 0.5) * 100
    };
}

function svgElement(name, attributes) {
    const element = document.createElementNS("http://www.w3.org/2000/svg", name);
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
    return element;
}

function drawRoutes() {
    const svg = svgElement("svg", {
        class: "route-overlay",
        viewBox: "0 0 1000 1000",
        "aria-hidden": "true"
    });

    Object.entries(ladders).forEach(([startValue, destinationValue]) => {
        const start = squareCenter(Number(startValue));
        const destination = squareCenter(destinationValue);
        const dx = destination.x - start.x;
        const dy = destination.y - start.y;
        const length = Math.hypot(dx, dy);
        const centerX = (start.x + destination.x) / 2;
        const centerY = (start.y + destination.y) / 2;
        const imageHeight = length + 35;
        const imageWidth = imageHeight * 0.32;
        const rotation = (Math.atan2(dy, dx) * 180 / Math.PI) + 90;

        svg.appendChild(svgElement("image", {
            class: "ladder-art",
            href: board.dataset.ladderSrc,
            x: centerX - imageWidth / 2,
            y: centerY - imageHeight / 2,
            width: imageWidth,
            height: imageHeight,
            preserveAspectRatio: "xMidYMid meet",
            transform: `rotate(${rotation} ${centerX} ${centerY})`
        }));

        const label = svgElement("text", {
            class: "ladder-destination",
            x: destination.x,
            y: destination.y - 23
        });
        label.textContent = `↑${destinationValue}`;
        svg.appendChild(label);
    });

    Object.entries(snakes).forEach(([startValue, destinationValue], index) => {
        const start = squareCenter(Number(startValue));
        const destination = squareCenter(destinationValue);
        const dx = destination.x - start.x;
        const dy = destination.y - start.y;
        const direction = index % 2 === 0 ? 1 : -1;
        const bend = Math.max(28, Math.min(75, Math.abs(dx) * 0.35 + Math.abs(dy) * 0.12));
        const path = `M ${start.x} ${start.y} C ${start.x + direction * bend} ${start.y + dy * 0.28}, ${destination.x - direction * bend} ${destination.y - dy * 0.28}, ${destination.x} ${destination.y}`;

        svg.appendChild(svgElement("path", { class: "snake-outline", d: path }));
        svg.appendChild(svgElement("path", { class: "snake-body", d: path }));
        svg.appendChild(svgElement("path", {
            class: "snake-highlight",
            d: `M ${start.x + 7} ${start.y + 9} C ${start.x + direction * bend + 8} ${start.y + dy * 0.28 + 9}, ${destination.x - direction * bend + 8} ${destination.y - dy * 0.28 + 9}, ${destination.x + 7} ${destination.y + 9}`
        }));
        const snakeSize = 80;
        svg.appendChild(svgElement("image", {
            class: "snake-art",
            href: board.dataset.snakeSrc,
            x: start.x - snakeSize / 2,
            y: start.y - snakeSize / 2,
            width: snakeSize,
            height: snakeSize,
            preserveAspectRatio: "xMidYMid slice"
        }));

        const dropLabel = svgElement("text", {
            class: "snake-drop",
            x: destination.x,
            y: destination.y - 19
        });
        dropLabel.textContent = `↓${destinationValue}`;
        svg.appendChild(dropLabel);
    });

    board.appendChild(svg);
}

function getSquareElement(squareNumber) {
    return board.querySelector(`[data-square="${squareNumber}"]`);
}

function renderPieces() {
    board.querySelectorAll(".piece").forEach((piece) => piece.remove());
    players.forEach((player, index) => {
        const square = getSquareElement(player.position);
        if (!square) return;
        const piece = document.createElement("span");
        piece.className = `piece piece-player-${index + 1}`;
        piece.setAttribute("aria-label", `${player.name} on square ${player.position}`);
        const image = document.createElement("img");
        image.src = board.dataset.playerSrc;
        image.alt = "";
        piece.appendChild(image);
        square.appendChild(piece);
    });

    document.getElementById("player1Square").textContent = players[0].position;
    document.getElementById("player2Square").textContent = players[1].position;
}

function updateTurn() {
    const player = players[currentPlayer];
    turnName.textContent = player.name;
    turnToken.className = `turn-avatar player-${currentPlayer + 1}`;
    document.getElementById("player1Panel").classList.toggle("is-active", currentPlayer === 0);
    document.getElementById("player2Panel").classList.toggle("is-active", currentPlayer === 1);
}

function sleep(milliseconds) {
    return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

async function movePlayer(steps) {
    const player = players[currentPlayer];
    for (let step = 0; step < steps; step += 1) {
        if (player.position >= 100) break;
        player.position += 1;
        renderPieces();
        await sleep(500);
    }

    if (player.position === 100) {
        gameOver = true;
        rollButton.disabled = true;
        winnerName.textContent = `${player.name} wins!`;
        statusText.textContent = `${player.name} reached square 100!`;
        winnerOverlay.hidden = false;
        return;
    }

    if (ladders[player.position]) {
        const destination = ladders[player.position];
        statusText.textContent = `${player.name} found a ladder: ${player.position} → ${destination}!`;
        await sleep(750);
        player.position = destination;
        renderPieces();
    } else if (snakes[player.position]) {
        const destination = snakes[player.position];
        statusText.textContent = `${player.name} met a snake: ${player.position} → ${destination}!`;
        await sleep(750);
        player.position = destination;
        renderPieces();
    }

    currentPlayer = currentPlayer === 0 ? 1 : 0;
    updateTurn();
    if (!gameOver) {
        statusText.textContent = `${players[currentPlayer].name}, roll the dice!`;
        rollButton.disabled = false;
    }
}

rollButton.addEventListener("click", async () => {
    if (gameOver) return;
    rollButton.disabled = true;
    dice.classList.remove("is-rolling");
    void dice.offsetWidth;
    dice.classList.add("is-rolling");

    const roll = Math.floor(Math.random() * 6) + 1;
    dice.textContent = roll;
    dice.setAttribute("aria-label", `Dice showing ${roll}`);
    const player = players[currentPlayer];

    if (player.position + roll > 100) {
        statusText.textContent = `${player.name} needs an exact roll. Try again!`;
        await sleep(500);
        currentPlayer = currentPlayer === 0 ? 1 : 0;
        updateTurn();
        statusText.textContent = `${players[currentPlayer].name}, roll the dice!`;
        rollButton.disabled = false;
        return;
    }

    statusText.textContent = `${player.name} rolled ${roll}!`;
    await sleep(420);
    await movePlayer(roll);
});

playAgainButton.addEventListener("click", () => {
    players[0].position = 1;
    players[1].position = 1;
    currentPlayer = 0;
    gameOver = false;
    dice.textContent = "1";
    winnerOverlay.hidden = true;
    rollButton.disabled = false;
    statusText.textContent = "Player 1, roll the dice!";
    createBoard();
    updateTurn();
});

createBoard();
updateTurn();
