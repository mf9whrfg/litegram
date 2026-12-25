use crate::models::{AppSettings, Chat, Contact, Message, Reaction, ReplyPreview, RuntimeInfo, SearchResult};
use std::collections::HashMap;
use std::sync::Mutex;

/// Clean abstraction so Phase 2 can drop in `GrammersTelegramClient` (pure-Rust MTProto)
/// without changing any UI code or Tauri command signatures.
pub trait TelegramBackend: Send + Sync {
    fn list_chats(&self) -> Result<Vec<Chat>, String>;
    fn list_contacts(&self) -> Result<Vec<Contact>, String>;
    fn get_messages(&self, chat_id: u64) -> Result<Vec<Message>, String>;
    fn send_message(
        &self,
        chat_id: u64,
        text: String,
        kind: Option<String>,
        meta: Option<String>,
        reply_to_id: Option<u64>,
    ) -> Result<Message, String>;
    fn edit_message(&self, chat_id: u64, message_id: u64, new_text: String) -> Result<Message, String>;
    fn delete_message(&self, chat_id: u64, message_id: u64) -> Result<(), String>;
    fn toggle_reaction(&self, chat_id: u64, message_id: u64, emoji: String) -> Result<Message, String>;
    fn mark_read(&self, chat_id: u64) -> Result<Chat, String>;
    fn toggle_pin(&self, chat_id: u64) -> Result<Chat, String>;
    fn toggle_mute(&self, chat_id: u64) -> Result<Chat, String>;
    fn pin_message(&self, chat_id: u64, message_id: u64) -> Result<Chat, String>;
    fn search_messages(&self, query: String) -> Result<Vec<SearchResult>, String>;
    fn get_settings(&self) -> Result<AppSettings, String>;
    fn update_settings(&self, settings: AppSettings) -> Result<AppSettings, String>;
    fn runtime_info(&self) -> RuntimeInfo;
}

struct MockState {
    chats: Vec<Chat>,
    contacts: Vec<Contact>,
    messages: HashMap<u64, Vec<Message>>,
    settings: AppSettings,
    next_message_id: u64,
}

pub struct MockTelegramClient {
    state: Mutex<MockState>,
}

impl MockTelegramClient {
    pub fn new() -> Self {
        Self {
            state: Mutex::new(seed_state()),
        }
    }
}

impl TelegramBackend for MockTelegramClient {
    fn list_chats(&self) -> Result<Vec<Chat>, String> {
        let state = self.state.lock().map_err(|_| "lock poisoned".to_string())?;
        let mut chats = state.chats.clone();
        chats.sort_by(|a, b| b.pinned.cmp(&a.pinned));
        Ok(chats)
    }

    fn list_contacts(&self) -> Result<Vec<Contact>, String> {
        let state = self.state.lock().map_err(|_| "lock poisoned".to_string())?;
        Ok(state.contacts.clone())
    }

    fn get_messages(&self, chat_id: u64) -> Result<Vec<Message>, String> {
        let state = self.state.lock().map_err(|_| "lock poisoned".to_string())?;
        Ok(state.messages.get(&chat_id).cloned().unwrap_or_default())
    }

    fn send_message(
        &self,
        chat_id: u64,
        text: String,
        kind: Option<String>,
        meta: Option<String>,
        reply_to_id: Option<u64>,
    ) -> Result<Message, String> {
        let trimmed = text.trim().to_string();
        if trimmed.is_empty() && kind.as_deref().unwrap_or("text") == "text" {
            return Err("Сообщение не может быть пустым".to_string());
        }

        let mut state = self.state.lock().map_err(|_| "lock poisoned".to_string())?;
        let id = state.next_message_id;
        state.next_message_id += 1;

        let reply_to = reply_to_id.and_then(|rid| {
            state
                .messages
                .get(&chat_id)
                .and_then(|list| list.iter().find(|m| m.id == rid))
                .map(|m| ReplyPreview {
                    message_id: m.id,
                    sender: m.sender_name.clone(),
                    text: m.text.clone(),
                })
        });

        let msg_kind = kind.unwrap_or_else(|| "text".to_string());
        let msg = Message {
            id,
            chat_id,
            sender_name: "Вы".to_string(),
            text: trimmed.clone(),
            timestamp: current_hhmm(),
            outgoing: true,
            read: false,
            edited: false,
            kind: msg_kind.clone(),
            meta,
            reply_to,
            reactions: Vec::new(),
        };

        state.messages.entry(chat_id).or_default().push(msg.clone());

        if let Some(chat) = state.chats.iter_mut().find(|c| c.id == chat_id) {
            chat.last_message = if msg_kind == "voice" {
                "Голосовое сообщение".to_string()
            } else if msg_kind == "file" {
                format!("Файл: {}", trimmed)
            } else {
                trimmed
            };
            chat.last_time = msg.timestamp.clone();
            chat.last_outgoing = true;
            chat.last_read = false;
            chat.draft.clear();
        }

        Ok(msg)
    }

