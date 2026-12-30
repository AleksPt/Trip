const nav = document.querySelector("nav");
const links = [...nav.querySelectorAll("a")];
const panels = links.map((link) => document.querySelector(link.hash));

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let chapters = [];
let activePanel;

const root = document.documentElement;
const canMove = () => !reduced.matches && !root.classList.contains("keyboard");
document.addEventListener("keydown", () => root.classList.add("keyboard"), true);
document.addEventListener("pointerdown", () => root.classList.remove("keyboard"), true);

// Дублируем только рисунок вкладок, не интерактивные элементы.
const ink = document.createElement("div");
ink.className = "tab-ink";
ink.setAttribute("aria-hidden", "true");
for (const link of links) {
  link.classList.add("tab-label");
  const label = document.createElement("span");
  label.className = "tab-label";
  label.append(...Array.from(link.childNodes, node => node.cloneNode(true)));
  ink.append(label);
}
nav.querySelector(".tabs").append(ink);

function updateChapter() {
  if (!chapters.length || !matchMedia("(min-width: 860px)").matches) return;
  const edge = 40;
  const last = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2
    && (scrollY > 0 || location.hash === chapters.at(-1).link.hash);
  const current = last ? chapters.at(-1) :
    chapters.findLast(({ heading }) => heading.getBoundingClientRect().top <= edge) || chapters[0];
  if (current.link.hasAttribute("aria-current")) return;
  for (const chapter of chapters) {
    if (chapter === current) chapter.link.setAttribute("aria-current", "location");
    else chapter.link.removeAttribute("aria-current");
  }
}

function showSection() {
  const target = document.getElementById(location.hash.slice(1));
  const selected = target?.closest("section") || panels[0];
  if (target?.matches(".spot")) target.open = true;
  if (activePanel === selected) return;
  links.forEach((link, index) => {
    panels[index].hidden = panels[index] !== selected;
    if (panels[index] === selected) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  chapters = [...selected.querySelectorAll("aside a")].map(link => ({
    link, heading: document.getElementById(link.hash.slice(1)),
  }));
  activePanel = selected;
  updateChapter();
}

showSection();
window.addEventListener("scroll", updateChapter, { passive: true });
window.addEventListener("resize", updateChapter);
window.addEventListener("popstate", showSection);
window.addEventListener("hashchange", showSection);

function activatePanel(link, fromSwipe = false) {
  const headerHeight = document.querySelector("header").offsetHeight;
  const pinned = scrollY > headerHeight;
  if (link.hash !== location.hash) history.pushState(null, "", link.hash);
  showSection();
  if (pinned || (!fromSwipe && link.hash === "#atlas")) window.scrollTo(0, headerHeight);
}

for (const link of links) {
  link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    activatePanel(link);
  });
}

for (const item of document.querySelectorAll("details")) {
  item.addEventListener("toggle", () => {
    if (!item.open || !canMove() || !window.Motion) return;
    Motion.animate(item.querySelector("div"), {
      opacity: [0.6, 1],
      transform: ["translateY(4px)", "translateY(0)"],
    }, { duration: .16, ease: [.23, 1, .32, 1] });
  });
}

const idle = window.requestIdleCallback
  ? (callback) => requestIdleCallback(callback, { timeout: 1000 })
  : (callback) => setTimeout(callback, 200);

function loadPhoto(image) {
  const { src, srcset } = image.dataset;
  if (!src && !srcset) return;
  delete image.dataset.src;
  delete image.dataset.srcset;
  image.loading = "eager";
  if (srcset) image.srcset = srcset;
  if (src) image.src = src;
}

for (const gallery of document.querySelectorAll(".gallery")) {
  const images = [...gallery.querySelectorAll("figure img")];
  if (!images.length) continue;
  for (const image of images.slice(1)) {
    image.dataset.src = image.getAttribute("src");
    const srcset = image.getAttribute("srcset");
    if (srcset) image.dataset.srcset = srcset;
    image.removeAttribute("src");
    image.removeAttribute("srcset");
    image.loading = "eager";
  }
  const details = gallery.closest("details");
  let nextLoading = false;
  function preloadNext() {
    if (nextLoading || !images[1]) return;
    if (details && !details.open) return;
    nextLoading = true;
    idle(() => {
      if (!details || details.open) loadPhoto(images[1]);
    });
  }
  function waitForFirst() {
    if (images[0].complete && images[0].naturalWidth) preloadNext();
    else images[0].addEventListener("load", preloadNext, { once: true });
  }
  if (!details) {
    waitForFirst();
  } else {
    details.addEventListener("toggle", () => {
      if (!details.open) return;
      images[0].setAttribute("fetchpriority", "high");
      waitForFirst();
    });
    if (details.open) {
      images[0].setAttribute("fetchpriority", "high");
      waitForFirst();
    }
  }
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        loadPhoto(entry.target);
        observer.unobserve(entry.target);
      }
    }, { root: gallery, threshold: 0.1 });
    for (const image of images) {
      if (image.dataset.src) observer.observe(image);
    }
  } else {
    images.forEach(loadPhoto);
  }
}

const mapDialog = document.getElementById("map-picker");
const mapMedia = matchMedia("(max-width: 859px), (pointer: coarse)");
const mapApps = [
  {
    id: "google",
    label: "Google Карты",
    href: (place, source) => source.getAttribute("href"),
  },
  {
    id: "yandex",
    label: "Яндекс Карты",
    href: (place) => "https://yandex.ru/maps/?text=" + encodeURIComponent(place),
  },
];
const mapPin =
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 21s7-5.4 7-11a7 7 0 1 0-14 0c0 5.6 7 11 7 11Z"/><circle cx="12" cy="10" r="2.4"/></svg>';

function openMapPicker(source) {
  if (!mapDialog || typeof mapDialog.showModal !== "function") return false;
  const place = source.dataset.place;
  mapDialog.querySelector(".map-picker__place").textContent = place;
  const apps = mapDialog.querySelector(".map-picker__apps");
  apps.replaceChildren(
    ...mapApps.map((app) => {
      const link = document.createElement("a");
      link.className = "map-picker__app";
      link.href = app.href(place, source);
      const icon = document.createElement("span");
      icon.className = "map-picker__icon map-picker__icon--" + app.id;
      icon.setAttribute("aria-hidden", "true");
      icon.innerHTML = mapPin;
      const label = document.createElement("span");
      label.textContent = app.label;
      link.append(icon, label);
      return link;
    }),
  );
  mapDialog.showModal();
  return true;
}

for (const link of document.querySelectorAll(".tools a[data-place]")) {
  link.addEventListener("click", (event) => {
    if (!mapMedia.matches) return;
    if (openMapPicker(link)) event.preventDefault();
  });
}

if (mapDialog && typeof mapDialog.close === "function") {
  mapDialog
    .querySelector(".map-picker__close")
    ?.addEventListener("click", () => mapDialog.close());
  mapDialog.addEventListener("click", (event) => {
    if (event.target === mapDialog) mapDialog.close();
    else if (event.target.closest(".map-picker__app")) mapDialog.close();
  });
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("sw.js", { updateViaCache: "none" })
      .catch(() => {});
  });
}
