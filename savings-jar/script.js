let goals = JSON.parse(localStorage.getItem("goals")) || [];
let history = JSON.parse(localStorage.getItem("history")) || [];

function saveData() {
    localStorage.setItem("goals", JSON.stringify(goals));
    localStorage.setItem("history", JSON.stringify(history));
}

function setGoal() {
    let name = document.getElementById("goalName").value;
    let amount = Number(document.getElementById("goal").value);
    let date = document.getElementById("goalDate").value;

    if (name === "" || amount <= 0 || date === "") {
        alert("Please enter all goal details!");
        return;
    }

    goals.push({
        id: Date.now(),
        name: name,
        target: amount,
        saved: 0,
        date: date
    });

    saveData();
    displayGoals();

    document.getElementById("goalName").value = "";
    document.getElementById("goal").value = "";
    document.getElementById("goalDate").value = "";
}

function addMoney() {
    let id = Number(document.getElementById("goalSelect").value);
    let amount = Number(document.getElementById("amount").value);

    let goal = goals.find(g => g.id === id);

    if (!goal || amount <= 0) {
        alert("Please select a goal and enter a valid amount!");
        return;
    }

    goal.saved += amount;

    history.unshift({
        name: goal.name,
        amount: amount,
        date: new Date().toLocaleDateString()
    });

    saveData();
    displayGoals();

    document.getElementById("amount").value = "";
}

function editGoal(id) {
    let goal = goals.find(g => g.id === id);

    let newName = prompt("Enter new goal name:", goal.name);
    if (newName === null || newName.trim() === "") return;

    let newTarget = Number(prompt("Enter new target amount:", goal.target));
    if (newTarget <= 0 || isNaN(newTarget)) return;

    goal.name = newName.trim();
    goal.target = newTarget;

    saveData();
    displayGoals();
}

function deleteGoal(id) {
    if (confirm("Are you sure you want to delete this goal?")) {
        goals = goals.filter(g => g.id !== id);
        saveData();
        displayGoals();
    }
}

function displayGoals() {
    let list = document.getElementById("goalsList");
    let select = document.getElementById("goalSelect");

    list.innerHTML = "";
    select.innerHTML = '<option value="">Select a goal</option>';

    let total = 0;
    let completed = 0;

    goals.forEach(goal => {
        total += goal.saved;

        let progress = Math.min(
            (goal.saved / goal.target) * 100, 100
        );

        if (goal.saved >= goal.target) completed++;

        list.innerHTML += `
            <div class="goal-card">
                <h3>${goal.name}</h3>
                <p>Target: ₹${goal.target}</p>
                <p>Saved: ₹${goal.saved}</p>
                <p>Remaining: ₹${Math.max(goal.target - goal.saved, 0)}</p>
                <p>Target Date: ${goal.date}</p>

                <div class="progress">
                    <div class="progress-bar" style="width:${progress}%"></div>
                </div>

                <p>${progress.toFixed(1)}% completed</p>

                <button onclick="editGoal(${goal.id})">Edit</button>
                <button onclick="deleteGoal(${goal.id})">Delete</button>
            </div>
        `;

        select.innerHTML += `
            <option value="${goal.id}">${goal.name}</option>
        `;
    });

    document.getElementById("total").innerText = "₹" + total;
    document.getElementById("goalCount").innerText = goals.length;
    document.getElementById("completedGoals").innerText = completed;

    displayHistory();
}

function displayHistory() {
    let historyList = document.getElementById("history");

    historyList.innerHTML = "";

    history.forEach(item => {
        historyList.innerHTML += `
            <div class="history-item">
                <p>${item.name} - ₹${item.amount}</p>
                <small>${item.date}</small>
            </div>
        `;
    });
}

displayGoals();