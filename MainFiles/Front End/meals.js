import { supabase } from "../Back End/supabaseClient.js";

const mealList = document.querySelector(".meal-list");
const days = document.querySelectorAll(".day");

let currentUser;
let meals = [];

// Create a meal box
function createMeal(meal) {
    const box = document.createElement("div");
    box.className = "mini-mealbox meal";

    const title = document.createElement("h3");
    title.textContent = meal.meal_name;

    const description = document.createElement("p");
    description.textContent = meal.description || "";

    box.append(title, description);

    return box;
}

// Load available meals
async function loadMeals() {
    const { data, error } = await supabase
        .from("Meals")
        .select("*");

    if (error) {
        console.error(error);
        return;
    }

    meals = data;
    mealList.replaceChildren();

    meals.forEach(meal => {
        const box = createMeal(meal);

        box.draggable = true;

        box.addEventListener("dragstart", event => {
            event.dataTransfer.setData(
                "text/plain", meal.Meal_id
            );
            event.dataTransfer.effectAllowed = "copy";
        });

        mealList.appendChild(box);
    });
}

// Display scheduled meal
function displayMeal(day, meal, planId) {
    const copy = createMeal(meal);

    copy.classList.add("scheduled-meal");

    const removeButton = document.createElement("button");

    removeButton.textContent = "×";
    removeButton.className = "remove-meal";

    removeButton.addEventListener("click", async () => {
        const { data, error } = await supabase
            .from("Meal_plans")
            .delete()
            .eq("id", planId)
            .eq("user_id", currentUser.id)
            .select("id");

        if (error || !data?.length) {
            console.error(error || "Meal not deleted");
            return;
        }

        copy.remove();
    });

    copy.appendChild(removeButton);
    day.appendChild(copy);
}

// Drag and drop
days.forEach(day => {
    day.addEventListener("dragover", event => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
    });

    day.addEventListener("drop", async event => {
        event.preventDefault();

        if (!currentUser) return;

        const mealId = event.dataTransfer.getData("text/plain");

        const meal = meals.find(m => m.Meal_id === mealId);

        if (!meal) return;

        const dayName = day.querySelector("h3").textContent;

        const { data, error } = await supabase
            .from("Meal_plans")
            .insert({
                user_id: currentUser.id,
                Meal_id: mealId,
                day: dayName
            })
            .select()
            .single();

        if (error) {
            console.error(error);
            return;
        }

        displayMeal(day, meal, data.id);
    });
});

// Restore saved meal calendar
async function loadMealPlans() {
    const { data, error } = await supabase
        .from("Meal_plans")
        .select("*")
        .eq("user_id", currentUser.id);

    if (error) {
        console.error(error);
        return;
    }

    data.forEach(plan => {
        const meal = meals.find(
            m => m.Meal_id === plan.Meal_id
        );

        const day = Array.from(days).find(
            d => d.querySelector("h3").textContent === plan.day
        );

        if (meal && day) {
            displayMeal(day, meal, plan.id);
        }
    });
}

// Initialize page
async function initialize() {
    const { data, error } = await supabase.auth.getUser();

    if (error || !data.user) {
        console.error("User not logged in", error);
        return;
    }

    currentUser = data.user;

    await loadMeals();
    await loadMealPlans();
}

const addMealBtn = document.getElementById("addMealBtn");
const addMealDialog = document.getElementById("addMealDialog");
const cancelMealBtn = document.getElementById("cancelMealBtn");

addMealBtn.addEventListener("click", () => {
    addMealDialog.showModal();
});

cancelMealBtn.addEventListener("click", () => {
    addMealDialog.close();
});
// Save a new meal to Supabase
const addMealForm = document.getElementById("addMealForm");

addMealForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!currentUser) {
        alert("You must be logged in to add a meal.");
        return;
    }

    const formData = new FormData(addMealForm);

    // Convert nutritional values to numbers
    function getNumber(name) {
        const value = formData.get(name);
        return value === "" || value === null
            ? null
            : Number(value);
    }

    const newMeal = {
        meal_name: formData.get("meal_name").trim(),
        description: formData.get("description"),
        servings: getNumber("servings"),
        calories: getNumber("calories"),
        protein: getNumber("protein"),
        carbs: getNumber("carbs"),
        fat: getNumber("fat"),
        fiber: getNumber("fiber"),
        sugar: getNumber("sugar"),
        sodium: getNumber("sodium"),
        saturated_fat: getNumber("saturated_fat"),
        cholesterol: getNumber("cholesterol"),
        created_at: new Date().toISOString()
    };

    const { error } = await supabase
        .from("Meals")
        .insert(newMeal);

    if (error) {
        console.error("Error adding meal:", error);
        alert("Unable to save meal: " + error.message);
        return;
    }

    addMealForm.reset();
    addMealDialog.close();

    await loadMeals();
});

initialize();