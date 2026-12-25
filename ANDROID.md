# Сборка LiteGram под Android (APK)

## Способ 1: Облачная сборка через GitHub Actions (рекомендуется — 0 GB на ПК)

Готовый workflow уже создан в [.github/workflows/android-apk.yml](.github/workflows/android-apk.yml).

1. Создайте пустой репозиторий на GitHub (например, `litegram`) и отправьте туда проект:
   ```powershell
   git init -b main
   git add .
   git commit -m "LiteGram initial commit"
   git remote add origin https://github.com/<ваш-ник>/litegram.git
   git push -u origin main
   ```
2. Откройте вкладку **Actions → Build Android APK** на GitHub — сборка запустится автоматически (или нажмите **Run workflow**).
3. Через ~5–8 минут внизу завершённого запуска скачайте архив **`LiteGram-android-apk`** с готовым `.apk` для установки на телефон (`arm64-v8a`).

> **Чтобы вшить ваши Telegram API ключи (без ввода `api_id` пользователем):**
> Добавьте в GitHub **Settings → Secrets and variables → Actions** два секрета:
> - `TG_API_ID` (число с https://my.telegram.org)
> - `TG_API_HASH` (строка с https://my.telegram.org)
> и запустите **Run workflow** с галочкой `enable_mtproto = true`.

---

## Способ 2: Локальная сборка на Windows

В репозитории уже подготовлена мобильная структура Tauri v2:
- `src-tauri/Cargo.toml`: `crate-type = ["staticlib", "cdylib", "rlib"]`
- `src-tauri/src/lib.rs`: `#[cfg_attr(mobile, tauri::mobile_entry_point)] pub fn run()`
- Профиль `[profile.release]` уже оптимизирован под минимальный размер APK: `opt-level = "z"`, `lto = true`, `codegen-units = 1`, `panic = "abort"`, `strip = true`.

## Что нужно установить (на текущей Windows-системе пока не установлено)

1. **Java JDK 17** (например, Eclipse Temurin):
   ```powershell
   winget install EclipseAdoptium.Temurin.17.JDK
   ```
2. **Android Studio** (или Android Command-line Tools), внутри установить:
   - Android SDK Platform (API 34+)
   - Android SDK Build-Tools
   - Android NDK (Side by side)
3. **Переменные окружения** (Windows PowerShell):
   ```powershell
   [Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Program Files\Eclipse Adoptium\jdk-17...", "User")
   [Environment]::SetEnvironmentVariable("ANDROID_HOME", "$env:LOCALAPPDATA\Android\Sdk", "User")
   [Environment]::SetEnvironmentVariable("NDK_HOME", "$env:LOCALAPPDATA\Android\Sdk\ndk\<версия>", "User")
   ```
   Перезапустите терминал после установки.
4. **Rust-таргеты для Android**:
   ```powershell
   rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android
   ```
5. **Tauri CLI v2**:
   ```powershell
   cargo install tauri-cli --version "^2.0.0" --locked
   ```

## Инициализация и сборка APK

```powershell
# 1. Сгенерировать Gradle-проект (один раз)
cargo tauri android init

# 2. Запустить на подключённом телефоне (по USB с отладкой)
cargo tauri android dev

# 3. Собрать ультралёгкий release APK
cargo tauri android build --apk --target aarch64
```

Готовый APK появится в `src-tauri/gen/android/app/build/outputs/apk/universal/release/` (или `arm64/release/`).

## Советы для старых / слабых телефонов

- В самом приложении откройте **Настройки → Liquid Glass iOS 26 → Качество стекла → Eco**. Это отключает тяжёлый `backdrop-filter: blur` и останавливает фоновые орбы.
- При необходимости включите **Меньше анимаций** — глобально сработает `[data-reduced-motion="true"]`.
- При переходе на этап 2 (реальный MTProto) используйте pure-Rust крейт `grammers-client` вместо тяжёлого C++ TDLib, чтобы не раздувать APK на лишние 25–40 MB.