    fn edit_message(&self, chat_id: u64, message_id: u64, new_text: String) -> Result<Message, String> {
        let trimmed = new_text.trim().to_string();
        if trimmed.is_empty() {
            return Err("Текст не может быть пустым".to_string());
        }
        let mut state = self.state.lock().map_err(|_| "lock poisoned".to_string())?;
        let list = state
            .messages
            .get_mut(&chat_id)
            .ok_or_else(|| "Чат не найден".to_string())?;
        let msg = list
            .iter_mut()
            .find(|m| m.id == message_id)
            .ok_or_else(|| "Сообщение не найдено".to_string())?;
        msg.text = trimmed.clone();
        msg.edited = true;
        let updated = msg.clone();
        if list.last().map(|m| m.id) == Some(message_id) {
            if let Some(chat) = state.chats.iter_mut().find(|c| c.id == chat_id) {
                chat.last_message = trimmed;
            }
        }
        Ok(updated)
    }

    fn delete_message(&self, chat_id: u64, message_id: u64) -> Result<(), String> {
        let mut state = self.state.lock().map_err(|_| "lock poisoned".to_string())?;
        if let Some(list) = state.messages.get_mut(&chat_id) {
            list.retain(|m| m.id != message_id);
            let last_preview = list.last().map(|m| (m.text.clone(), m.timestamp.clone(), m.outgoing, m.read));
            if let Some(chat) = state.chats.iter_mut().find(|c| c.id == chat_id) {
                if let Some((txt, time, out, read)) = last_preview {
                    chat.last_message = txt;
                    chat.last_time = time;
                    chat.last_outgoing = out;
                    chat.last_read = read;
                } else {
                    chat.last_message = "Нет сообщений".to_string();
                }
            }
        }
        Ok(())
    }

    fn toggle_reaction(&self, chat_id: u64, message_id: u64, emoji: String) -> Result<Message, String> {
        let mut state = self.state.lock().map_err(|_| "lock poisoned".to_string())?;
        let list = state
            .messages
            .get_mut(&chat_id)
            .ok_or_else(|| "Чат не найден".to_string())?;
        let msg = list
            .iter_mut()
            .find(|m| m.id == message_id)
            .ok_or_else(|| "Сообщение не найдено".to_string())?;

        if let Some(pos) = msg.reactions.iter().position(|r| r.emoji == emoji) {
            let rx = &mut msg.reactions[pos];
            if rx.me {
                rx.me = false;
                if rx.count <= 1 {
                    msg.reactions.remove(pos);
                } else {
                    rx.count -= 1;
                }
            } else {
                rx.me = true;
                rx.count += 1;
            }
        } else {
            msg.reactions.push(Reaction {
                emoji,
                count: 1,
                me: true,
            });
        }
        Ok(msg.clone())
    }

    fn mark_read(&self, chat_id: u64) -> Result<Chat, String> {
        let mut state = self.state.lock().map_err(|_| "lock poisoned".to_string())?;
        if let Some(list) = state.messages.get_mut(&chat_id) {
            for m in list.iter_mut() {
                m.read = true;
            }
        }
        let chat = state
            .chats
            .iter_mut()
            .find(|c| c.id == chat_id)
            .ok_or_else(|| "Чат не найден".to_string())?;
        chat.unread_count = 0;
        chat.last_read = true;
        Ok(chat.clone())
    }

