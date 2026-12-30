# Выбор приложения карт на мобильных — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** На мобильном кнопка «На карте» открывает нижний попап с выбором Google Карт, Яндекс Карт и 2ГИС; на десктопе поведение не меняется.

**Architecture:** В `docs/index.html` каждой ссылке «На карте» добавляется `data-place`, в конец страницы — модальный `<dialog>`. `docs/guide.js` перехватывает клик только в мобильном медиарежиме, собирает три HTTPS-ссылки и открывает диалог. Стили шторки добавляются в `docs/style.css`.

**Tech Stack:** статический HTML, CSS, ванильный JavaScript, проверка в Chrome через Playwright.

**Spec:** `docs/superpowers/specs/2026-12-30-map-app-picker-design.md`

## Global Constraints

- Веб-страница не определяет установленные приложения: все три кнопки показываются всегда.
- Десктопное поведение и исходные `href` ссылок «На карте» сохраняются.
- В `docs/index.html`, `docs/style.css`, `docs/guide.js` уже есть чужие незакоммиченные изменения: не коммитить эти файлы без отдельного согласия и не откатывать существующие правки.
- `data-place` содержит ровно значения из таблицы спецификации; `textContent` для названия места обязателен.
- Ссылки приложений: Google — исходный `href`; Яндекс — `https://yandex.ru/maps/?text=<encodeURIComponent(place)>`; 2ГИС — `https://2gis.ru/search/<encodeURIComponent(place)>`.

## Review Focus

- Клик по «На карте» на десктопе не должен перехватываться и открывать диалог; проверяется в тесте через `defaultPrevented === false`.
- В браузере без `HTMLDialogElement.showModal` ссылка должна продолжать работать как обычная; проверяется тестом с отключённым `showModal`.
- Клик по подложке и Escape закрывают попап, клик внутри шторки — нет; фокус возвращается на ссылку-триггер.
- Названия с апострофами и турецкими символами (`Boris’in Yeri`, `Seç Baklavaları`) корректно кодируются в URL и выводятся без HTML-инъекций.
- На узком экране 320 px попап не вызывает горизонтальной прокрутки, кнопки не ниже 44 px.

---

### Task 1: Нижний попап выбора карт

**Files:**
- Modify: `docs/index.html`
- Modify: `docs/style.css`
- Modify: `docs/guide.js`
- Test: `/tmp/tripcheck/map-picker.test.cjs` (временный, не коммитится)

**Interfaces:**
- Consumes: существующие `.tools a` в `docs/index.html`, загрузка `guide.js` с `defer`.
- Produces: `#map-picker` (`<dialog>`), `.map-picker__place`, `.map-picker__apps`, `.map-picker__app`, `.map-picker__icon--{google,yandex,2gis}`, `.map-picker__close`, `.map-picker__sheet`.

- [ ] **Step 1: Подготовить Playwright и написать падающий тест**

```bash
test -d /tmp/tripcheck/node_modules/playwright-core || npm install --prefix /tmp/tripcheck playwright-core --no-audit --no-fund
```

Создать `/tmp/tripcheck/map-picker.test.cjs`:

