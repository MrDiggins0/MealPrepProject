
import { supabase } from "../Back End/supabaseClient.js";

const searchForm = document.getElementById("mealSearchForm");
const searchInput = document.getElementById("mealSearchInput");
const mealResults = document.getElementById("mealResults");
const searchMessage = document.getElementById("searchMessage");

let currentUser;

// Get the logged-in user
async function initialize() {
    const { data, error } = await supabase.auth.getUser();

    if (error || !data.user) {
        searchMessage.textContent = "Please log in to search for meals.";
        return;
    }

    currentUser = data.user;

    // Restore a search submitted from another page
    const params = new URLSearchParams(window.location.search);
    const query = params.get("q") || "";

    searchInput.value = query;

    await searchMeals(query);
}

// Search the Meals table
async function searchMeals(query) {
    mealResults.replaceChildren();
    searchMessage.textContent = "Searching...";

    let meals = [];

    if (!query.trim()) {
        const { data, error } = await supabase
            .from("Meals")
            .select("*")
            .order("meal_name");

        if (error) {
            console.error(error);
            searchMessage.textContent = "Unable to load meals.";
            return;
        }

        meals = data || [];
    } else {
        const searchTerm = `%${query.trim()}%`;

        const [nameResult, descriptionResult] = await Promise.all([
            supabase
                .from("Meals")
                .select("*")
                .ilike("meal_name", searchTerm),

            supabase
                .from("Meals")
                .select("*")
                .ilike("description", searchTerm)
        ]);

        if (nameResult.error || descriptionResult.error) {
            console.error(nameResult.error || descriptionResult.error);
            searchMessage.textContent = "Unable to search for meals.";
            return;
        }

        // Combine both results without duplicates
        const combined = [
            ...(nameResult.data || []),
            ...(descriptionResult.data || [])
        ];

        meals = [
            ...new Map(
                combined.map(meal => [meal.Meal_id, meal])
            ).values()
        ];
    }

    if (meals.length === 0) {
        searchMessage.textContent = "No meals found.";
        return;
    }

    searchMessage.textContent =
        `${meals.length} meal(s) found.`;

    meals.forEach(meal => {
        mealResults.appendChild(createMealCard(meal));
    });
}

// Create an individual search result
function createMealCard(meal) {
    const card = document.createElement("article");
    card.className = "meal-result";
    card.tabIndex = 0;

    if (meal.image_url) {
        const image = document.createElement("img");
        image.src = meal.image_url;
        image.alt = meal.meal_name;
        image.className = "meal-result-image";
        card.appendChild(image);
    }

    const details = document.createElement("div");
    details.className = "meal-result-details";

    const title = document.createElement("h3");
    title.textContent = meal.meal_name;

    const description = document.createElement("p");
    description.textContent = meal.description || "";

    const calories = document.createElement("p");
    calories.textContent =
        meal.calories != null
            ? `${meal.calories} calories per serving`
            : "";

    details.append(title, description, calories);

    const overlay = document.createElement("div");
    overlay.className = "meal-result-overlay";

    const addButton = document.createElement("button");
    addButton.type = "button";
    addButton.textContent = "Add to My Meals";

    addButton.addEventListener("click", async () => {
        await saveMeal(meal, addButton);
    });

    overlay.appendChild(addButton);
    card.append(details, overlay);

    return card;
}

// Save a meal to the current user's Saved_meals table
async function saveMeal(meal, button) {
    if (!currentUser) {
        alert("Please log in first.");
        return;
    }

    button.disabled = true;
    button.textContent = "Adding...";

    const { error } = await supabase
        .from("Saved_meals")
        .insert({
            user_id: currentUser.id,
            Meal_id: meal.Meal_id
        });

    if (error) {
        if (error.code === "23505") {
            button.textContent = "Already Added";
        } else {
            console.error("Error saving meal:", error);
            button.textContent = "Try Again";
            button.disabled = false;
        }

        return;
    }

    button.textContent = "Added!";
}

// Search button and Enter key
searchForm.addEventListener("submit", async event => {
    event.preventDefault();

    const query = searchInput.value.trim();

    // Update the URL so searches can be shared or refreshed
    const newUrl = query
        ? `findMeals.html?q=${encodeURIComponent(query)}`
        : "findMeals.html";

    window.history.replaceState({}, "", newUrl);

    await searchMeals(query);
});

initialize();
