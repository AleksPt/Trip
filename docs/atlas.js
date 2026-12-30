// Координаты на схеме в условных единицах, не географические координаты.
const routes = [
  ["Султанахмет", "#ad401d", [["ayasofya", 209, 195], ["cistern", 169, 191], ["blue-mosque", 183, 228], ["topkapi", 211, 155]]],
  ["Золотой Рог", "#11635f", [["suleymaniye", 89, 153], ["bazaar", 127, 144], ["bridge", 149, 115], ["tower", 159, 65]]],
  ["Кадыкёй", "#354f92", [["karakoy", 185, 102], ["market", 311, 229], ["moda", 286, 283]]],
  ["Фенер и Балат", "#8c3e60", [["fener", 65, 99], ["balat", 28, 73]]],
  ["Галатапорт", "#11635f", [["modern", 225, 75]]],
  ["Еда", "#763d19", [["boris", 114, 232], ["sec", 38, 158]]],
];
const atlas = document.querySelector("#atlas");
const chart = atlas.querySelector(".chart");
const selection = atlas.querySelector(".selection");
const stops = atlas.querySelector(".stops");
const markers = [];
const filters = [];

function button(text, action) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = text;
  element.addEventListener("click", action);
  return element;
}

function selectPlace(marker) {
  for (const point of markers) {
    point.pin.setAttribute("aria-pressed", point === marker);
    point.row.setAttribute("aria-pressed", point === marker);
  }
  const { item, title } = marker;
  const image = item.querySelector("summary img").cloneNode();
  const info = button(title, () => {
    item.open = true;
    location.hash = item.id;
    showSection();
    item.scrollIntoView();
    item.querySelector("summary").focus({ preventScroll: true });
  });
  const external = item.querySelector(".tools a");
  const open = external.cloneNode(true);
  open.addEventListener("click", event => {
    if (mapMedia.matches && openMapPicker(external)) event.preventDefault();
  });
  selection.replaceChildren(image, info, open);
}

function filterRoute(index) {
  filters.forEach((filter, i) => filter.setAttribute("aria-pressed", i === index + 1));
  for (const point of markers) {
    const hide = index !== -1 && point.group !== index;
    point.pin.hidden = point.row.parentElement.hidden = hide;
  }
  for (const track of chart.querySelectorAll("polyline")) {
    track.style.display = index === -1 || +track.dataset.group === index ? "" : "none";
  }
  selectPlace(markers.find(point => !point.pin.hidden));
}

filters.push(button("Все", () => filterRoute(-1)));
routes.forEach(([label, color, points], group) => {
  filters.push(button(label, () => filterRoute(group)));
  points.forEach(([id, x, y], i) => {
    const item = document.getElementById(id);
    const title = item.querySelector("strong").textContent;
    const number = markers.length + 1;
    const pin = button(number, () => selectPlace(marker));
    pin.className = "pin";
    pin.setAttribute("aria-label", title);
    pin.style.left = x / 360 * 100 + "%";
    pin.style.top = y / 340 * 100 + "%";
    pin.style.setProperty("--route", color);
    chart.append(pin);
    const li = document.createElement("li");
    const row = button(number + ". " + title, () => {
      selectPlace(marker);
      chart.scrollIntoView({ block: "center" });
    });
    li.append(row);
    stops.append(li);
    const marker = { item, title, group, pin, row };
    markers.push(marker);
    if (!i || label === "Еда") return;
    const [, px, py] = points[i - 1];
    const line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    line.dataset.group = group;
    line.setAttribute("points", px + "," + py + " " + x + "," + y);
    line.setAttribute("stroke", color);
    if (id === "market") line.setAttribute("stroke-dasharray", "4 5");
    chart.querySelector(".tracks").append(line);
  });
});
atlas.querySelector(".routes").append(...filters);
filterRoute(-1);

// Отличаем горизонтальный жест от прокрутки, отслеживаем скорость в конце жеста.
function onSwipe(area, action, drag, enabled = () => true) {
  let start, sample, previousSample, horizontal;
  function cancel() {
    if (horizontal) drag?.(0, true);
    horizontal = false;
    start = null;
  }
  area.addEventListener("touchstart", event => {
    cancel();
    if (!enabled() || event.touches.length !== 1 || event.target.closest(".gallery, .routes, .chart, nav")) return;
    const { clientX: x, clientY: y } = event.touches[0];
    start = sample = previousSample = { x, time: event.timeStamp };
  }, { passive: true });
  area.addEventListener("touchmove", event => {
    if (!start) return;
    const { clientX: x, clientY: y } = event.touches[0];
    const dx = x - start.x;
    const dy = y - start.y;
    if (!horizontal) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.5 || !event.cancelable) return cancel();
      horizontal = true;
    }
    if (event.cancelable) event.preventDefault();
    if (event.timeStamp - sample.time > 50) {
      previousSample = sample;
      sample = { x, time: event.timeStamp };
    }
    drag?.(dx);
  }, { passive: false });
  area.addEventListener("touchcancel", cancel);
  area.addEventListener("touchend", event => {
    if (!horizontal || event.touches.length) return cancel();
    const x = event.changedTouches[0].clientX;
    const dx = x - start.x;
    const recent = event.timeStamp - sample.time < 25 ? previousSample : sample;
    const speed = (x - recent.x) / Math.max(1, event.timeStamp - recent.time);
    const forward = Math.sign(dx) * speed;
    const commit = forward > -.11 && (Math.abs(dx) > area.clientWidth / 4 ||
      (Math.abs(dx) > 18 && forward > .11));
    if (commit) action(dx < 0 ? 1 : -1);
    cancel();
  });
}

