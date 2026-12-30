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