    fn toggle_pin(&self, chat_id: u64) -> Result<Chat, String> {
        let mut state = self.state.lock().map_err(|_| "lock poisoned".to_string())?;
        let chat = state
            .chats
            .iter_mut()
            .find(|c| c.id == chat_id)
            .ok_or_else(|| "Чат не найден".to_string())?;
        chat.pinned = !chat.pinned;
        Ok(chat.clone())
    }

    fn toggle_mute(&self, chat_id: u64) -> Result<Chat, String> {
        let mut state = self.state.lock().map_err(|_| "lock poisoned".to_string())?;
        let chat = state
            .chats
            .iter_mut()
            .find(|c| c.id == chat_id)
            .ok_or_else(|| "Чат не найден".to_string())?;
        chat.muted = !chat.muted;
        Ok(chat.clone())
    }

    fn pin_message(&self, chat_id: u64, message_id: u64) -> Result<Chat, String> {
        let mut state = self.state.lock().map_err(|_| "lock poisoned".to_string())?;
        let text = state
            .messages
            .get(&chat_id)
            .and_then(|list| list.iter().find(|m| m.id == message_id))
            .map(|m| m.text.clone())
            .ok_or_else(|| "Сообщение не найдено".to_string())?;
        let chat = state
            .chats
            .iter_mut()
            .find(|c| c.id == chat_id)
            .ok_or_else(|| "Чат не найден".to_string())?;
        chat.pinned_message = Some(text);
        Ok(chat.clone())
    }

    fn search_messages(&self, query: String) -> Result<Vec<SearchResult>, String> {
        let q = query.trim().to_lowercase();
        if q.is_empty() {
            return Ok(Vec::new());
        }
        let state = self.state.lock().map_err(|_| "lock poisoned".to_string())?;
        let mut results = Vec::new();
        for chat in &state.chats {
            if let Some(list) = state.messages.get(&chat.id) {
                for m in list {
                    if m.text.to_lowercase().contains(&q) {
                        results.push(SearchResult {
                            chat_id: chat.id,
                            chat_title: chat.title.clone(),
                            message_id: m.id,
                            text: m.text.clone(),
                            timestamp: m.timestamp.clone(),
                        });
                    }
                }
            }
        }
        Ok(results)
    }

    fn get_settings(&self) -> Result<AppSettings, String> {
        let state = self.state.lock().map_err(|_| "lock poisoned".to_string())?;
        Ok(state.settings.clone())
    }

    fn update_settings(&self, settings: AppSettings) -> Result<AppSettings, String> {
        let mut state = self.state.lock().map_err(|_| "lock poisoned".to_string())?;
        state.settings = settings.clone();
        Ok(settings)
    }

    fn runtime_info(&self) -> RuntimeInfo {
        RuntimeInfo {
            engine: "Tauri v2 + Rust".to_string(),
            backend_mode: if cfg!(feature = "mtproto") {
                "MTProto (grammers-client 0.12)".to_string()
            } else {
                "Демо-данные (MockTelegramClient)".to_string()
            },
            mtproto_ready: true,
            has_embedded_keys: crate::auth::embedded_api_keys().is_some(),
            version: env!("CARGO_PKG_VERSION").to_string(),
            platform: std::env::consts::OS.to_string(),
        }
    }
}

fn current_hhmm() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let mins_total = (secs / 60) % (24 * 60);
    // Use UTC+2 as a friendly default when no tz crate is linked (keeps APK minimal)
    let mins_local = (mins_total + 120) % (24 * 60);
    format!("{:02}:{:02}", mins_local / 60, mins_local % 60)
}