let preview;
let dragged;
let distance = 0;
let carry = 0;
const slide = x => `translate3d(${x}px,0,0)`;
const settle = { duration: 200, easing: "cubic-bezier(.23,1,.32,1)" };
// Соседние разделы завершают движение синхронно.
const switchTab = { duration: 250, easing: "cubic-bezier(.32,.72,0,1)" };

function pinPreview(panel, top) {
  panel.inert = true;
  panel.classList.add("swipe-preview");
  panel.style.top = top + "px";
  panel.hidden = false;
  preview = panel;
}

let exitMotion;
function dismissPreview(to, timing) {
  const panel = preview;
  exitMotion = panel.animate(
    [{ transform: panel.style.transform }, { transform: slide(to) }], timing);
  exitMotion.onfinish = () => {
    if (preview === panel) clearPreview();
  };
}

function clearPreview() {
  if (!preview) return;
  if (exitMotion) {
    exitMotion.onfinish = null;
    exitMotion.cancel();
    exitMotion = null;
  }
  preview.hidden = preview !== activePanel;
  preview.classList.remove("swipe-preview");
  preview.inert = false;
  preview.style.removeProperty("top");
  preview.style.removeProperty("transform");
  preview = null;
}

function movePanel(dx, reset = false) {
  if (reset) {
    if (!dragged) return;
    dragged.style.removeProperty("transform");
    if (distance && canMove() && activePanel === dragged) {
      dragged.animate([{ transform: slide(distance) }, { transform: slide(0) }], settle);
      if (preview) dismissPreview(-Math.sign(distance) * innerWidth, settle);
    } else {
      clearPreview();
    }
    dragged = null;
    distance = 0;
    return;
  }
  if (!canMove()) return;
  if (!dragged) {
    clearPreview();
    dragged = activePanel;
    // Повторный жест подхватывает незавершившийся переход.
    const animations = dragged.getAnimations();
    carry = animations.length ? new DOMMatrix(getComputedStyle(dragged).transform).m41 : 0;
    animations.forEach(animation => animation.cancel());
  }
  dx += carry;
  const step = dx < 0 ? 1 : -1;
  const neighbor = panels[panels.indexOf(dragged) + step];
  if (neighbor !== preview) {
    clearPreview();
    if (neighbor) pinPreview(neighbor, Math.max(0, dragged.getBoundingClientRect().top));
  }
  distance = preview ? dx : Math.sign(dx) * Math.sqrt(Math.abs(dx)) * 2;
  dragged.style.transform = slide(distance);
  if (preview) preview.style.transform = slide(dx + step * innerWidth);
}

onSwipe(document.querySelector("main"), step => {
  const link = links[panels.indexOf(activePanel) + step];
  if (!link || (dragged && Math.sign(distance) === step)) return;
  const from = distance + step * innerWidth;
  const outgoing = dragged;
  const top = outgoing?.getBoundingClientRect().top;
  clearPreview();
  activatePanel(link, true);
  if (!outgoing || !canMove()) return;
  dragged = null;
  distance = 0;
  pinPreview(outgoing, top);
  dismissPreview(-step * innerWidth, switchTab);
  activePanel.animate([{ transform: slide(from) }, { transform: slide(0) }], switchTab);
}, movePanel);

// Не оставляем временную панель поверх страницы при переходе другим способом.
nav.addEventListener("click", clearPreview, true);
window.addEventListener("popstate", clearPreview);

const viewer = document.querySelector("#viewer");
const canvas = viewer.querySelector(".canvas");
const full = canvas.querySelector("img");
const [minus, plus, closeViewer, previous, next] = viewer.querySelectorAll("button");
let zoom = 1;
let currentAlbum;
let currentIndex;

