const nav = document.querySelector("nav");
const links = [...nav.querySelectorAll("a")];
const panels = links.map((link) => document.querySelector(link.hash));

const jump = nav.querySelector("select");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let chapters = [];
let activePanel;

function reveal(element) {
  if (reduced.matches || !window.Motion) return;
  Motion.animate(element, { opacity: [0.45, 1], y: [6, 0] },
    { duration: 0.22, ease: [0.23, 1, 0.32, 1] });
}

function updateChapter() {
  const edge = 40;
  const last = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2
    && (scrollY > 0 || location.hash === chapters.at(-1).link.hash);
  const current = last ? chapters.at(-1) :
    chapters.findLast(({ heading }) => heading.getBoundingClientRect().top <= edge) || chapters[0];
  for (const chapter of chapters) {
    if (chapter === current) chapter.link.setAttribute("aria-current", "location");
    else chapter.link.removeAttribute("aria-current");
  }
}

function showSection() {
  const target = document.getElementById(location.hash.slice(1));
  const selected = target?.closest("section") || panels[0];
  if (activePanel === selected) return;
  links.forEach((link, index) => {
    panels[index].hidden = panels[index] !== selected;
    if (panels[index] === selected) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  chapters = [...selected.querySelectorAll("aside a")].map(link => ({
    link, heading: document.getElementById(link.hash.slice(1)),
  }));
  jump.replaceChildren(new Option("Оглавление", ""),
    ...chapters.map(({ link }) => new Option(link.textContent, link.hash)));
  jump.closest("label").hidden = false;
  if (activePanel) reveal(selected.querySelector(".chapters"));
  activePanel = selected;
  updateChapter();
}

showSection();
jump.addEventListener("change", () => {
  if (jump.value) location.hash = jump.value;
  jump.selectedIndex = 0;
});
window.addEventListener("scroll", updateChapter, { passive: true });
window.addEventListener("resize", updateChapter);
window.addEventListener("popstate", showSection);
window.addEventListener("hashchange", showSection);

for (const link of links) {
  link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    const pinned = scrollY > document.querySelector("header").offsetHeight;
    if (link.hash !== location.hash) history.pushState(null, "", link.hash);
    showSection();
    if (pinned) window.scrollTo(0, document.querySelector("header").offsetHeight);
  });
}

for (const item of document.querySelectorAll("details")) {
  item.addEventListener("toggle", () => {
    if (item.open) reveal(item.querySelector("div"));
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
    image.dataset.srcset = image.getAttribute("srcset");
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

for (const album of document.querySelectorAll(".album")) {
  const gallery = album.querySelector(".gallery");
  const photos = [...gallery.querySelectorAll("figure img")];
  const count = gallery.children.length;
  const output = album.querySelector("output");
  const position = () => Math.round(gallery.scrollLeft / gallery.clientWidth);
  function step(direction) {
    const target = (position() + direction + count) % count;
    loadPhoto(photos[target]);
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
  {
    id: "2gis",
    label: "2ГИС",
    href: (place) => "https://2gis.ru/search/" + encodeURIComponent(place),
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