fn msg(
    id: u64,
    chat_id: u64,
    sender: &str,
    text: &str,
    time: &str,
    outgoing: bool,
    read: bool,
    kind: &str,
    meta: Option<&str>,
    reactions: Vec<(&str, u32, bool)>,
) -> Message {
    Message {
        id,
        chat_id,
        sender_name: sender.to_string(),
        text: text.to_string(),
        timestamp: time.to_string(),
        outgoing,
        read,
        edited: false,
        kind: kind.to_string(),
        meta: meta.map(|s| s.to_string()),
        reply_to: None,
        reactions: reactions
            .into_iter()
            .map(|(e, c, me)| Reaction {
                emoji: e.to_string(),
                count: c,
                me,
            })
            .collect(),
    }
}

fn seed_state() -> MockState {
    let chats = vec![
        Chat {
            id: 1,
            title: "Избранное".into(),
            username: "@saved".into(),
            avatar_text: "★".into(),
            avatar_gradient: "linear-gradient(135deg, #0a84ff, #5e5ce6)".into(),
            folder: "personal".into(),
            online: true,
            verified: false,
            status_text: "облачное хранилище".into(),
            last_message: "Собрать APK с opt-level = \"z\" и strip = true".into(),
            last_time: "08:04".into(),
            last_outgoing: true,
            last_read: true,
            unread_count: 0,
            pinned: true,
            muted: false,
            draft: "".into(),
            pinned_message: Some("Заметки по архитектуре LiteGram (Rust + Liquid Glass)".into()),
            bio: "Ваши сохранённые сообщения, файлы и заметки.".into(),
            members_count: None,
        },
        Chat {
            id: 2,
            title: "Алина Морозова".into(),
            username: "@alina_ui".into(),
            avatar_text: "АМ".into(),
            avatar_gradient: "linear-gradient(135deg, #ff375f, #ff9f0a)".into(),
            folder: "personal".into(),
            online: true,
            verified: false,
            status_text: "в сети".into(),
            last_message: "Посмотри, как мягко едет пилюля на табах — прямо iOS 26!".into(),
            last_time: "08:11".into(),
            last_outgoing: false,
            last_read: false,
            unread_count: 2,
            pinned: true,
            muted: false,
            draft: "".into(),
            pinned_message: Some("Референс анимаций: transitions.dev".into()),
            bio: "Product & Motion Designer. Люблю liquid glass и 120 FPS.".into(),
            members_count: None,
        },
        Chat {
            id: 3,
            title: "Rust Mobile Club".into(),
            username: "@rust_mobile_ru".into(),
            avatar_text: "RM".into(),
            avatar_gradient: "linear-gradient(135deg, #ff6b35, #c84b31)".into(),
            folder: "groups".into(),
            online: false,
            verified: true,
            status_text: "1 428 участников, 94 в сети".into(),
            last_message: "grammers-client в pure Rust жрёт в разы меньше RAM, чем TDLib.".into(),
            last_time: "07:52".into(),
            last_outgoing: false,
            last_read: true,
            unread_count: 14,
            pinned: false,
            muted: false,
            draft: "".into(),
            pinned_message: Some("Гайд: оптимизация размера Tauri v2 APK под Android".into()),
            bio: "Обсуждаем Rust на Android/iOS, Tauri v2, MTProto и экономию батареи.".into(),
            members_count: Some(1428),
        },
        Chat {
            id: 4,
            title: "Дмитрий Соколов".into(),
            username: "@dsokolov".into(),
            avatar_text: "ДС".into(),
            avatar_gradient: "linear-gradient(135deg, #30d158, #00c7be)".into(),
            folder: "personal".into(),
            online: true,
            verified: false,
            status_text: "в сети".into(),
            last_message: "Голосовое сообщение · 0:18".into(),
            last_time: "Вчера".into(),
            last_outgoing: false,
            last_read: true,
            unread_count: 1,
            pinned: false,
            muted: false,
            draft: "".into(),
            pinned_message: None,
            bio: "Android & Embedded engineer.".into(),
            members_count: None,
        },
        Chat {
            id: 5,
            title: "Telegram Tips".into(),
            username: "@TelegramTips".into(),
            avatar_text: "TG".into(),
            avatar_gradient: "linear-gradient(135deg, #2aabee, #229ed9)".into(),
            folder: "channels".into(),
            online: false,
            verified: true,
            status_text: "4.8M подписчиков".into(),
            last_message: "Режим Eco Glass автоматически отключает тяжёлый blur на слабых устройствах.".into(),
            last_time: "Вчера".into(),
            last_outgoing: false,
            last_read: true,
            unread_count: 0,
            pinned: false,
            muted: true,
            draft: "".into(),
            pinned_message: None,
            bio: "Официальные советы и обновления экосистемы.".into(),
            members_count: Some(4800000),
        },
        Chat {
            id: 6,
            title: "Дизайн-ревью".into(),
            username: "@design_review".into(),
            avatar_text: "ДР".into(),
            avatar_gradient: "linear-gradient(135deg, #bf5af2, #5e5ce6)".into(),
            folder: "groups".into(),
            online: false,
            verified: false,
            status_text: "18 участников, 5 в сети".into(),
            last_message: "Добавили particle burst на двойной тап по сообщению!".into(),
            last_time: "Вт".into(),
            last_outgoing: true,
            last_read: true,
            unread_count: 0,
            pinned: false,
            muted: true,
            draft: "".into(),
            pinned_message: None,
            bio: "Ежедневные ревью интерфейсов и микровзаимодействий.".into(),
            members_count: Some(18),
        },
        Chat {
            id: 7,
            title: "LiteGram News".into(),
            username: "@litegram_app".into(),
            avatar_text: "LG".into(),
            avatar_gradient: "linear-gradient(135deg, #64d2ff, #0a84ff)".into(),
            folder: "channels".into(),
            online: false,
            verified: true,
            status_text: "12.4K подписчиков".into(),
            last_message: "Релиз 0.1.0: 0 JS-фреймворков, 27 анимаций из transitions.dev.".into(),
            last_time: "Пн".into(),
            last_outgoing: false,
            last_read: true,
            unread_count: 3,
            pinned: false,
            muted: false,
            draft: "".into(),
            pinned_message: Some("Дорожная карта: v0.2 — подключение живого MTProto (grammers)".into()),
            bio: "Новости самого лёгкого клиента Telegram на Rust.".into(),
            members_count: Some(12400),
        },
    ];

    let contacts = vec![
        Contact {
            id: 2,
            name: "Алина Морозова".into(),
            username: "@alina_ui".into(),
            avatar_text: "АМ".into(),
            avatar_gradient: "linear-gradient(135deg, #ff375f, #ff9f0a)".into(),
            online: true,
            last_seen: "в сети".into(),
            phone: "+7 999 •••-42-18".into(),
        },
        Contact {
            id: 4,
            name: "Дмитрий Соколов".into(),
            username: "@dsokolov".into(),
            avatar_text: "ДС".into(),
            avatar_gradient: "linear-gradient(135deg, #30d158, #00c7be)".into(),
            online: true,
            last_seen: "в сети".into(),
            phone: "+7 916 •••-11-05".into(),
        },
        Contact {
            id: 101,
            name: "Екатерина Волкова".into(),
            username: "@kate_rust".into(),
            avatar_text: "ЕВ".into(),
            avatar_gradient: "linear-gradient(135deg, #ffd60a, #ff9f0a)".into(),
            online: false,
            last_seen: "была 12 мин назад".into(),
            phone: "+7 903 •••-78-90".into(),
        },
        Contact {
            id: 102,
            name: "Максим Орлов".into(),
            username: "@morlov".into(),
            avatar_text: "МО".into(),
            avatar_gradient: "linear-gradient(135deg, #5e5ce6, #0a84ff)".into(),
            online: false,
            last_seen: "был 2 ч назад".into(),
            phone: "+7 925 •••-64-33".into(),
        },
    ];

    let mut messages = HashMap::new();
    messages.insert(
        1,
        vec![
            msg(1, 1, "Вы", "Цель проекта: сверхлёгкий Telegram-клиент на Rust, который летает даже на старом телефоне.", "07:58", true, true, "text", None, vec![("⚡", 1, true)]),
            msg(2, 1, "Вы", "Стек: Tauri v2 + чистый HTML/CSS/JS без React/Vite + 27 рецептов анимаций из transitions.dev.", "08:01", true, true, "text", None, vec![]),
            msg(3, 1, "Вы", "Собрать APK с opt-level = \"z\" и strip = true", "08:04", true, true, "text", None, vec![("👍", 1, true)]),
        ],
    );
    messages.insert(
        2,
        vec![
            msg(10, 2, "Алина Морозова", "Привет! Затестила новую сборку LiteGram на своём старом Android.", "08:05", false, true, "text", None, vec![]),
            msg(11, 2, "Вы", "О, супер! И как по ощущениям скорость и плавность?", "08:07", true, true, "text", None, vec![]),
            msg(12, 2, "Алина Морозова", "Очень легко открывается. А переключатель Eco Glass вообще спасает батарею!", "08:09", false, true, "text", None, vec![("🔥", 2, true)]),
            msg(13, 2, "Алина Морозова", "iOS 26 Liquid Glass Concept", "08:10", false, false, "media", Some("Макет · 120 FPS · 14 KB UI"), vec![("❤️", 1, false)]),
            msg(14, 2, "Алина Морозова", "Посмотри, как мягко едет пилюля на табах — прямо iOS 26!", "08:11", false, false, "text", None, vec![]),
        ],
    );
    messages.insert(
        3,
        vec![
            msg(20, 3, "Максим Орлов", "Кто-нибудь сравнивал вес APK на Tauri v2 с оригинальным Telegram-Android?", "07:35", false, true, "text", None, vec![]),
            msg(21, 3, "Екатерина Волкова", "Оригинал ~70–100 MB. Минимальный Tauri v2 с opt-level = \"z\" и strip легко укладывается в ~6–12 MB!", "07:41", false, true, "text", None, vec![("👍", 5, true), ("🚀", 3, false)]),
            msg(22, 3, "Дмитрий Соколов", "grammers-client в pure Rust жрёт в разы меньше RAM, чем TDLib.", "07:52", false, true, "text", None, vec![("🔥", 4, false)]),
        ],
    );
    messages.insert(
        4,
        vec![
            msg(30, 4, "Дмитрий Соколов", "Скинул заметки по профилю сборки под aarch64-linux-android.", "21:14", false, true, "text", None, vec![]),
            msg(31, 4, "Вы", "Принял, как раз готовлю ANDROID.md с командами.", "21:16", true, true, "text", None, vec![]),
            msg(32, 4, "Дмитрий Соколов", "Голосовое сообщение", "21:20", false, false, "voice", Some("0:18"), vec![]),
        ],
    );
    messages.insert(
        5,
        vec![
            msg(40, 5, "Telegram Tips", "Дважды нажмите на любое сообщение, чтобы быстро поставить реакцию с анимацией particle burst.", "15:10", false, true, "text", None, vec![("❤️", 18, true)]),
            msg(41, 5, "Telegram Tips", "Режим Eco Glass автоматически отключает тяжёлый blur на слабых устройствах.", "19:40", false, true, "text", None, vec![("⚡", 9, false)]),
        ],
    );
    messages.insert(
        6,
        vec![
            msg(50, 6, "Алина Морозова", "Давайте проверим overshoot на тогглах в настройках и spring на `+` меню.", "Вт 14:22", false, true, "text", None, vec![]),
            msg(51, 6, "Вы", "Добавили particle burst на двойной тап по сообщению!", "Вт 14:30", true, true, "text", None, vec![("✨", 3, true)]),
        ],
    );
    messages.insert(
        7,
        vec![
            msg(60, 7, "LiteGram News", "LiteGram — эксперимент по созданию максимально лёгкого Telegram-клиента на Rust.", "Пн 10:00", false, true, "text", None, vec![("🦀", 12, true)]),
            msg(61, 7, "LiteGram News", "Релиз 0.1.0: 0 JS-фреймворков, 27 анимаций из transitions.dev.", "Пн 10:02", false, true, "text", None, vec![("🔥", 7, true)]),
        ],
    );

    MockState {
        chats,
        contacts,
        messages,
        settings: AppSettings::default(),
        next_message_id: 1000,
    }
}