function scalePhoto(value) {
  zoom = Math.max(1, Math.min(4, value));
  full.style.width = full.style.height = zoom * 100 + "%";
  canvas.scrollLeft = (canvas.scrollWidth - canvas.clientWidth) / 2;
  canvas.scrollTop = (canvas.scrollHeight - canvas.clientHeight) / 2;
  minus.disabled = zoom === 1;
  plus.disabled = zoom === 4;
}
function displayPhoto(index) {
  const { photos, go } = currentAlbum;
  currentIndex = (index + photos.length) % photos.length;
  const image = photos[currentIndex];
  go(currentIndex);
  full.src = image.currentSrc || image.src;
  full.alt = image.alt;
  const single = photos.length === 1;
  previous.hidden = next.hidden = single;
  viewer.querySelector(".viewer-bar span").textContent = single ? "" : currentIndex + 1 + " / " + photos.length;
  viewer.querySelector("p").textContent = image.alt;
  scalePhoto(1);
}
minus.onclick = () => scalePhoto(zoom - 1);
plus.onclick = () => scalePhoto(zoom + 1);
full.ondblclick = () => scalePhoto(zoom === 1 ? 2 : 1);
closeViewer.onclick = () => viewer.close();
previous.onclick = () => displayPhoto(currentIndex - 1);
next.onclick = () => displayPhoto(currentIndex + 1);
onSwipe(canvas, step => displayPhoto(currentIndex + step), null,
  () => zoom === 1 && currentAlbum.photos.length > 1);
viewer.addEventListener("keydown", event => {
  if (zoom !== 1 || currentAlbum.photos.length === 1) return;
  if (event.key === "ArrowRight") next.click();
  if (event.key === "ArrowLeft") previous.click();
});

for (const album of document.querySelectorAll(".album")) {
  const gallery = album.querySelector(".gallery");
  const controls = album.querySelector(".controls");
  const photos = [...gallery.querySelectorAll("figure img")];
  const title = album.closest(".spot").querySelector("strong").textContent;
  function go(index) {
    loadPhoto(photos[index]);
    gallery.scrollTo({ left: index * gallery.clientWidth });
  }
  const dots = photos.map((image, index) => {
    const dot = button("", () => go(index));
    dot.setAttribute("aria-label", "Фото " + (index + 1) + " из " + photos.length);
    dot.setAttribute("aria-pressed", index === 0);
    const expand = button("", () => {
      currentAlbum = { photos, go };
      viewer.showModal();
      displayPhoto(index);
      closeViewer.focus();
    });
    expand.className = "expand";
    expand.setAttribute("aria-label", "Увеличить фото — " + image.alt);
    expand.dataset.title = title;
    image.before(expand);
    expand.append(image);
    return dot;
  });
  if (!controls) continue;
  controls.replaceChildren(...dots);
  controls.hidden = false;
  gallery.addEventListener("scroll", () => {
    if (!gallery.clientWidth) return;
    const index = Math.round(gallery.scrollLeft / gallery.clientWidth);
    dots.forEach((dot, i) => dot.setAttribute("aria-pressed", i === index));
  });
}

// Панорама остаётся единым изображением при выключенной анимации.
const scene = document.querySelector(".scene");
const panorama = scene.querySelector("img");
const motionToggle = button("Ⅱ", () => {
  scene.classList.toggle("paused");
  const paused = scene.classList.contains("paused");
  motionToggle.textContent = paused ? "▶" : "Ⅱ";
  motionToggle.setAttribute("aria-label", paused ? "Запустить анимацию" : "Приостановить анимацию");
  parallax();
});
motionToggle.setAttribute("aria-label", "Приостановить анимацию");
scene.append(motionToggle);
for (const name of ["ferry", "sky", "sea"]) {
  const layer = panorama.cloneNode();
  layer.alt = "";
  layer.className = name;
  scene.append(layer);
}
const layers = [...scene.querySelectorAll("img")];
const depthFactors = [0, -1, 1, -2];
let drift = 0;
let depth = 0;
let sceneZoom = 1;
let frame = 0;
function parallax() {
  frame = 0;
  if (reduced.matches) {
    for (const layer of layers) {
      layer.style.removeProperty("translate");
      layer.style.removeProperty("scale");
    }
    return;
  }
  if (scene.classList.contains("offscreen")) return;
  const { top, height } = scene.getBoundingClientRect();
  if (!height || top + height <= 0) return;
  if (!scene.classList.contains("paused")) {
    const progress = Math.max(0, Math.min(1, scrollY / (scrollY + top + height)));
    drift = Math.max(0, -top) * .24;
    depth = progress * height * .022;
    sceneZoom = 1 + progress * .095;
  }
  // При возврате наверх не открываем пустую полосу над замороженным кадром.
  const offset = Math.min(drift, Math.max(0, -top));
  layers.forEach((layer, index) => {
    layer.style.translate = `0 ${offset + depth * depthFactors[index]}px`;
    layer.style.scale = sceneZoom;
  });
}
function scheduleParallax() {
  if (!frame && !reduced.matches &&
      !scene.classList.contains("offscreen")) frame = requestAnimationFrame(parallax);
}
if ("IntersectionObserver" in window) {
  const visibility = new IntersectionObserver(([entry]) => {
    scene.classList.toggle("offscreen", !entry.isIntersecting);
    if (entry.isIntersecting) scheduleParallax();
  });
  visibility.observe(scene);
}
window.addEventListener("scroll", scheduleParallax, { passive: true });
window.addEventListener("resize", scheduleParallax);
reduced.addEventListener("change", parallax);
parallax();
