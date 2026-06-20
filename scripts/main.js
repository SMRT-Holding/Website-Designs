// Set current year in footer
document.getElementById("year").textContent = new Date().getFullYear();

// Theme toggle with persistence
const toggle = document.querySelector(".theme-toggle");
const root = document.documentElement;

const saved = localStorage.getItem("theme");
if (saved) {
  root.setAttribute("data-theme", saved);
  toggle.textContent = saved === "dark" ? "☀️" : "🌙";
}

toggle.addEventListener("click", () => {
  const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
  root.setAttribute("data-theme", next);
  localStorage.setItem("theme", next);
  toggle.textContent = next === "dark" ? "☀️" : "🌙";
});
