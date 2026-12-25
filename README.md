# LiteGram

Сверхлёгкий Telegram-клиент на **Rust (Tauri v2)** с дизайном **iOS 26 Liquid Glass** и набором анимаций из официального скилла [transitions.dev](https://transitions.dev/skill-detail.html?skill=library) (`Jakubantalik/transitions.dev`).

## Почему он лёгкий

- **0 JS-фреймворков** — чистый HTML/CSS/JS без React, Vue, Vite или тяжёлых бандлов.
- **Чистый Rust backend** с абстракцией `TelegramBackend`, готовой к замене мока на pure-Rust MTProto (`grammers-client`) без C++ TDLib.
- **3 режима стекла (`Max` / `Mid` / `Eco`)** — можно выключить тяжёлый blur на слабом телефоне одним нажатием.
- **Оптимизированный release-профиль**: `opt-level = "z"`, `lto = true`, `codegen-units = 1`, `panic = "abort"`, `strip = true`.

## Структура проекта

```text
├── src-tauri/
│   ├── Cargo.toml           # Tauri v2 + Android lib targets + размерная оптимизация
│   ├── tauri.conf.json      # Конфиг приложения
│   ├── build.rs
│   ├── capabilities/default.json
│   ├── icons/               # 32x32.png, 128x128.png, icon.ico
│   └── src/
│       ├── main.rs          # Desktop entry point
│       ├── lib.rs           # Tauri команды + mobile_entry_point
│       ├── models.rs        # Типы чатов, сообщений, реакций, настроек
│       └── telegram.rs      # Трейт TelegramBackend + MockTelegramClient
├── ui/
│   ├── index.html           # Разметка iOS 26 Liquid Glass
│   ├── css/
│   │   ├── transitions.css  # 27 рецептов анимаций из transitions.dev
│   │   └── liquid-glass.css # Материалы стекла, темы, Eco-режим, адаптив под телефон
│   └── js/
│       ├── api.js           # Мост к Tauri v2 (с fallback-моком для предпросмотра в браузере)
│       ├── transitions.js   # JS-контроллеры переходов, жестов и частиц
│       └── app.js           # Логика чатов, реакций, поиска, меню и настроек
├── ANDROID.md               # Подробная инструкция по сборке Android APK
└── README.md
```

## Использованные анимации из `transitions.dev`

`01-card-resize`, `02-number-pop-in`, `03-notification-badge`, `04-text-states-swap`, `05-menu-dropdown`, `06-modal`, `07-panel-reveal`, `08-page-side-by-side`, `09-icon-swap`, `12-error-state-shake`, `13-input-clear-dissolve`, `14-skeleton-reveal`, `16-tabs-sliding`, `17-tooltip`, `20-plus-menu-morph`, `21-accordion`, `22-toast`, `23-like-button`, `25-checkbox-check`, `27-toggle`, `32-banner-stacking`, `34-text-swap-soft`, `39-button-press-and-hover`, `44-drawer-sheet`, `47-chip-add-and-remove`, `48-list-row-enter-and-exit`, `53-copy-to-clipboard`.

## Быстрый запуск

### 1. Мгновенный предпросмотр UI (без сборки Rust)
```powershell
python -m http.server 4173 --directory ui
```
Откройте `http://localhost:4173` — интерфейс автоматически работает в браузере через встроенный адаптер в `ui/js/api.js`.

### 2. Нативное Windows-приложение (Tauri v2)
```powershell
cargo install tauri-cli --version "^2.0.0" --locked
cargo tauri dev
```

### 3. Android APK
См. [ANDROID.md](ANDROID.md).

## Сборка «установил и вошёл» (без ввода `api_id` пользователем)

1. Один раз получите `api_id` и `api_hash` на https://my.telegram.org (бесплатно, 2 минуты).
2. Передайте их при компиляции релиза — ключи вошьются в бинарник через `option_env!`, и обычные пользователи увидят **только** экран входа (телефон + код + 2FA или QR-код):
```powershell
$env:TG_API_ID="1234567"
$env:TG_API_HASH="ваш_api_hash"
cargo tauri build --features mtproto
```
3. Для локального теста интерфейса без ключей встроены демо-вход и кнопка «Попробовать демо без входа»:
   - Вход по номеру: введите любой валидный номер → код **`12345`** (вход сразу) или **`54321`** (покажет шаг облачного пароля 2FA).
   - Вход по QR: переключитесь на вкладку **QR-код** → **Имитировать вход по QR**.
