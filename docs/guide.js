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

for (const album of document.querySelectorAll(".album")) {
  const gallery = album.querySelector(".gallery");
  const count = gallery.children.length;
  const output = album.querySelector("output");
  const position = () => Math.round(gallery.scrollLeft / gallery.clientWidth);
  function step(direction) {
    const target = (position() + direction + count) % count;
    gallery.scrollTo({ left: target * gallery.clientWidth });
  }
  album.querySelector(".controls").hidden = false;
  album.querySelector(".prev").addEventListener("click", () => step(-1));
  album.querySelector(".next").addEventListener("click", () => step(1));
  gallery.addEventListener("scroll", () => {
    if (!gallery.clientWidth) return;
    const index = Math.min(count - 1, Math.max(0, position()));
    const value = index + 1 + " / " + count;
    if (output.value !== value) output.value = value;
  });
}
