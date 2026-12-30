const nav = document.querySelector("nav");
const links = [...nav.querySelectorAll("a")];
const panels = links.map((link) => document.querySelector(link.hash));

function showSection() {
  const selected = Math.max(
    0,
    links.findIndex((link) => link.hash === location.hash),
  );

  links.forEach((link, index) => {
    panels[index].hidden = index !== selected;
    if (index === selected) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}
showSection();

links.forEach((link) =>
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
      return;
    event.preventDefault();
    if (link.hash !== location.hash) history.pushState(null, "", link.hash);
    showSection();
    if (scrollY > document.querySelector("header").offsetHeight)
      nav.scrollIntoView({ block: "start" });
  }),
);
window.addEventListener("popstate", showSection);
