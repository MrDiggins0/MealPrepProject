
import { supabase } from "../Back End/supabaseClient.js";

const searchInput = document.getElementById("ingredientSearch");
const searchButton = document.getElementById("searchIngredients");
const ingredientResults = document.querySelector(".ingredient-results");
const selectedContainer = document.querySelector(".selected-ingredients");
const createMealForm = document.getElementById("createMealForm");

let currentUser = null;
let selectedIngredients = [];

// Load ingredients from Supabase
async function searchIngredients() {
    const searchTerm = searchInput.value.trim();

    ingredientResults.replaceChildren();


    const { data, error } = await supabase
    .from("Food_items")
    .select("Food_id, name")
    .ilike("name", `%${searchTerm}%`)
    .order("name")
    .limit(100);

    console.log("Ingredient data:", data);
    console.log("Ingredient error:", error);

    if (error) {
        console.error("Error loading ingredients:", error);
        ingredientResults.textContent = "Unable to load ingredients.";
        return;
    }

    if (!data || data.length === 0) {
        ingredientResults.textContent = "No ingredients found.";
        return;
    }

    data.forEach(ingredient => {
        const result = document.createElement("div");
        result.className = "ingredient-result";

        const name = document.createElement("h3");
        name.textContent = ingredient.name;

        const addButton = document.createElement("button");
        addButton.textContent = "Add";

        addButton.addEventListener("click", () => {
            addIngredient(ingredient);
        });

        result.append(name, addButton);
        ingredientResults.appendChild(result);
    });
}

// Add ingredient to selected list
function addIngredient(ingredient) {
    const alreadyAdded = selectedIngredients.some(
        item => item.Food_id === ingredient.Food_id
    );

    if (alreadyAdded) return;

    selectedIngredients.push(ingredient);
    displaySelectedIngredients();
}

// Remove ingredient from selected list
function removeIngredient(foodId) {
    selectedIngredients = selectedIngredients.filter(
        item => item.Food_id !== foodId
    );

    displaySelectedIngredients();
}

// Display selected ingredients
function displaySelectedIngredients() {
    selectedContainer.replaceChildren();

    selectedIngredients.forEach(ingredient => {
        const item = document.createElement("div");
        item.className = "selected-ingredient";

        const name = document.createElement("p");
        name.textContent = ingredient.name;

        const removeButton = document.createElement("button");
        removeButton.textContent = "Remove";

        removeButton.addEventListener("click", () => {
            removeIngredient(ingredient.Food_id);
        });

        item.append(name, removeButton);
        selectedContainer.appendChild(item);
    });
}

// Convert optional numeric fields to numbers or null
function getNumber(formData, name) {
    const value = formData.get(name);

    return value === "" || value === null
        ? null
        : Number(value);
}

// Create and save meal
createMealForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!currentUser) {
        alert("You must be logged in to create a meal.");
        return;
    }

    if (selectedIngredients.length === 0) {
        alert("Please select at least one ingredient.");
        return;
    }

    const formData = new FormData(createMealForm);

    const ingredientNames = selectedIngredients
        .map(ingredient => ingredient.name)
        .join(", ");

    const userDescription = formData.get("description").trim();

    const description = userDescription
        ? `${userDescription}\n\nIngredients: ${ingredientNames}`
        : `Ingredients: ${ingredientNames}`;

    const newMeal = {
        meal_name: formData.get("meal_name").trim(),
        description,
        servings: getNumber(formData, "servings"),
        calories: getNumber(formData, "calories"),
        protein: getNumber(formData, "protein"),
        carbs: getNumber(formData, "carbs"),
        fat: getNumber(formData, "fat"),
        fiber: getNumber(formData, "fiber"),
        sugar: getNumber(formData, "sugar"),
        saturated_fat: getNumber(formData, "saturated_fat"),
        trans_fat: getNumber(formData, "trans_fat"),
        sodium: getNumber(formData, "sodium"),
        cholesterol: getNumber(formData, "cholesterol"),
        created_at: new Date().toISOString()
    };

    const createButton = document.getElementById("createMealButton");
    createButton.disabled = true;
    createButton.textContent = "Creating...";

    // Insert meal into Meals
    const { data: createdMeal, error } = await supabase
        .from("Meals")
        .insert(newMeal)
        .select()
        .single();

    if (error) {
        console.error("Error creating meal:", error);
        alert("Unable to create meal: " + error.message);
        createButton.disabled = false;
        createButton.textContent = "Create Meal";
        return;
    }

    // Add meal to Saved_meals
    const { error: savedError } = await supabase
        .from("Saved_meals")
        .insert({
            user_id: currentUser.id,
            Meal_id: createdMeal.Meal_id
        });

    if (savedError) {
        console.error("Error saving meal:", savedError);
        alert(
            "Meal created, but could not be added to My Meals: " +
            savedError.message
        );
        createButton.disabled = false;
        createButton.textContent = "Create Meal";
        return;
    }

    alert("Meal successfully created and added to My Meals!");

    createMealForm.reset();
    selectedIngredients = [];
    displaySelectedIngredients();

    createButton.disabled = false;
    createButton.textContent = "Create Meal";
});

// Search button
searchButton.addEventListener("click", searchIngredients);

// Search when pressing Enter
searchInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        event.preventDefault();
        searchIngredients();
    }
});

// Initialize page
async function initialize() {
    const { data, error } = await supabase.auth.getUser();

    if (error || !data.user) {
        alert("You must be logged in to create a meal.");
        return;
    }

    currentUser = data.user;
    await searchIngredients();
}

initialize();
