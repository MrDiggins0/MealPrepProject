import { supabase } from "../Back End/supabaseClient.js";

// Water tracker elements
const waterCard = document.getElementById("waterCard");
const waterRing = document.getElementById("waterRing");
const waterAmount = document.getElementById("waterAmount");
const waterGoal = document.getElementById("waterGoal");
const waterPercent = document.getElementById("waterPercent");
const waterStatus = document.getElementById("waterStatus");

const customWater = document.getElementById("customWater");
const addCustomWater = document.getElementById("addCustomWater");
const removeWater = document.getElementById("removeWater");
const waterSettings = document.getElementById("waterSettings");

let currentUser;
let goal = 2000;
let entries = [];
let busy = false;

const circumference = 2 * Math.PI * 65;

// Get today's local date range
function getToday() {
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    return {
        start: start.toISOString(),
        end: end.toISOString()
    };
}

// Update progress circle
function updateProgress() {
    const total = entries.reduce(
        (sum, entry) => sum + Number(entry.amount_ml), 0
    );

    const percentage = total / goal * 100;
    const progress = Math.min(percentage, 100);

    waterAmount.textContent = total.toLocaleString();
    waterGoal.textContent = goal.toLocaleString();
    waterPercent.textContent = Math.floor(percentage) + "%";

    waterRing.style.strokeDasharray = circumference;
    waterRing.style.strokeDashoffset =
        circumference * (1 - progress / 100);

    waterCard.classList.toggle("completed", total >= goal);

    if (total >= goal) {
        waterStatus.textContent = "🏆 Daily Goal Achieved!";
    } else {
        waterStatus.textContent =
            (goal - total).toLocaleString() + " mL remaining";
    }
}

// Load personal water goal
async function loadGoal() {
    const { data, error } = await supabase
        .from("Nutrition_goals")
        .select("water_goal_ml")
        .eq("user_id", currentUser.id)
        .maybeSingle();

    if (error) throw error;

    if (data && Number(data.water_goal_ml) > 0) {
        goal = Number(data.water_goal_ml);
    }
}

// Load today's personal water logs
async function loadWater() {
    const { start, end } = getToday();

    const { data, error } = await supabase
        .from("Water_logs")
        .select("*")
        .eq("user_id", currentUser.id)
        .gte("drank_at", start)
        .lt("drank_at", end)
        .order("drank_at", { ascending: false })
        .order("id", { ascending: false });

    if (error) throw error;

    entries = data;
    updateProgress();
}

// Prevent overlapping database actions
async function runAction(action) {
    if (!currentUser || busy) return;

    busy = true;

    try {
        await action();
    } catch (error) {
        console.error(error);
        alert("Water tracker error: " + error.message);
    } finally {
        busy = false;
    }
}

// Add water to Supabase
async function addWater(amount) {
    if (!Number.isInteger(amount) || amount <= 0) {
        alert("Enter a valid whole number.");
        return;
    }

    await runAction(async () => {
        const { error } = await supabase
            .from("Water_logs")
            .insert({
                user_id: currentUser.id,
                amount_ml: amount,
                drank_at: new Date().toISOString()
            });

        if (error) throw error;

        customWater.value = "";
        await loadWater();
    });
}

// Quick-add buttons
document.querySelectorAll(".water-buttons button")
    .forEach(button => {
        button.addEventListener("click", () => {
            addWater(Number(button.dataset.amount));
        });
    });

// Custom water amount
addCustomWater.addEventListener("click", () => {
    addWater(Number(customWater.value));
});

// Undo most recent entry
removeWater.addEventListener("click", () => {
    runAction(async () => {
        await loadWater();

        if (entries.length === 0) return;

        const latestEntry = entries[0];

        const { error } = await supabase
            .from("Water_logs")
            .delete()
            .eq("id", latestEntry.id)
            .eq("user_id", currentUser.id);

        if (error) throw error;

        await loadWater();
    });
});

// Change personal daily goal
waterSettings.addEventListener("click", () => {
    runAction(async () => {
        const input = prompt(
            "Enter your daily water goal in mL:",
            goal
        );

        if (input === null) return;

        const newGoal = Number(input);

        if (!Number.isInteger(newGoal) || newGoal <= 0) {
            alert("Enter a valid water goal.");
            return;
        }

        const { error } = await supabase
            .from("Nutrition_goals")
            .upsert({
                user_id: currentUser.id,
                water_goal_ml: newGoal,
                updated_at: new Date().toISOString()
            }, {
                onConflict: "user_id"
            });

        if (error) throw error;

        goal = newGoal;
        await loadWater();
    });
});

// Initialize water tracker
async function initializeWater() {
    try {
        const { data, error } = await supabase.auth.getUser();

        if (error) throw error;
        if (!data.user) return;

        currentUser = data.user;

        await loadGoal();
        await loadWater();

        // Refresh daily progress automatically
        setInterval(() => {
            if (!busy) {
                loadWater().catch(console.error);
            }
        }, 60000);

    } catch (error) {
        console.error(error);
        waterStatus.textContent = "Unable to load water tracker.";
    }
}

initializeWater();