```js
const { chromium } = require("/tmp/tripcheck/node_modules/playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const url = pathToFileURL(path.resolve("docs/index.html")).href;
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(url);

    const links = page.locator(".tools a[data-place]");
    assert.equal(await links.count(), 16);
    for (const place of await links.evaluateAll(els => els.map(el => el.dataset.place))) {
      assert.ok(place && place.trim());
    }

    await page.locator("#ayasofya summary").click();
    await page.locator("#ayasofya .tools a").click();
    const dialog = page.locator("#map-picker");
    assert.equal(await dialog.getAttribute("open"), "");
    assert.equal(await dialog.locator(".map-picker__place").innerText(), "Ayasofya, İstanbul");

    const apps = dialog.locator(".map-picker__apps a");
    assert.deepEqual(await apps.allInnerTexts(), ["Google Карты", "Яндекс Карты", "2ГИС"]);
    const hrefs = await apps.evaluateAll(els => els.map(el => el.href));
    assert.equal(hrefs[0], await page.locator("#ayasofya .tools a").evaluate(el => el.href));
    assert.equal(hrefs[1], "https://yandex.ru/maps/?text=" + encodeURIComponent("Ayasofya, İstanbul"));
    assert.equal(hrefs[2], "https://2gis.ru/search/" + encodeURIComponent("Ayasofya, İstanbul"));

    await page.keyboard.press("Escape");
    assert.equal(await dialog.getAttribute("open"), null);
    assert.equal(await page.locator("#ayasofya .tools a").evaluate(el => el === document.activeElement), true);

    await page.locator("#ayasofya .tools a").click();
    await page.mouse.click(5, 5);
    assert.equal(await dialog.getAttribute("open"), null);

    await page.locator("#ayasofya .tools a").click();
    const stayedOpen = await page.evaluate(() => {
      document.querySelector(".map-picker__place").click();
      return document.getElementById("map-picker").open;
    });
    assert.equal(stayedOpen, true);
    await page.keyboard.press("Escape");

    const boris = await page.evaluate(() => {
      const link = document.querySelector("#boris .tools a");
      link.click();
      const appLinks = [...document.querySelectorAll(".map-picker__apps a")];
      const result = {
        place: link.dataset.place,
        yandex: appLinks[1].getAttribute("href"),
        gis: appLinks[2].getAttribute("href"),
      };
      document.getElementById("map-picker").close();
      return result;
    });
    assert.equal(boris.place, "Boris’in Yeri, Ördeklibakkal Sokak 9, Fatih, İstanbul");
    assert.equal(boris.yandex, "https://yandex.ru/maps/?text=" + encodeURIComponent(boris.place));
    assert.equal(boris.gis, "https://2gis.ru/search/" + encodeURIComponent(boris.place));

    const desktop = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await desktop.goto(url);
    const desktopPrevented = await desktop.evaluate(() => {
      const link = document.querySelector("#ayasofya .tools a");
      let prevented;
      const stop = event => {
        prevented = event.defaultPrevented;
        event.preventDefault();
      };
      document.addEventListener("click", stop);
      link.click();
      document.removeEventListener("click", stop);
      return prevented;
    });
    assert.equal(desktopPrevented, false);
    assert.equal(await desktop.locator("#map-picker").getAttribute("open"), null);

    const oldDialog = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await oldDialog.addInitScript(() => {
      Object.defineProperty(HTMLDialogElement.prototype, "showModal", { value: undefined });
    });
    await oldDialog.goto(url);
    await oldDialog.locator("#ayasofya summary").click();
    const fallbackPrevented = await oldDialog.evaluate(() => {
      const link = document.querySelector("#ayasofya .tools a");
      let prevented;
      const stop = event => {
        prevented = event.defaultPrevented;
        event.preventDefault();
      };
      document.addEventListener("click", stop);
      link.click();
      document.removeEventListener("click", stop);
      return prevented;
    });
    assert.equal(fallbackPrevented, false);

    assert.deepEqual(errors, []);
    console.log("map picker ok");
  } finally {
    await browser.close();
  }
})();
```

- [ ] **Step 2: Убедиться, что тест падает**

Run: `node /tmp/tripcheck/map-picker.test.cjs`
Expected: FAIL на `assert.equal(await links.count(), 16)` (получено `0`).

- [ ] **Step 3: Добавить `data-place` всем 16 ссылкам и разметку диалога**

В `docs/index.html` у каждой ссылки `<a href="...">На карте</a>` внутри `.tools` добавить `data-place="…"` со значениями из таблицы спецификации (для `boris` и `sec` — указанные адресные строки). После `</main>` перед скриптами добавить:

```html
<dialog aria-labelledby="map-picker-title" class="map-picker" id="map-picker">
  <div class="map-picker__sheet">
    <div class="map-picker__head">
      <div>
        <h2 id="map-picker-title">Открыть на карте</h2>
        <p class="map-picker__place"></p>
      </div>
      <button aria-label="Закрыть" class="map-picker__close" type="button">×</button>
    </div>
    <div class="map-picker__apps"></div>
  </div>
</dialog>
```

- [ ] **Step 4: Добавить стили нижней шторки**

