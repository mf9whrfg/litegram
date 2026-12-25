/*
 * LiteGram API bridge:
 * Automatically uses Tauri v2 Rust backend when running inside the app,
 * or falls back cleanly to an in-memory mock when previewed directly in a browser.
 */
(function () {
  const hasTauri = Boolean(window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke);

  function nowHHMM() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  // Fallback browser store mirroring src-tauri/src/telegram.rs
  const mock = {
    nextId: 1000,
    settings: {
      theme: "dark",
      glassMode: "high",
      reducedMotion: false,
      notifications: true,
      dataSaver: false,
      autoDownloadMedia: true,
      sendOnEnter: true,
      fontSize: 15,
      passcodeLock: false,
      twoStepAuth: true,
    },
    chats: [
      {
        id: 1, title: "Избранное", username: "@saved", avatarText: "★",
        avatarGradient: "linear-gradient(135deg, #0a84ff, #5e5ce6)",
        folder: "personal", online: true, verified: false, statusText: "облачное хранилище",
        lastMessage: "Собрать APK с opt-level = \"z\" и strip = true", lastTime: "08:04",
        lastOutgoing: true, lastRead: true, unreadCount: 0, pinned: true, muted: false, draft: "",
        pinnedMessage: "Заметки по архитектуре LiteGram (Rust + Liquid Glass)",
        bio: "Ваши сохранённые сообщения, файлы и заметки.", membersCount: null,
      },
      {
        id: 2, title: "Алина Морозова", username: "@alina_ui", avatarText: "АМ",
        avatarGradient: "linear-gradient(135deg, #ff375f, #ff9f0a)",
        folder: "personal", online: true, verified: false, statusText: "в сети",
        lastMessage: "Посмотри, как мягко едет пилюля на табах — прямо iOS 26!", lastTime: "08:11",
        lastOutgoing: false, lastRead: false, unreadCount: 2, pinned: true, muted: false, draft: "",
        pinnedMessage: "Референс анимаций: transitions.dev",
        bio: "Product & Motion Designer. Люблю liquid glass и 120 FPS.", membersCount: null,
      },
      {
        id: 3, title: "Rust Mobile Club", username: "@rust_mobile_ru", avatarText: "RM",
        avatarGradient: "linear-gradient(135deg, #ff6b35, #c84b31)",
        folder: "groups", online: false, verified: true, statusText: "1 428 участников, 94 в сети",
        lastMessage: "grammers-client в pure Rust жрёт в разы меньше RAM, чем TDLib.", lastTime: "07:52",
        lastOutgoing: false, lastRead: true, unreadCount: 14, pinned: false, muted: false, draft: "",
        pinnedMessage: "Гайд: оптимизация размера Tauri v2 APK под Android",
        bio: "Обсуждаем Rust на Android/iOS, Tauri v2, MTProto и экономию батареи.", membersCount: 1428,
      },
      {
        id: 4, title: "Дмитрий Соколов", username: "@dsokolov", avatarText: "ДС",
        avatarGradient: "linear-gradient(135deg, #30d158, #00c7be)",
        folder: "personal", online: true, verified: false, statusText: "в сети",
        lastMessage: "Голосовое сообщение · 0:18", lastTime: "Вчера",
        lastOutgoing: false, lastRead: true, unreadCount: 1, pinned: false, muted: false, draft: "",
        pinnedMessage: null, bio: "Android & Embedded engineer.", membersCount: null,
      },
      {
        id: 5, title: "Telegram Tips", username: "@TelegramTips", avatarText: "TG",
        avatarGradient: "linear-gradient(135deg, #2aabee, #229ed9)",
        folder: "channels", online: false, verified: true, statusText: "4.8M подписчиков",
        lastMessage: "Режим Eco Glass автоматически отключает тяжёлый blur на слабых устройствах.", lastTime: "Вчера",
        lastOutgoing: false, lastRead: true, unreadCount: 0, pinned: false, muted: true, draft: "",
        pinnedMessage: null, bio: "Официальные советы и обновления экосистемы.", membersCount: 4800000,
      },
      {
        id: 6, title: "Дизайн-ревью", username: "@design_review", avatarText: "ДР",
        avatarGradient: "linear-gradient(135deg, #bf5af2, #5e5ce6)",
        folder: "groups", online: false, verified: false, statusText: "18 участников, 5 в сети",
        lastMessage: "Добавили particle burst на двойной тап по сообщению!", lastTime: "Вт",
        lastOutgoing: true, lastRead: true, unreadCount: 0, pinned: false, muted: true, draft: "",
        pinnedMessage: null, bio: "Ежедневные ревью интерфейсов и микровзаимодействий.", membersCount: 18,
      },
      {
        id: 7, title: "LiteGram News", username: "@litegram_app", avatarText: "LG",
        avatarGradient: "linear-gradient(135deg, #64d2ff, #0a84ff)",
        folder: "channels", online: false, verified: true, statusText: "12.4K подписчиков",
        lastMessage: "Релиз 0.1.0: 0 JS-фреймворков, 27 анимаций из transitions.dev.", lastTime: "Пн",
        lastOutgoing: false, lastRead: true, unreadCount: 3, pinned: false, muted: false, draft: "",
        pinnedMessage: "Дорожная карта: v0.2 — подключение живого MTProto (grammers)",
        bio: "Новости самого лёгкого клиента Telegram на Rust.", membersCount: 12400,
      },
    ],
    contacts: [
      { id: 2, name: "Алина Морозова", username: "@alina_ui", avatarText: "АМ", avatarGradient: "linear-gradient(135deg, #ff375f, #ff9f0a)", online: true, lastSeen: "в сети", phone: "+7 999 •••-42-18" },
      { id: 4, name: "Дмитрий Соколов", username: "@dsokolov", avatarText: "ДС", avatarGradient: "linear-gradient(135deg, #30d158, #00c7be)", online: true, lastSeen: "в сети", phone: "+7 916 •••-11-05" },
      { id: 101, name: "Екатерина Волкова", username: "@kate_rust", avatarText: "ЕВ", avatarGradient: "linear-gradient(135deg, #ffd60a, #ff9f0a)", online: false, lastSeen: "была 12 мин назад", phone: "+7 903 •••-78-90" },
      { id: 102, name: "Максим Орлов", username: "@morlov", avatarText: "МО", avatarGradient: "linear-gradient(135deg, #5e5ce6, #0a84ff)", online: false, lastSeen: "был 2 ч назад", phone: "+7 925 •••-64-33" },
    ],
    messages: {
      1: [
        { id: 1, chatId: 1, senderName: "Вы", text: "Цель проекта: сверхлёгкий Telegram-клиент на Rust, который летает даже на старом телефоне.", timestamp: "07:58", outgoing: true, read: true, edited: false, kind: "text", meta: null, replyTo: null, reactions: [{ emoji: "⚡", count: 1, me: true }] },
        { id: 2, chatId: 1, senderName: "Вы", text: "Стек: Tauri v2 + чистый HTML/CSS/JS без React/Vite + 27 рецептов анимаций из transitions.dev.", timestamp: "08:01", outgoing: true, read: true, edited: false, kind: "text", meta: null, replyTo: null, reactions: [] },
        { id: 3, chatId: 1, senderName: "Вы", text: "Собрать APK с opt-level = \"z\" и strip = true", timestamp: "08:04", outgoing: true, read: true, edited: false, kind: "text", meta: null, replyTo: null, reactions: [{ emoji: "👍", count: 1, me: true }] },
      ],
      2: [
        { id: 10, chatId: 2, senderName: "Алина Морозова", text: "Привет! Затестила новую сборку LiteGram на своём старом Android.", timestamp: "08:05", outgoing: false, read: true, edited: false, kind: "text", meta: null, replyTo: null, reactions: [] },
        { id: 11, chatId: 2, senderName: "Вы", text: "О, супер! И как по ощущениям скорость и плавность?", timestamp: "08:07", outgoing: true, read: true, edited: false, kind: "text", meta: null, replyTo: null, reactions: [] },
        { id: 12, chatId: 2, senderName: "Алина Морозова", text: "Очень легко открывается. А переключатель Eco Glass вообще спасает батарею!", timestamp: "08:09", outgoing: false, read: true, edited: false, kind: "text", meta: null, replyTo: null, reactions: [{ emoji: "🔥", count: 2, me: true }] },
        { id: 13, chatId: 2, senderName: "Алина Морозова", text: "iOS 26 Liquid Glass Concept", timestamp: "08:10", outgoing: false, read: false, edited: false, kind: "media", meta: "Макет · 120 FPS · 14 KB UI", replyTo: null, reactions: [{ emoji: "❤️", count: 1, me: false }] },
        { id: 14, chatId: 2, senderName: "Алина Морозова", text: "Посмотри, как мягко едет пилюля на табах — прямо iOS 26!", timestamp: "08:11", outgoing: false, read: false, edited: false, kind: "text", meta: null, replyTo: null, reactions: [] },
      ],
      3: [
        { id: 20, chatId: 3, senderName: "Максим Орлов", text: "Кто-нибудь сравнивал вес APK на Tauri v2 с оригинальным Telegram-Android?", timestamp: "07:35", outgoing: false, read: true, edited: false, kind: "text", meta: null, replyTo: null, reactions: [] },
        { id: 21, chatId: 3, senderName: "Екатерина Волкова", text: "Оригинал ~70–100 MB. Минимальный Tauri v2 с opt-level = \"z\" и strip легко укладывается в ~6–12 MB!", timestamp: "07:41", outgoing: false, read: true, edited: false, kind: "text", meta: null, replyTo: null, reactions: [{ emoji: "👍", count: 5, me: true }, { emoji: "🚀", count: 3, me: false }] },
        { id: 22, chatId: 3, senderName: "Дмитрий Соколов", text: "grammers-client в pure Rust жрёт в разы меньше RAM, чем TDLib.", timestamp: "07:52", outgoing: false, read: true, edited: false, kind: "text", meta: null, replyTo: null, reactions: [{ emoji: "🔥", count: 4, me: false }] },
      ],
      4: [
        { id: 30, chatId: 4, senderName: "Дмитрий Соколов", text: "Скинул заметки по профилю сборки под aarch64-linux-android.", timestamp: "21:14", outgoing: false, read: true, edited: false, kind: "text", meta: null, replyTo: null, reactions: [] },
        { id: 31, chatId: 4, senderName: "Вы", text: "Принял, как раз готовлю ANDROID.md с командами.", timestamp: "21:16", outgoing: true, read: true, edited: false, kind: "text", meta: null, replyTo: null, reactions: [] },
        { id: 32, chatId: 4, senderName: "Дмитрий Соколов", text: "Голосовое сообщение", timestamp: "21:20", outgoing: false, read: false, edited: false, kind: "voice", meta: "0:18", replyTo: null, reactions: [] },
      ],
      5: [
        { id: 40, chatId: 5, senderName: "Telegram Tips", text: "Дважды нажмите на любое сообщение, чтобы быстро поставить реакцию с анимацией particle burst.", timestamp: "15:10", outgoing: false, read: true, edited: false, kind: "text", meta: null, replyTo: null, reactions: [{ emoji: "❤️", count: 18, me: true }] },
        { id: 41, chatId: 5, senderName: "Telegram Tips", text: "Режим Eco Glass автоматически отключает тяжёлый blur на слабых устройствах.", timestamp: "19:40", outgoing: false, read: true, edited: false, kind: "text", meta: null, replyTo: null, reactions: [{ emoji: "⚡", count: 9, me: false }] },
      ],
      6: [
        { id: 50, chatId: 6, senderName: "Алина Морозова", text: "Давайте проверим overshoot на тогглах в настройках и spring на `+` меню.", timestamp: "Вт 14:22", outgoing: false, read: true, edited: false, kind: "text", meta: null, replyTo: null, reactions: [] },
        { id: 51, chatId: 6, senderName: "Вы", text: "Добавили particle burst на двойной тап по сообщению!", timestamp: "Вт 14:30", outgoing: true, read: true, edited: false, kind: "text", meta: null, replyTo: null, reactions: [{ emoji: "✨", count: 3, me: true }] },
      ],
      7: [
        { id: 60, chatId: 7, senderName: "LiteGram News", text: "LiteGram — эксперимент по созданию максимально лёгкого Telegram-клиента на Rust.", timestamp: "Пн 10:00", outgoing: false, read: true, edited: false, kind: "text", meta: null, replyTo: null, reactions: [{ emoji: "🦀", count: 12, me: true }] },
        { id: 61, chatId: 7, senderName: "LiteGram News", text: "Релиз 0.1.0: 0 JS-фреймворков, 27 анимаций из transitions.dev.", timestamp: "Пн 10:02", outgoing: false, read: true, edited: false, kind: "text", meta: null, replyTo: null, reactions: [{ emoji: "🔥", count: 7, me: true }] },
      ],
    },
  };

  async function call(cmd, args = {}) {
    if (hasTauri) {
      return window.__TAURI__.core.invoke(cmd, args);
    }
    switch (cmd) {
      case "list_chats":
        return [...mock.chats].sort((a, b) => Number(b.pinned) - Number(a.pinned)).map((c) => ({ ...c }));
      case "list_contacts":
        return mock.contacts.map((c) => ({ ...c }));
      case "get_messages":
        return (mock.messages[args.chatId] || []).map((m) => ({ ...m, reactions: m.reactions.map((r) => ({ ...r })) }));
      case "send_message": {
        const kind = args.kind || "text";
        const text = (args.text || "").trim();
        if (!text && kind === "text") throw new Error("Сообщение не может быть пустым");
        const list = (mock.messages[args.chatId] ||= []);
        const replySrc = args.replyToId ? list.find((m) => m.id === args.replyToId) : null;
        const msg = {
          id: mock.nextId++,
          chatId: args.chatId,
          senderName: "Вы",
          text,
          timestamp: nowHHMM(),
          outgoing: true,
          read: false,
          edited: false,
          kind,
          meta: args.meta || null,
          replyTo: replySrc ? { messageId: replySrc.id, sender: replySrc.senderName, text: replySrc.text } : null,
          reactions: [],
        };
        list.push(msg);
        const chat = mock.chats.find((c) => c.id === args.chatId);
        if (chat) {
          chat.lastMessage = kind === "voice" ? "Голосовое сообщение" : kind === "file" ? `Файл: ${text}` : text;
          chat.lastTime = msg.timestamp;
          chat.lastOutgoing = true;
          chat.lastRead = false;
        }
        return { ...msg };
      }
      case "edit_message": {
        const list = mock.messages[args.chatId] || [];
        const m = list.find((x) => x.id === args.messageId);
        if (!m) throw new Error("Сообщение не найдено");
        m.text = args.newText.trim();
        m.edited = true;
        if (list[list.length - 1]?.id === m.id) {
          const chat = mock.chats.find((c) => c.id === args.chatId);
          if (chat) chat.lastMessage = m.text;
        }
        return { ...m };
      }
      case "delete_message": {
        const list = mock.messages[args.chatId] || [];
        mock.messages[args.chatId] = list.filter((x) => x.id !== args.messageId);
        const last = mock.messages[args.chatId].at(-1);
        const chat = mock.chats.find((c) => c.id === args.chatId);
        if (chat) chat.lastMessage = last ? last.text : "Нет сообщений";
        return null;
      }
      case "toggle_reaction": {
        const list = mock.messages[args.chatId] || [];
        const m = list.find((x) => x.id === args.messageId);
        if (!m) throw new Error("Сообщение не найдено");
        const rx = m.reactions.find((r) => r.emoji === args.emoji);
        if (rx) {
          if (rx.me) {
            rx.me = false;
            rx.count -= 1;
            if (rx.count <= 0) m.reactions = m.reactions.filter((r) => r !== rx);
          } else {
            rx.me = true;
            rx.count += 1;
          }
        } else {
          m.reactions.push({ emoji: args.emoji, count: 1, me: true });
        }
        return { ...m, reactions: m.reactions.map((r) => ({ ...r })) };
      }
      case "mark_read": {
        (mock.messages[args.chatId] || []).forEach((m) => (m.read = true));
        const chat = mock.chats.find((c) => c.id === args.chatId);
        if (chat) {
          chat.unreadCount = 0;
          chat.lastRead = true;
        }
        return { ...chat };
      }
      case "toggle_pin": {
        const chat = mock.chats.find((c) => c.id === args.chatId);
        chat.pinned = !chat.pinned;
        return { ...chat };
      }
      case "toggle_mute": {
        const chat = mock.chats.find((c) => c.id === args.chatId);
        chat.muted = !chat.muted;
        return { ...chat };
      }
      case "pin_message": {
        const chat = mock.chats.find((c) => c.id === args.chatId);
        const m = (mock.messages[args.chatId] || []).find((x) => x.id === args.messageId);
        if (chat && m) chat.pinnedMessage = m.text;
        return { ...chat };
      }
      case "get_settings":
        return { ...mock.settings };
      case "update_settings":
        mock.settings = { ...args.settings };
        return { ...mock.settings };
      case "runtime_info":
        return {
          engine: hasTauri ? "Tauri v2 + Rust" : "Web Preview (mock)",
          backendMode: "Демо-данные (MockTelegramClient)",
          mtprotoReady: true,
          hasEmbeddedKeys: false,
          version: "0.1.0",
          platform: "browser",
        };
      case "auth_status": {
        let saved = null;
        try { saved = JSON.parse(localStorage.getItem("litegram:session") || "null"); } catch {}
        return {
          authorized: Boolean(saved),
          mode: saved ? (saved.isDemo ? "demo" : "mtproto") : "none",
          hasEmbeddedKeys: false,
          mtprotoCompiled: false,
          user: saved,
        };
      }
      case "auth_request_code": {
        const raw = String(args.phone || "").trim();
        const cleaned = raw.replace(/[^\d+]/g, "");
        if (cleaned.length < 8) throw new Error("Введите корректный номер телефона");
        mock.pendingPhone = raw;
        return {
          state: "code_required",
          message: "Демо-режим: введите 12345 (или 54321 для теста 2FA)",
        };
      }
      case "auth_verify_code": {
        const digits = String(args.code || "").replace(/\D/g, "");
        if (digits.length < 5) throw new Error("Введите 5-значный код");
        if (digits === "00000") throw new Error("Неверный код подтверждения");
        if (digits === "54321") {
          return {
            state: "password_required",
            hint: "Демо-режим: любой непустой пароль",
            message: "На аккаунте включена двухэтапная проверка",
          };
        }
        const user = {
          id: 10001,
          name: "Пользователь Telegram",
          username: "@telegram_user",
          phone: mock.pendingPhone || "+7 999 123-45-67",
          avatarText: "ПТ",
          isDemo: true,
        };
        try { localStorage.setItem("litegram:session", JSON.stringify(user)); } catch {}
        return { state: "authorized", user };
      }
      case "auth_verify_password": {
        if (!String(args.password || "").trim()) throw new Error("Введите облачный пароль");
        const user = {
          id: 10001,
          name: "Пользователь Telegram",
          username: "@telegram_user",
          phone: mock.pendingPhone || "+7 999 123-45-67",
          avatarText: "ПТ",
          isDemo: true,
        };
        try { localStorage.setItem("litegram:session", JSON.stringify(user)); } catch {}
        return { state: "authorized", user };
      }
      case "auth_start_qr":
        return {
          state: "qr_pending",
          qrUrl: `tg://login?token=litegram-${Date.now()}`,
          message: "Отсканируйте QR в Telegram на телефоне",
        };
      case "auth_enter_demo": {
        const user = {
          id: 0,
          name: "LiteGram Demo",
          username: "@litegram_rust",
          phone: "Демо-режим",
          avatarText: "LG",
          isDemo: true,
        };
        try { localStorage.setItem("litegram:session", JSON.stringify(user)); } catch {}
        return { state: "authorized", user };
      }
      case "auth_logout":
        try { localStorage.removeItem("litegram:session"); } catch {}
        mock.pendingPhone = null;
        return null;
      default:
        return null;
    }
  }

  window.LiteGramAPI = { call, hasTauri };
})();
