let total = 0;
let goalAmount = 0;

function setGoal() {
    goalAmount = Number(document.getElementById("goal").value);

    if (goalAmount <= 0) {
        alert("Please enter a valid goal!");
        return;
    }

    document.getElementById("status").innerText =
        "Your savings goal is ₹" + goalAmount;
}

function addMoney() {
    let amount = Number(document.getElementById("amount").value);

    if (amount <= 0) {
        alert("Please enter a valid amount!");
        return;
    }

    total += amount;

    document.getElementById("total").innerText = "₹" + total;

    let progress = goalAmount > 0 ? (total / goalAmount) * 100 : 0;

    document.getElementById("bar").style.width =
        Math.min(progress, 100) + "%";

    if (goalAmount > 0 && total >= goalAmount) {
        document.getElementById("status").innerText =
            "Congratulations! Goal achieved!";
    } else {
        document.getElementById("status").innerText =
            "Keep saving! You're doing great.";
    }

    document.getElementById("amount").value = "";
}