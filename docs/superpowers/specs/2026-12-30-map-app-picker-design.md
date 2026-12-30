# Выбор приложения карт на мобильных

## Задача

На мобильном кнопка «На карте» должна открывать нижний попап, а не сразу Google Maps: в нём пользователь выбирает, в каком приложении открыть место — Google Карты, Яндекс Карты или 2ГИС.

## Ограничение

Веб-страница не может узнать, какие приложения установлены на телефоне: Safari и Chrome не дают такого API, а проверка через URL-схемы вызывает системные диалоги и работает нестабильно. Поэтому попап всегда показывает все три варианта. Каждая кнопка ведёт по HTTPS-ссылке: если приложение установлено и зарегистрировало ссылку, система откроет его; иначе откроется веб-версия сервиса.

## Поведение

- Мобильный режим определяется через `matchMedia("(max-width: 859px), (pointer: coarse)")`. На десктопе ссылка «На карте» работает как раньше и попап не открывает.
- Нажатие на «На карте» на мобильном отменяет обычный переход и открывает модальный `<dialog id="map-picker">` с заголовком «Открыть на карте», названием места и тремя ссылками-кнопками.
- Попап закрывается крестиком, кликом по подложке и клавишей Escape; фокус возвращается на исходную ссылку. После нажатия на приложение попап тоже закрывается, переход по ссылке выполняется.
- Если `<dialog>` или `showModal()` недоступны, обработчик не перехватывает клик и ссылка работает как раньше.
- Оформление — нижняя шторка в палитре сайта (`#fffbf3`, `--ink`, `--accent`, `--line`), с учётом `safe-area-inset-bottom`, кнопками высотой не меньше 44 px и отключением анимации при `prefers-reduced-motion`.

## Ссылки

- Google Карты — исходный `href` ссылки «На карте» (включая короткие `maps.app.goo.gl`).
- Яндекс Карты — `https://yandex.ru/maps/?text=<encodeURIComponent(place)>`.
- 2ГИС — `https://2gis.ru/search/<encodeURIComponent(place)>`.

Для каждого из 16 мест на ссылку добавляется `data-place`:

| Место (`id`) | `data-place` |
| --- | --- |
| `ayasofya` | `Ayasofya, İstanbul` |
| `cistern` | `Yerebatan Sarnıcı, İstanbul` |
| `blue-mosque` | `Sultanahmet Camii, İstanbul` |
| `topkapi` | `Topkapı Sarayı, İstanbul` |
| `suleymaniye` | `Süleymaniye Camii, İstanbul` |
| `bazaar` | `Mısır Çarşısı, İstanbul` |
| `bridge` | `Galata Köprüsü, İstanbul` |
| `tower` | `Galata Kulesi, İstanbul` |
| `karakoy` | `Karaköy İskelesi, İstanbul` |
| `market` | `Güneşlibahçe Sokak, Kadıköy, İstanbul` |
| `moda` | `Moda Sahili, İstanbul` |
| `fener` | `Fener, Fatih, İstanbul` |
| `balat` | `Balat, Fatih, İstanbul` |
| `modern` | `Istanbul Modern, İstanbul` |
| `boris` | `Boris’in Yeri, Ördeklibakkal Sokak 9, Fatih, İstanbul` |
| `sec` | `Seç Baklavaları, Akdeniz Caddesi 40/B, Fatih, İstanbul` |

## Вне задачи

- Определение установленных приложений и скрытие отсутствующих кнопок.
- Системный Android-выбор через `geo:`/`intent:`.
- Изменение поведения на десктопе и текстов гида.