В `docs/style.css` добавить правила для `.map-picker` (сброс `padding: 0`, `border: 0`, `width: min(100%, 28rem)`, прижатие к низу `inset: auto 0 0 0`, `margin: 0 auto`, прозрачный фон), `::backdrop` (полупрозрачная заливка `#112f406b`), `.map-picker__sheet` (фон `#fffbf3`, скругление сверху `1.25rem`, отступы с `env(safe-area-inset-bottom)`), `.map-picker__head`, `.map-picker__close` (44×44 px), `.map-picker__place` (мелкий приглушённый текст), `.map-picker__apps` (вертикальный список с `gap`), `.map-picker__app` (строка-кнопка минимум 52 px, рамка `1px solid var(--line)`, радиус `0.9rem`, тёмный текст, без подчёркивания), `.map-picker__icon` (36×36 px, скруглённый квадрат, белая SVG-метка) и цвета `--google: #1a73e8`, `--yandex: #fc3f1d`, `--2gis: #00a046`. Переопределить глобальные стили `h2` и `svg` внутри `.map-picker` (у заголовка убрать внешние отступы, у SVG задать размер 1.2rem и `stroke: currentColor`). Добавить ключевые кадры подъёма шторки на 0.28s `var(--ease)` и отключить анимацию в `@media (prefers-reduced-motion: reduce)`.

- [ ] **Step 5: Реализовать логику в `docs/guide.js`**

Добавить в конец файла:

- `const mapDialog = document.getElementById("map-picker");`
- `const mapMedia = matchMedia("(max-width: 859px), (pointer: coarse)");`
- массив `mapApps` из трёх элементов `{ id, label, href(place, source) }`: `google` → `Google Карты` и `source.getAttribute("href")`; `yandex` → `Яндекс Карты` и `https://yandex.ru/maps/?text=${encodeURIComponent(place)}`; `2gis` → `2ГИС` и `https://2gis.ru/search/${encodeURIComponent(place)}`;
- функцию `openMapPicker(source)`: возвращает `false`, если диалога нет или `typeof mapDialog.showModal !== "function"`; иначе заполняет `.map-picker__place` через `textContent = source.dataset.place`, пересоздаёт ссылки `.map-picker__app` с иконкой-меткой (статичная SVG-разметка, `aria-hidden="true"`), текстом через `textContent`, классами `map-picker__icon--${app.id}`, вызывает `showModal()` и возвращает `true`;
- обработчик `click` на каждой `.tools a[data-place]`: если `!mapMedia.matches` — выйти; если `openMapPicker(link)` вернул `true` — `event.preventDefault()`;
- закрытие: `.map-picker__close` → `mapDialog.close()`; клик по `mapDialog`, когда `event.target === mapDialog` → `mapDialog.close()`; клик по `.map-picker__app` → `mapDialog.close()` без `preventDefault`, чтобы переход выполнился.

- [ ] **Step 6: Запустить тест и убедиться, что он проходит**

Run: `node /tmp/tripcheck/map-picker.test.cjs`
Expected: `map picker ok`, код выхода 0.

- [ ] **Step 7: Проверить внешний вид и переполнение на 390 и 320 px**

Запустить временный Playwright-скрипт: открыть `docs/index.html` с viewport 390×844 и 320×700, раскрыть `#ayasofya`, нажать «На карте», сделать скриншоты попапа и вывести `document.documentElement.scrollWidth - innerWidth` (должно быть `0`), высоту `.map-picker__app` (должна быть ≥ 44). Проверить, что шторка прижата к низу, заголовок и три кнопки читаемы.

- [ ] **Step 8: Финальная проверка и коммит**

Run: `git diff --check`
Expected: пустой вывод.

Закоммитить только новые файлы спецификации и плана (если ещё не закоммичены); изменения `docs/index.html`, `docs/style.css`, `docs/guide.js` оставить в рабочей копии из-за уже существующих там незакоммиченных правок:

```bash
git add -- docs/superpowers/specs/2026-12-30-map-app-picker-design.md docs/superpowers/plans/2026-12-30-map-app-picker.md
git commit -m "Добавлен план выбора приложения карт на мобильных" -- docs/superpowers/specs/2026-12-30-map-app-picker-design.md docs/superpowers/plans/2026-12-30-map-app-picker.md
```
