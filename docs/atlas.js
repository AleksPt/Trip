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

// На мобильном свайп по содержимому меняет раздел. Галереи обрабатывают жест сами.
function onSwipe(area, action) {
  let start;
  area.addEventListener("touchstart", event => {
    start = event.touches.length === 1 && !event.target.closest(".gallery, select, .routes, .chart")
      ? event.touches[0] : null;
  }, { passive: true });
  area.addEventListener("touchcancel", () => start = null);
  area.addEventListener("touchend", event => {
    if (!start || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 2)) action(dx < 0 ? 1 : -1);
    start = null;
  });
}
onSwipe(document.querySelector("main"), step => links[panels.indexOf(activePanel) + step]?.click());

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
  full.src = image.src;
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
onSwipe(canvas, step => { if (zoom === 1 && currentAlbum.photos.length > 1) displayPhoto(currentIndex + step); });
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
let frame = 0;
function parallax() {
  frame = 0;
  if (reduced.matches || scene.classList.contains("paused")) {
    for (const key of ["--drift", "--depth", "--zoom"]) scene.style.removeProperty(key);
    return;
  }
  const { top, height } = scene.getBoundingClientRect();
  if (!height || top + height <= 0) return;
  // Пока верх панорамы виден, сдвиг ограничен запасом по краям кадра.
  const progress = Math.max(0, Math.min(1, scrollY / (scrollY + top + height)));
  const drift = Math.min(height, Math.max(0, -top)) * 0.24;
  scene.style.setProperty("--drift", drift + "px");
  scene.style.setProperty("--depth", progress * height * 0.022 + "px");
  scene.style.setProperty("--zoom", 1 + progress * 0.095);
}
function scheduleParallax() {
  if (!frame && !reduced.matches && !scene.classList.contains("paused")) frame = requestAnimationFrame(parallax);
}
window.addEventListener("scroll", scheduleParallax, { passive: true });
window.addEventListener("resize", scheduleParallax);
reduced.addEventListener("change", parallax);
parallax();
