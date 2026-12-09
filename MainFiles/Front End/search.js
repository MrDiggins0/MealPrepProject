
const searchBar = document.querySelector(".search-bar");

if (searchBar) {
    searchBar.addEventListener("keydown", event => {
        if (event.key !== "Enter") return;

        event.preventDefault();

        const query = searchBar.value.trim();

        if (!query) return;

        window.location.href =
            `findMeals.html?q=${encodeURIComponent(query)}`;
    });
}
