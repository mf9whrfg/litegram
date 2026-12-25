/*
 * LiteGram Application Controller
 * Zero frameworks, minimal allocations, tuned for low-end Android phones & desktop.
 */
(function () {
  const api = window.LiteGramAPI.call;
  const T = window.Transitions;

  const state = {
    chats: [],
    contacts: [],
    messages: [],
    activeChatId: null,
    folder: "all",
    nav: "chats",
    contactFilter: "all",
    searchQuery: "",
    inChatQuery: "",
    replyTo: null,
    editingMsgId: null,
    ctxTargetMsg: null,
    ctxMode: null,
    recording: false,
    recordingTimer: null,
    settings: null,
    runtime: null,
    currentUser: null,
    lastTap: { id: 0, time: 0 },
    voicePlayingId: null,
    voiceTimer: null,
  };

  const els = {};
  const $ = (id) => document.getElementById(id);

  function cacheEls() {
    [
      "appShell", "sidebarTitle", "themeBtn", "themeIconSwap", "mtprotoBtn",
      "searchBox", "searchInput", "searchMirror", "searchGlow", "searchClearBtn",
      "viewChats", "viewContacts", "viewSettings",
      "folderTabs", "folderPill", "chatSkel", "chatList",
      "contactChips", "contactList", "settingsList",
      "bottomNav", "bottomNavPill", "navUnreadBadge", "navUnreadCount",
      "backBtn", "chatHeaderPill", "headerAvatar", "headerTitle", "headerStatus", "headerStatusSwap",
      "inChatSearchBtn", "chatMenuBtn", "pinnedBanner", "pinnedBannerText", "closeBannerBtn",
      "inChatSearchPanel", "inChatSearchInput", "closeInChatSearchBtn",
      "messagesScroll", "replyBar", "replyBarTitle", "replyBarText", "cancelReplyBtn",
      "attachMorph", "attachToggleBtn", "composerPill", "composerInput", "quickEmojiBtn", "sendBtn", "sendIconSwap",
      "ctxMenu", "infoSheet", "sheetOverlay", "sheetPanel", "sheetHandle", "sheetContent",
      "modalBackdrop", "modalCard", "modalTitle", "modalBody", "modalActions",
    ].forEach((id) => (els[id] = $(id)));
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function doubleCheckSvg(read) {
    const color = read ? "#64d2ff" : "rgba(255,255,255,0.68)";
    return `<svg width="15" height="11" viewBox="0 0 18 12" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 6.5 5 10l6.5-8"/><path d="M6.5 6.5 10 10l6.5-8"/></svg>`;
  }

  function applySettings(s) {
    state.settings = s;
    document.documentElement.dataset.theme = s.theme;
    document.documentElement.dataset.glass = s.glassMode;
    document.documentElement.dataset.reducedMotion = String(Boolean(s.reducedMotion));
    document.documentElement.style.setProperty("--msg-font-size", `${s.fontSize}px`);
    els.themeIconSwap.dataset.state = s.theme === "dark" ? "a" : "b";
  }

  async function saveSettings(patch) {
    const next = { ...state.settings, ...patch };
    applySettings(next);
    await api("update_settings", { settings: next });
  }

  function activeChat() {
    return state.chats.find((c) => c.id === state.activeChatId) || null;
  }

  function updateTotalUnreadBadge() {
    const total = state.chats.reduce((sum, c) => sum + (c.muted ? 0 : c.unreadCount), 0);
    els.navUnreadBadge.dataset.open = total > 0 ? "true" : "false";
    if (total > 0) T.setAnimatedNumber(els.navUnreadCount, total > 99 ? "99+" : total);
  }

  function renderChats() {
    const q = state.searchQuery.trim().toLowerCase();
    const filtered = state.chats.filter((c) => {
      if (state.folder !== "all" && c.folder !== state.folder) return false;
      if (!q) return true;
      return c.title.toLowerCase().includes(q) || c.lastMessage.toLowerCase().includes(q) || c.username.toLowerCase().includes(q);
    });

    if (!filtered.length) {
      els.chatList.innerHTML = `<div class="empty-state" style="padding:48px 18px;"><div class="empty-pill glass">Ничего не найдено</div></div>`;
      return;
    }

    els.chatList.innerHTML = filtered
      .map((c) => {
        const active = c.id === state.activeChatId ? "is-active" : "";
        const verified = c.verified
          ? `<span class="verified-icon" title="Подтверждён"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 9.2 4.3 5.6 4.7 4.7 8.2 2 10.7l1.2 3.4-.3 3.6 3.5 1.1 2.2 2.9 3.4-.9 3.4.9 2.2-2.9 3.5-1.1-.3-3.6 1.2-3.4-2.7-2.5-.9-3.5-3.6-.4L12 2Zm-1.1 14-3.6-3.6 1.4-1.4 2.2 2.2 4.8-4.8 1.4 1.4-6.2 6.2Z"/></svg></span>`
          : "";
        const muted = c.muted
          ? `<span class="muted-icon"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m11 5-4 4H4v6h3l4 4V5ZM22 9l-6 6m0-6 6 6"/></svg></span>`
          : "";
        const pin = c.pinned
          ? `<span class="pin-icon"><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M16 3v2l-1 1v5l3 3v2h-5v5l-1 1-1-1v-5H6v-2l3-3V6L8 5V3h8Z"/></svg></span>`
          : "";
        const unread = c.unreadCount > 0
          ? `<span class="unread-pill ${c.muted ? "is-muted" : ""}">${c.unreadCount}</span>`
          : "";
        const ticks = c.lastOutgoing ? doubleCheckSvg(c.lastRead) : "";
        return `
          <button class="chat-item t-press ${active}" data-chat-id="${c.id}">
            <div class="avatar" style="background:${c.avatarGradient}">
              ${esc(c.avatarText)}
              ${c.online ? `<span class="online-dot"></span>` : ""}
            </div>
            <div class="chat-meta">
              <div class="chat-top">
                <div class="chat-name-row">
                  <span class="chat-name">${esc(c.title)}</span>${verified}${muted}
                </div>
                <span class="chat-time">${ticks}${esc(c.lastTime)}</span>
              </div>
              <div class="chat-bottom">
                <span class="chat-preview">${esc(c.lastMessage)}</span>
                <div class="chat-indicators">${pin}${unread}</div>
              </div>
            </div>
          </button>`;
      })
      .join("");
  }

  function renderContacts() {
    const q = state.searchQuery.trim().toLowerCase();
    const list = state.contacts.filter((c) => {
      if (state.contactFilter === "online" && !c.online) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.username.toLowerCase().includes(q);
    });
    if (!list.length) {
      els.contactList.innerHTML = `<div class="empty-state" style="padding:48px 18px;"><div class="empty-pill glass">Нет контактов</div></div>`;
      return;
    }
    els.contactList.innerHTML = list
      .map(
        (c) => `
      <button class="chat-item t-press" data-contact-id="${c.id}">
        <div class="avatar" style="background:${c.avatarGradient}">
          ${esc(c.avatarText)}
          ${c.online ? `<span class="online-dot"></span>` : ""}
        </div>
        <div class="chat-meta">
          <div class="chat-top">
            <span class="chat-name">${esc(c.name)}</span>
            <span class="chat-time">${esc(c.username)}</span>
          </div>
          <div class="chat-bottom">
            <span class="chat-preview" style="${c.online ? "color:var(--online)" : ""}">${esc(c.lastSeen)}</span>
            <span class="chat-time">${esc(c.phone)}</span>
          </div>
        </div>
      </button>`
      )
      .join("");
  }

  function renderSettings() {
    const s = state.settings;
    const rt = state.runtime || { engine: "Web Preview", version: "0.1.0" };
    const toggle = (key, on) => `
      <button class="t-toggle ${on ? "is-init" : ""}" role="switch" aria-checked="${on}" data-setting="${key}" data-on="${on}">
        <span class="t-toggle-thumb"></span>
      </button>`;

    const u = state.currentUser || { name: "LiteGram User", username: "@litegram_rust", phone: "", avatarText: "LG" };
    els.settingsList.innerHTML = `
      <div class="settings-profile-card glass">
        <div class="avatar avatar--lg" style="background:linear-gradient(135deg,#0a84ff,#5e5ce6)">${esc(u.avatarText || "LG")}</div>
        <div style="min-width:0;flex:1;">
          <div style="font-size:17px;font-weight:700;letter-spacing:-0.02em;">${esc(u.name)}</div>
          <div style="font-size:13px;color:var(--text-secondary);">${esc(u.phone || u.username)}</div>
          <div class="eco-stat" style="margin-top:3px;">${esc(rt.engine)} · v${esc(rt.version)}</div>
        </div>
      </div>

      <div class="eco-badge-card glass">
        <div>
          <div style="font-weight:650;">Ультралёгкий профиль</div>
          <div style="font-size:11.5px;color:var(--text-secondary);">0 JS-фреймворков · 27 анимаций transitions.dev</div>
        </div>
        <span class="eco-stat">Eco Ready</span>
      </div>

      <!-- 21-accordion: Liquid Glass & Appearance -->
      <div class="settings-group glass t-acc" data-open="true">
        <button class="acc-header t-press" data-acc-toggle>
          <span class="acc-header-left"><span class="acc-icon" style="background:linear-gradient(135deg,#0a84ff,#5ac8fa)">✦</span>Liquid Glass iOS 26</span>
          <span class="t-acc-chevron"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m4 6 4 4 4-4"/></svg></span>
        </button>
        <div class="t-acc-panel">
          <div class="t-acc-panel-inner">
            <div class="settings-row">
              <div class="settings-row-label"><span>Качество стекла</span><span class="settings-row-sub">Eco отключает blur для слабых телефонов</span></div>
              <div class="seg-pills">
                <button class="seg-pill t-press ${s.glassMode === "high" ? "is-active" : ""}" data-glass-btn="high">Max</button>
                <button class="seg-pill t-press ${s.glassMode === "balanced" ? "is-active" : ""}" data-glass-btn="balanced">Mid</button>
                <button class="seg-pill t-press ${s.glassMode === "eco" ? "is-active" : ""}" data-glass-btn="eco">Eco</button>
              </div>
            </div>
            <div class="settings-row">
              <div class="settings-row-label"><span>Тёмная тема</span><span class="settings-row-sub">Глубокий неоновый фон под стеклом</span></div>
              ${toggle("darkTheme", s.theme === "dark")}
            </div>
            <div class="settings-row">
              <div class="settings-row-label"><span>Меньше анимаций</span><span class="settings-row-sub">prefers-reduced-motion</span></div>
              ${toggle("reducedMotion", s.reducedMotion)}
            </div>
            <div class="settings-row">
              <div class="settings-row-label"><span>Размер текста</span><span class="settings-row-sub" id="fontSizeVal">${s.fontSize} px</span></div>
              <input class="range-slider" id="fontSizeSlider" type="range" min="13" max="18" value="${s.fontSize}" />
            </div>
          </div>
        </div>
      </div>

      <!-- 21-accordion: Notifications & Performance -->
      <div class="settings-group glass t-acc" data-open="true">
        <button class="acc-header t-press" data-acc-toggle>
          <span class="acc-header-left"><span class="acc-icon" style="background:linear-gradient(135deg,#ff375f,#ff9f0a)">🔔</span>Уведомления и экономия</span>
          <span class="t-acc-chevron"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m4 6 4 4 4-4"/></svg></span>
        </button>
        <div class="t-acc-panel">
          <div class="t-acc-panel-inner">
            <div class="settings-row">
              <div class="settings-row-label"><span>Уведомления</span><span class="settings-row-sub">Стек баннеров и бейджи</span></div>
              ${toggle("notifications", s.notifications)}
            </div>
            <div class="settings-row">
              <div class="settings-row-label"><span>Экономия трафика</span><span class="settings-row-sub">Сжимать предпросмотры медиа</span></div>
              ${toggle("dataSaver", s.dataSaver)}
            </div>
            <div class="settings-row">
              <div class="settings-row-label"><span>Автозагрузка медиа</span><span class="settings-row-sub">Только по Wi-Fi</span></div>
              ${toggle("autoDownloadMedia", s.autoDownloadMedia)}
            </div>
            <div class="settings-row">
              <div class="settings-row-label"><span>Отправка по Enter</span><span class="settings-row-sub">Shift+Enter для новой строки</span></div>
              ${toggle("sendOnEnter", s.sendOnEnter)}
            </div>
          </div>
        </div>
      </div>

      <!-- 21-accordion: Privacy & MTProto -->
      <div class="settings-group glass t-acc" data-open="false">
        <button class="acc-header t-press" data-acc-toggle>
          <span class="acc-header-left"><span class="acc-icon" style="background:linear-gradient(135deg,#30d158,#00c7be)">🔒</span>Безопасность и MTProto</span>
          <span class="t-acc-chevron"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m4 6 4 4 4-4"/></svg></span>
        </button>
        <div class="t-acc-panel">
          <div class="t-acc-panel-inner">
            <div class="settings-row">
              <div class="settings-row-label"><span>Код-пароль</span><span class="settings-row-sub">Блокировка при сворачивании</span></div>
              ${toggle("passcodeLock", s.passcodeLock)}
            </div>
            <div class="settings-row">
              <div class="settings-row-label"><span>Двухэтапная проверка</span><span class="settings-row-sub">Облачный пароль MTProto</span></div>
              ${toggle("twoStepAuth", s.twoStepAuth)}
            </div>
            <div class="settings-row">
              <div class="settings-row-label"><span>Подключить аккаунт Telegram</span><span class="settings-row-sub">grammers-client 0.12.0 · pure Rust</span></div>
              <button class="btn-primary t-press" style="height:30px;padding:0 12px;font-size:12px;" id="openMtprotoFromSettings">Детали</button>
            </div>
          </div>
        </div>
      </div>

      <div style="padding:2px 4px 12px;">
        <button class="logout-btn t-press" id="logoutBtn">Выйти из аккаунта</button>
      </div>
    `;

    // Bind interactive controls
    els.settingsList.querySelectorAll("[data-acc-toggle]").forEach((btn) => {
      btn.onclick = () => {
        const acc = btn.closest(".t-acc");
        acc.dataset.open = acc.dataset.open === "true" ? "false" : "true";
      };
    });
    els.settingsList.querySelectorAll("[data-glass-btn]").forEach((btn) => {
      btn.onclick = async () => {
        await saveSettings({ glassMode: btn.dataset.glassBtn });
        renderSettings();
        T.showToast(`Режим стекла: ${btn.dataset.glassBtn.toUpperCase()}`);
      };
    });
    els.settingsList.querySelectorAll("[data-setting]").forEach((btn) => {
      btn.onclick = async () => {
        btn.classList.add("is-init");
        const key = btn.dataset.setting;
        const on = btn.dataset.on !== "true";
        btn.dataset.on = String(on);
        btn.setAttribute("aria-checked", String(on));
        if (key === "darkTheme") {
          await saveSettings({ theme: on ? "dark" : "light" });
        } else {
          await saveSettings({ [key]: on });
        }
      };
    });
    const slider = $("fontSizeSlider");
    if (slider) {
      slider.oninput = () => {
        const v = Number(slider.value);
        $("fontSizeVal").textContent = `${v} px`;
        document.documentElement.style.setProperty("--msg-font-size", `${v}px`);
      };
      slider.onchange = () => saveSettings({ fontSize: Number(slider.value) });
    }
    const mtBtn = $("openMtprotoFromSettings");
    if (mtBtn) mtBtn.onclick = openMtprotoModal;
    const logoutBtn = $("logoutBtn");
    if (logoutBtn) {
      logoutBtn.onclick = () => {
        openModal(
          "Выйти из аккаунта?",
          "Локальная сессия будет очищена, и вы вернётесь на экран входа.",
          `<button class="btn-glass t-press" id="cancelLogoutBtn">Отмена</button>
           <button class="btn-primary t-press" style="background:linear-gradient(135deg,#ff453a,#ff375f);" id="confirmLogoutBtn">Выйти</button>`
        );
        $("cancelLogoutBtn").onclick = closeModal;
        $("confirmLogoutBtn").onclick = async () => {
          closeModal();
          await api("auth_logout");
          state.currentUser = null;
          window.LiteGramAuth?.openAuthOverlay("authWelcome");
        };
      };
    }
  }

  function renderHeader() {
    const c = activeChat();
    if (!c) {
      els.headerTitle.textContent = "LiteGram";
      els.headerAvatar.textContent = "LG";
      els.headerAvatar.style.background = "linear-gradient(135deg,#0a84ff,#5e5ce6)";
      T.swapText(els.headerStatusSwap, "выберите чат");
      els.headerStatus.classList.remove("is-online");
      els.pinnedBanner.dataset.open = "false";
      els.messagesScroll.classList.add("no-banner");
      return;
    }
    els.headerAvatar.style.background = c.avatarGradient;
    els.headerAvatar.innerHTML = `${esc(c.avatarText)}${c.online ? `<span class="online-dot"></span>` : ""}`;
    els.headerTitle.textContent = c.title;
    els.headerStatus.classList.toggle("is-online", c.online);
    T.swapText(els.headerStatusSwap, c.statusText);
    if (c.pinnedMessage) {
      els.pinnedBannerText.textContent = c.pinnedMessage;
      els.pinnedBanner.dataset.open = "true";
      els.messagesScroll.classList.remove("no-banner");
    } else {
      els.pinnedBanner.dataset.open = "false";
      els.messagesScroll.classList.add("no-banner");
    }
  }

  function messageHtml(m, isNew = false) {
    const side = m.outgoing ? "out" : "in";
    const c = activeChat();
    const showSender = !m.outgoing && c && c.folder === "groups";
    const sender = showSender ? `<div class="msg-sender">${esc(m.senderName)}</div>` : "";
    const reply = m.replyTo
      ? `<div class="msg-reply"><div class="msg-reply-sender">${esc(m.replyTo.sender)}</div><div class="msg-reply-text">${esc(m.replyTo.text)}</div></div>`
      : "";

    let body = "";
    if (m.kind === "media") {
      body = `<div class="msg-media-card"><div class="msg-media-title">${esc(m.text)}</div><div class="msg-media-sub">${esc(m.meta || "Медиа")}</div></div>`;
    } else if (m.kind === "voice") {
      const playing = state.voicePlayingId === m.id;
      const bars = [35, 65, 90, 48, 76, 100, 58, 40, 82, 64, 92, 46, 70, 54, 80, 42, 62, 36]
        .map((h, i) => `<span class="voice-bar ${playing && i < 12 ? "is-lit" : ""}" style="height:${h}%"></span>`)
        .join("");
      body = `<div class="voice-card" data-voice-id="${m.id}">
        <button class="voice-play t-press t-press--icon" data-voice-play="${m.id}" aria-label="Воспроизвести">${playing ? "❚❚" : "▶"}</button>
        <div class="voice-bars">${bars}</div>
        <span class="voice-dur">${esc(m.meta || "0:05")}</span>
      </div>`;
    } else if (m.kind === "file") {
      body = `<div style="display:flex;align-items:center;gap:10px;"><span class="morph-dot" style="background:rgba(255,255,255,0.22);width:34px;height:34px;border-radius:10px;">📄</span><div><div style="font-weight:600;">${esc(m.text)}</div><div style="font-size:11.5px;opacity:.75;">${esc(m.meta || "Документ")}</div></div></div>`;
    } else {
      body = `<div>${esc(m.text)}</div>`;
    }

    const reactions = m.reactions?.length
      ? `<div class="reactions-row">${m.reactions
          .map(
            (r) =>
              `<button class="reaction-pill t-press ${r.me ? "is-me" : ""}" data-react-msg="${m.id}" data-react-emoji="${esc(r.emoji)}">${esc(r.emoji)} <span>${r.count}</span></button>`
          )
          .join("")}</div>`
      : "";

    const edited = m.edited ? `<span>ред.</span>` : "";
    const ticks = m.outgoing ? doubleCheckSvg(m.read) : "";

    return `
      <div class="t-row" data-state="${isNew ? "closed" : "open"}" ${isNew ? "data-new" : ""} data-msg-row="${m.id}">
        <div class="t-row-clip">
          <div class="t-row-inner msg-row-inner ${side}">
            <div class="msg-bubble ${side} t-like" data-msg-id="${m.id}">
              ${sender}${reply}${body}${reactions}
              <div class="msg-footer">${edited}<span>${esc(m.timestamp)}</span>${ticks}</div>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderMessages(scrollBottom = false) {
    const q = state.inChatQuery.trim().toLowerCase();
    const list = q ? state.messages.filter((m) => m.text.toLowerCase().includes(q)) : state.messages;
    if (!state.activeChatId) {
      els.messagesScroll.innerHTML = `<div class="empty-state"><div class="empty-pill glass">Выберите чат для общения</div></div>`;
      return;
    }
    if (!list.length) {
      els.messagesScroll.innerHTML = `<div class="empty-state"><div class="empty-pill glass">Сообщений пока нет</div></div>`;
      return;
    }
    els.messagesScroll.innerHTML = `<div class="date-chip glass">Сегодня</div>` + list.map((m) => messageHtml(m, false)).join("");
    if (scrollBottom) els.messagesScroll.scrollTop = els.messagesScroll.scrollHeight;
  }

  async function openChat(chatId, goToPage2 = true) {
    state.activeChatId = chatId;
    state.inChatQuery = "";
    els.inChatSearchInput.value = "";
    els.inChatSearchPanel.dataset.open = "false";
    cancelReplyOrEdit();

    state.messages = await api("get_messages", { chatId });
    await api("mark_read", { chatId });
    state.chats = await api("list_chats");

    renderHeader();
    renderChats();
    renderMessages(true);
    updateTotalUnreadBadge();
    if (goToPage2 && window.innerWidth <= 780) {
      els.appShell.dataset.page = "2";
    }
  }

  function setReply(msg) {
    state.editingMsgId = null;
    state.replyTo = msg;
    els.replyBarTitle.textContent = `Ответ: ${msg.senderName}`;
    els.replyBarText.textContent = msg.text;
    els.replyBar.dataset.open = "true";
    els.composerInput.focus();
  }

  function setEdit(msg) {
    state.replyTo = null;
    state.editingMsgId = msg.id;
    els.replyBarTitle.textContent = "Редактирование сообщения";
    els.replyBarText.textContent = msg.text;
    els.replyBar.dataset.open = "true";
    els.composerInput.value = msg.text;
    syncComposerIcon();
    els.composerInput.focus();
  }

  function cancelReplyOrEdit() {
    state.replyTo = null;
    state.editingMsgId = null;
    els.replyBar.dataset.open = "false";
  }

  function syncComposerIcon() {
    const hasText = els.composerInput.value.trim().length > 0 || state.editingMsgId !== null;
    els.sendIconSwap.dataset.state = hasText ? "b" : "a";
  }

  async function sendMessageFlow(customKind = null, customText = null, customMeta = null) {
    if (!state.activeChatId) {
      T.shake(els.composerPill);
      T.showToast("Сначала выберите чат");
      return;
    }

    if (state.editingMsgId !== null && !customKind) {
      const text = els.composerInput.value.trim();
      if (!text) return T.shake(els.composerPill);
      els.composerInput.value = "";
      els.composerInput.style.height = "";
      syncComposerIcon();
      await api("edit_message", { chatId: state.activeChatId, messageId: state.editingMsgId, newText: text });
      state.messages = await api("get_messages", { chatId: state.activeChatId });
      state.chats = await api("list_chats");
      cancelReplyOrEdit();
      renderChats();
      renderMessages(false);
      T.showToast("Сообщение изменено");
      return;
    }

    const text = customText !== null ? customText : els.composerInput.value.trim();
    if (!text && !customKind) {
      // Simulate voice recording toggle when input is empty
      state.recording = !state.recording;
      els.sendBtn.classList.toggle("is-recording", state.recording);
      if (state.recording) {
        T.swapText(els.headerStatusSwap, "запись голосового…");
        state.recordingTimer = setTimeout(async () => {
          state.recording = false;
          els.sendBtn.classList.remove("is-recording");
          renderHeader();
          await sendMessageFlow("voice", "Голосовое сообщение", "0:04");
        }, 1600);
      } else {
        clearTimeout(state.recordingTimer);
        renderHeader();
        await sendMessageFlow("voice", "Голосовое сообщение", "0:02");
      }
      return;
    }

    // Clear composer synchronously before awaiting backend to avoid leftover '\n'
    const replyToId = state.replyTo ? state.replyTo.id : null;
    if (!customKind) {
      els.composerInput.value = "";
      els.composerInput.style.height = "";
      syncComposerIcon();
    }
    cancelReplyOrEdit();

    const newMsg = await api("send_message", {
      chatId: state.activeChatId,
      text,
      kind: customKind || "text",
      meta: customMeta,
      replyToId,
    });
    state.messages.push(newMsg);

    // 48-list-row-enter-and-exit animated append + flash
    const wrap = document.createElement("div");
    wrap.innerHTML = messageHtml(newMsg, true);
    const rowEl = wrap.firstElementChild;
    els.messagesScroll.appendChild(rowEl);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        rowEl.dataset.state = "open";
        els.messagesScroll.scrollTop = els.messagesScroll.scrollHeight;
      });
    });
    // Ensure scroll settles after 0fr -> 1fr grid expansion
    setTimeout(() => {
      els.messagesScroll.scrollTop = els.messagesScroll.scrollHeight;
    }, 290);
    setTimeout(() => rowEl.removeAttribute("data-new"), 1250);

    state.chats = await api("list_chats");
    renderChats();

    // Play realistic demo typing + reply in personal chats
    const c = activeChat();
    if (c && c.folder === "personal" && c.id !== 1 && !customKind) {
      const targetId = c.id;
      setTimeout(() => {
        if (state.activeChatId === targetId) T.swapText(els.headerStatusSwap, "печатает…");
      }, 450);
      setTimeout(async () => {
        if (state.activeChatId === targetId) renderHeader();
      }, 1900);
    }
  }

  function openMessageCtxMenu(msg, x, y) {
    state.ctxMode = "message";
    state.ctxTargetMsg = msg;
    const reactions = ["❤️", "🔥", "👍", "😂", "⚡", "🎉"]
      .map((e) => `<button class="ctx-react-btn" data-ctx-react="${e}">${e}</button>`)
      .join("");
    els.ctxMenu.innerHTML = `
      <div class="ctx-reactions">${reactions}</div>
      <button class="ctx-item t-press" data-ctx-act="reply"><span>Ответить</span><span>↩</span></button>
      <button class="ctx-item t-press" data-ctx-act="copy"><span>Копировать</span><span>⧉</span></button>
      <button class="ctx-item t-press" data-ctx-act="pin"><span>Закрепить</span><span>📌</span></button>
      ${msg.outgoing ? `<button class="ctx-item t-press" data-ctx-act="edit"><span>Изменить</span><span>✎</span></button>` : ""}
      <button class="ctx-item t-press is-danger" data-ctx-act="delete"><span>Удалить</span><span>🗑</span></button>
    `;
    const mw = 220;
    const mh = 240;
    const cx = Math.min(window.innerWidth - mw - 12, Math.max(12, x));
    const cy = Math.min(window.innerHeight - mh - 12, Math.max(12, y));
    T.openDropdown(els.ctxMenu, cx, cy, cy > window.innerHeight * 0.6 ? "bottom-left" : "top-left");
  }

  function openChatHeaderMenu() {
    const c = activeChat();
    if (!c) return;
    state.ctxMode = "chat";
    const r = els.chatMenuBtn.getBoundingClientRect();
    els.ctxMenu.innerHTML = `
      <button class="ctx-item t-press" data-chat-act="info"><span>О чате</span><span>ⓘ</span></button>
      <button class="ctx-item t-press" data-chat-act="pin"><span>${c.pinned ? "Открепить чат" : "Закрепить чат"}</span><span>📌</span></button>
      <button class="ctx-item t-press" data-chat-act="mute"><span>${c.muted ? "Включить звук" : "Выключить звук"}</span><span>${c.muted ? "🔔" : "🔕"}</span></button>
      <button class="ctx-item t-press" data-chat-act="search"><span>Поиск в чате</span><span>⌕</span></button>
    `;
    T.openDropdown(els.ctxMenu, Math.max(12, r.right - 210), r.bottom + 8, "top-right");
  }

  function openSheet(html) {
    els.sheetContent.innerHTML = html;
    els.infoSheet.dataset.state = "open";
  }
  function closeSheet() {
    els.infoSheet.dataset.state = "closed";
  }

  function openChatInfoSheet() {
    const c = activeChat();
    if (!c) return;
    openSheet(`
      <div class="sheet-profile-head">
        <div class="avatar avatar--lg" style="background:${c.avatarGradient}">${esc(c.avatarText)}</div>
        <div style="font-size:19px;font-weight:700;margin-top:4px;">${esc(c.title)}</div>
        <div style="font-size:13px;color:${c.online ? "var(--online)" : "var(--text-secondary)"};">${esc(c.statusText)}</div>
      </div>
      <div class="sheet-info-row"><span style="color:var(--text-secondary);">Username</span><span style="font-weight:600;color:var(--accent-2);">${esc(c.username)}</span></div>
      <div class="sheet-info-row" style="flex-direction:column;align-items:flex-start;gap:4px;"><span style="color:var(--text-secondary);font-size:12px;">О себе</span><span>${esc(c.bio)}</span></div>
      <div class="sheet-info-row"><span>Уведомления</span><button class="btn-glass t-press" id="sheetMuteBtn">${c.muted ? "Включить" : "Выключить"}</button></div>
      <div class="sheet-info-row"><span>Закрепить в списке</span><button class="btn-glass t-press" id="sheetPinBtn">${c.pinned ? "Открепить" : "Закрепить"}</button></div>
    `);
    $("sheetMuteBtn").onclick = async () => {
      await api("toggle_mute", { chatId: c.id });
      state.chats = await api("list_chats");
      renderChats();
      updateTotalUnreadBadge();
      closeSheet();
      T.showToast(c.muted ? "Звук включён" : "Уведомления выключены");
    };
    $("sheetPinBtn").onclick = async () => {
      await api("toggle_pin", { chatId: c.id });
      state.chats = await api("list_chats");
      renderChats();
      closeSheet();
      T.showToast(c.pinned ? "Чат откреплён" : "Чат закреплён");
    };
  }

  function openModal(title, bodyHtml, actionsHtml) {
    els.modalTitle.textContent = title;
    els.modalBody.innerHTML = bodyHtml;
    els.modalActions.innerHTML = actionsHtml;
    els.modalBackdrop.classList.add("is-open");
    els.modalCard.classList.remove("is-closing");
    void els.modalCard.offsetWidth;
    els.modalCard.classList.add("is-open");
  }
  function closeModal() {
    els.modalCard.classList.remove("is-open");
    els.modalCard.classList.add("is-closing");
    els.modalBackdrop.classList.remove("is-open");
    setTimeout(() => els.modalCard.classList.remove("is-closing"), 180);
  }

  function openMtprotoModal() {
    const rt = state.runtime || { engine: "Web Preview", backendMode: "Демо-режим", version: "0.1.0" };
    openModal(
      "Архитектура LiteGram + MTProto",
      `
        <p style="margin:0 0 10px;">Сейчас работает <strong>${esc(rt.backendMode)}</strong> через Rust-трейт <code>TelegramBackend</code>. Движок: <strong>${esc(rt.engine)}</strong>.</p>
        <p style="margin:0 0 10px;">На этапе 2 вместо <code>MockTelegramClient</code> подключается чистый Rust MTProto (<code>grammers-client</code>) — без тяжёлого C++ TDLib!</p>
        <div class="copy-code t-copy" id="copyCargoBlock">
          <span>grammers-client = "0.12.0"</span>
          <button class="icon-btn t-copy-btn t-press t-press--icon" style="width:28px;height:28px;" id="copyCargoBtn" aria-label="Копировать">
            <svg class="t-copy-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>
            <svg class="t-copy-check" style="position:absolute;" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--online)" stroke-width="2.6" stroke-linecap="round"><path d="m5 12 4 4L19 6"/></svg>
          </button>
        </div>
        <p style="margin:10px 0 0;font-size:12px;opacity:.75;">Инструкция по сборке минимального Android APK лежит в <code>ANDROID.md</code>.</p>
      `,
      `<button class="btn-primary t-press" id="closeModalBtn">Понятно</button>`
    );
    $("closeModalBtn").onclick = closeModal;
    const copyBtn = $("copyCargoBtn");
    copyBtn.onclick = async () => {
      try { await navigator.clipboard.writeText('grammers-client = "0.12.0"'); } catch {}
      const wrap = $("copyCargoBlock");
      wrap.dataset.state = "copied";
      T.showToast("Скопировано в буфер");
      setTimeout(() => (wrap.dataset.state = ""), 1500);
    };
  }

  function switchNav(nav) {
    state.nav = nav;
    const titles = { chats: "Чаты", contacts: "Контакты", settings: "Настройки" };
    T.swapTextSoft(els.sidebarTitle, titles[nav]);
    els.bottomNav.querySelectorAll(".t-tab").forEach((t) => {
      const sel = t.dataset.nav === nav;
      t.setAttribute("aria-selected", String(sel));
      if (sel) T.moveTabPill(els.bottomNav, els.bottomNavPill, t);
    });
    els.viewChats.style.display = nav === "chats" ? "flex" : "none";
    els.viewContacts.style.display = nav === "contacts" ? "flex" : "none";
    els.viewSettings.style.display = nav === "settings" ? "flex" : "none";
    els.searchBox.parentElement.style.display = nav === "settings" ? "none" : "block";
    if (nav === "contacts") renderContacts();
    if (nav === "settings") renderSettings();
  }

  function bindEvents() {
    // Theme toggle
    els.themeBtn.onclick = () => saveSettings({ theme: state.settings.theme === "dark" ? "light" : "dark" });
    els.mtprotoBtn.onclick = openMtprotoModal;

    // Search with 13-input-clear-dissolve
    els.searchInput.addEventListener("input", () => {
      state.searchQuery = els.searchInput.value;
      els.searchMirror.textContent = state.searchQuery;
      els.searchBox.classList.toggle("has-value", state.searchQuery.length > 0);
      if (state.nav === "chats") renderChats();
      if (state.nav === "contacts") renderContacts();
    });
    els.searchClearBtn.onclick = () => {
      T.dissolveClear(els.searchBox, els.searchInput, els.searchMirror, els.searchGlow, () => {
        state.searchQuery = "";
        if (state.nav === "chats") renderChats();
        if (state.nav === "contacts") renderContacts();
      });
    };

    // Folder sliding tabs
    els.folderTabs.addEventListener("click", (e) => {
      const tab = e.target.closest(".t-tab");
      if (!tab) return;
      state.folder = tab.dataset.folder;
      els.folderTabs.querySelectorAll(".t-tab").forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
      T.moveTabPill(els.folderTabs, els.folderPill, tab);
      renderChats();
    });

    // Bottom floating nav
    els.bottomNav.addEventListener("click", (e) => {
      const tab = e.target.closest(".t-tab");
      if (tab) switchNav(tab.dataset.nav);
    });

    // Chat list click
    els.chatList.addEventListener("click", (e) => {
      const item = e.target.closest("[data-chat-id]");
      if (item) openChat(Number(item.dataset.chatId), true);
    });

    // Contact filter chips & click
    els.contactChips.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-filter]");
      if (!chip) return;
      state.contactFilter = chip.dataset.filter;
      els.contactChips.querySelectorAll(".filter-chip").forEach((c) => c.classList.toggle("is-active", c === chip));
      renderContacts();
    });
    els.contactList.addEventListener("click", (e) => {
      const item = e.target.closest("[data-contact-id]");
      if (!item) return;
      const cid = Number(item.dataset.contactId);
      const existing = state.chats.find((c) => c.id === cid);
      if (existing) {
        switchNav("chats");
        openChat(existing.id, true);
      } else {
        T.showToast("Новый чат будет доступен после подключения MTProto");
      }
    });

    // Mobile back button
    els.backBtn.onclick = () => (els.appShell.dataset.page = "1");

    // Chat header info / menus
    els.chatHeaderPill.onclick = openChatInfoSheet;
    els.chatMenuBtn.onclick = (e) => {
      e.stopPropagation();
      openChatHeaderMenu();
    };
    els.inChatSearchBtn.onclick = () => {
      const open = els.inChatSearchPanel.dataset.open === "true";
      els.inChatSearchPanel.dataset.open = open ? "false" : "true";
      if (!open) els.inChatSearchInput.focus();
    };
    els.closeInChatSearchBtn.onclick = () => {
      els.inChatSearchPanel.dataset.open = "false";
      els.inChatSearchInput.value = "";
      state.inChatQuery = "";
      renderMessages(false);
    };
    els.inChatSearchInput.addEventListener("input", () => {
      state.inChatQuery = els.inChatSearchInput.value;
      renderMessages(false);
    });
    els.closeBannerBtn.onclick = () => {
      els.pinnedBanner.dataset.open = "false";
      els.messagesScroll.classList.add("no-banner");
    };

    // Messages interactions (double-tap reaction burst, reaction pill toggle, voice play, context menu)
    els.messagesScroll.addEventListener("click", async (e) => {
      const playBtn = e.target.closest("[data-voice-play]");
      if (playBtn) {
        e.stopPropagation();
        const id = Number(playBtn.dataset.voicePlay);
        clearTimeout(state.voiceTimer);
        if (state.voicePlayingId === id) {
          state.voicePlayingId = null;
        } else {
          state.voicePlayingId = id;
          state.voiceTimer = setTimeout(() => {
            state.voicePlayingId = null;
            renderMessages(false);
          }, 3000);
        }
        renderMessages(false);
        return;
      }

      const reactPill = e.target.closest("[data-react-msg]");
      if (reactPill) {
        e.stopPropagation();
        const msgId = Number(reactPill.dataset.reactMsg);
        const emoji = reactPill.dataset.reactEmoji;
        const r = reactPill.getBoundingClientRect();
        T.spawnBurst(r.left + r.width / 2, r.top + r.height / 2, "#0a84ff");
        await api("toggle_reaction", { chatId: state.activeChatId, messageId: msgId, emoji });
        state.messages = await api("get_messages", { chatId: state.activeChatId });
        renderMessages(false);
        return;
      }

      const bubble = e.target.closest("[data-msg-id]");
      if (!bubble) return;
      const msgId = Number(bubble.dataset.msgId);
      const msg = state.messages.find((m) => m.id === msgId);
      if (!msg) return;

      const now = performance.now();
      if (state.lastTap.id === msgId && now - state.lastTap.time < 320) {
        // Double-tap ❤️ reaction with 23-like-button burst!
        state.lastTap = { id: 0, time: 0 };
        T.spawnBurst(e.clientX, e.clientY, "#ff375f");
        bubble.dataset.liked = "true";
        await api("toggle_reaction", { chatId: state.activeChatId, messageId: msgId, emoji: "❤️" });
        state.messages = await api("get_messages", { chatId: state.activeChatId });
        renderMessages(false);
      } else {
        state.lastTap = { id: msgId, time: now };
        // Single click opens action menu on desktop/mobile if desired via right-click or hold; keep gentle tap feedback
      }
    });

    els.messagesScroll.addEventListener("contextmenu", (e) => {
      const bubble = e.target.closest("[data-msg-id]");
      if (!bubble) return;
      e.preventDefault();
      const msg = state.messages.find((m) => m.id === Number(bubble.dataset.msgId));
      if (msg) openMessageCtxMenu(msg, e.clientX, e.clientY);
    });

    // Context menu actions
    els.ctxMenu.addEventListener("click", async (e) => {
      const reactBtn = e.target.closest("[data-ctx-react]");
      if (reactBtn && state.ctxTargetMsg) {
        const emoji = reactBtn.dataset.ctxReact;
        const r = reactBtn.getBoundingClientRect();
        T.spawnBurst(r.left + r.width / 2, r.top + r.height / 2, emoji === "❤️" ? "#ff375f" : "#0a84ff");
        await api("toggle_reaction", { chatId: state.activeChatId, messageId: state.ctxTargetMsg.id, emoji });
        state.messages = await api("get_messages", { chatId: state.activeChatId });
        renderMessages(false);
        T.closeDropdown(els.ctxMenu);
        return;
      }

      const actBtn = e.target.closest("[data-ctx-act]");
      if (actBtn && state.ctxTargetMsg) {
        const act = actBtn.dataset.ctxAct;
        const msg = state.ctxTargetMsg;
        T.closeDropdown(els.ctxMenu);
        if (act === "reply") setReply(msg);
        if (act === "edit") setEdit(msg);
        if (act === "copy") {
          try { await navigator.clipboard.writeText(msg.text); } catch {}
          T.showToast("Текст скопирован");
        }
        if (act === "pin") {
          await api("pin_message", { chatId: state.activeChatId, messageId: msg.id });
          state.chats = await api("list_chats");
          renderHeader();
          T.showToast("Сообщение закреплено");
        }
        if (act === "delete") {
          const row = els.messagesScroll.querySelector(`[data-msg-row="${msg.id}"]`);
          if (row) row.dataset.state = "closed";
          const saved = { ...msg };
          setTimeout(async () => {
            await api("delete_message", { chatId: state.activeChatId, messageId: msg.id });
            state.messages = await api("get_messages", { chatId: state.activeChatId });
            state.chats = await api("list_chats");
            renderChats();
            renderMessages(false);
          }, 340);
          T.showToast("Сообщение удалено", {
            undoLabel: "Вернуть",
            onUndo: async () => {
              await api("send_message", { chatId: saved.chatId, text: saved.text, kind: saved.kind, meta: saved.meta });
              state.messages = await api("get_messages", { chatId: state.activeChatId });
              state.chats = await api("list_chats");
              renderChats();
              renderMessages(true);
            },
          });
        }
        return;
      }

      const chatAct = e.target.closest("[data-chat-act]");
      if (chatAct) {
        const act = chatAct.dataset.chatAct;
        const c = activeChat();
        T.closeDropdown(els.ctxMenu);
        if (!c) return;
        if (act === "info") openChatInfoSheet();
        if (act === "search") {
          els.inChatSearchPanel.dataset.open = "true";
          els.inChatSearchInput.focus();
        }
        if (act === "pin") {
          await api("toggle_pin", { chatId: c.id });
          state.chats = await api("list_chats");
          renderChats();
          T.showToast(c.pinned ? "Чат откреплён" : "Чат закреплён");
        }
        if (act === "mute") {
          await api("toggle_mute", { chatId: c.id });
          state.chats = await api("list_chats");
          renderChats();
          updateTotalUnreadBadge();
          T.showToast(c.muted ? "Звук включён" : "Звук выключен");
        }
      }
    });

    // Global click to close dropdown & attach morph
    document.addEventListener("click", (e) => {
      if (!e.target.closest("#ctxMenu") && !e.target.closest("#chatMenuBtn")) T.closeDropdown(els.ctxMenu);
      if (!e.target.closest("#attachMorph")) els.attachMorph.dataset.open = "false";
    });

    // Composer events
    // Also strip a lone newline if a mobile/IME keypress sneaks past keydown
    els.composerInput.addEventListener("input", () => {
      if (els.composerInput.value === "\n") {
        els.composerInput.value = "";
      }
      els.composerInput.style.height = "auto";
      els.composerInput.style.height = `${Math.min(120, els.composerInput.scrollHeight)}px`;
      syncComposerIcon();
    });
    els.composerInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey && state.settings?.sendOnEnter) {
        e.preventDefault();
        e.stopPropagation();
        sendMessageFlow();
      }
    });
    els.sendBtn.onclick = () => sendMessageFlow();
    els.cancelReplyBtn.onclick = cancelReplyOrEdit;
    els.quickEmojiBtn.onclick = () => {
      els.composerInput.value += (els.composerInput.value ? " " : "") + "🔥";
      syncComposerIcon();
      els.composerInput.focus();
    };

    // 20-plus-menu-morph attachments
    els.attachToggleBtn.onclick = (e) => {
      e.stopPropagation();
      els.attachMorph.dataset.open = els.attachMorph.dataset.open === "true" ? "false" : "true";
    };
    els.attachMorph.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-attach]");
      if (!btn) return;
      els.attachMorph.dataset.open = "false";
      const kind = btn.dataset.attach;
      if (kind === "media") sendMessageFlow("media", "Скриншот Liquid Glass", "PNG · сжато");
      if (kind === "file") sendMessageFlow("file", "litegram-release.apk", "7.4 MB · Rust");
      if (kind === "location") sendMessageFlow("text", "📍 Геолокация отправлена (демо)");
      if (kind === "poll") sendMessageFlow("text", "📊 Опрос: Какой режим стекла лучше? Max / Mid / Eco");
    });

    // Sheet & Modal dismiss
    els.sheetOverlay.onclick = closeSheet;
    els.modalBackdrop.addEventListener("click", (e) => {
      if (e.target === els.modalBackdrop) closeModal();
    });
    T.setupSheetDrag(els.infoSheet, els.sheetPanel, els.sheetHandle, closeSheet);
    T.initTooltips();

    window.addEventListener("resize", () => {
      T.moveTabPill(els.folderTabs, els.folderPill, els.folderTabs.querySelector('[aria-selected="true"]'));
      T.moveTabPill(els.bottomNav, els.bottomNavPill, els.bottomNav.querySelector('[aria-selected="true"]'));
    });

    // Escape closes active overlay
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        T.closeDropdown(els.ctxMenu);
        closeSheet();
        closeModal();
        els.attachMorph.dataset.open = "false";
      }
    });
  }

  async function init() {
    cacheEls();
    bindEvents();

    const [settings, runtime, chats, contacts] = await Promise.all([
      api("get_settings"),
      api("runtime_info"),
      api("list_chats"),
      api("list_contacts"),
    ]);
    state.runtime = runtime;
    state.chats = chats;
    state.contacts = contacts;
    applySettings(settings);
    updateTotalUnreadBadge();
    renderChats();
    renderContacts();

    // Position sliding pills after first layout
    requestAnimationFrame(() => {
      T.moveTabPill(els.folderTabs, els.folderPill, els.folderTabs.querySelector('[aria-selected="true"]'));
      T.moveTabPill(els.bottomNav, els.bottomNavPill, els.bottomNav.querySelector('[aria-selected="true"]'));
    });

    // 14-skeleton-reveal smooth transition from cold skeleton to loaded chats
    if (window.innerWidth > 780 && state.chats.length) {
      await openChat(2, false);
    }
    setTimeout(() => {
      els.chatSkel.classList.add("is-revealed");
    }, 280);

    // Initialize install-and-login Liquid Glass onboarding overlay
    if (window.LiteGramAuth) {
      await window.LiteGramAuth.init((user) => {
        state.currentUser = user;
        if (state.nav === "settings") renderSettings();
        requestAnimationFrame(() => {
          T.moveTabPill(els.folderTabs, els.folderPill, els.folderTabs.querySelector('[aria-selected="true"]'));
          T.moveTabPill(els.bottomNav, els.bottomNavPill, els.bottomNav.querySelector('[aria-selected="true"]'));
        });
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
