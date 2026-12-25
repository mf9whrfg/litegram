/*
 * LiteGram Liquid Glass Auth & Onboarding Controller
 * Phone (+ optional 2FA password), QR login, and instant Demo mode.
 */
(function () {
  const api = window.LiteGramAPI.call;
  const T = window.Transitions;

  let onAuthorizedCb = null;
  let resendTimer = null;
  let authStatus = null;

  const $ = (id) => document.getElementById(id);

  function showScreen(id) {
    const order = ["authWelcome", "authLogin", "authCode", "authPassword"];
    const targetIdx = order.indexOf(id);
    order.forEach((sid, idx) => {
      const el = $(sid);
      if (!el) return;
      el.classList.toggle("is-active", sid === id);
      el.classList.toggle("is-prev", idx < targetIdx);
    });
    if (id === "authLogin") {
      requestAnimationFrame(() => {
        const tabs = $("authMethodTabs");
        const active = tabs?.querySelector('[aria-selected="true"]');
        T.moveTabPill(tabs, $("authMethodPill"), active);
      });
    }
  }

  function renderStylizedQr(container, seedStr) {
    const n = 21;
    let hash = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      hash ^= seedStr.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const rnd = () => {
      hash ^= hash << 13;
      hash ^= hash >>> 17;
      hash ^= hash << 5;
      return (hash >>> 0) % 100;
    };
    const isFinder = (r, c) =>
      (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
    const isCenter = (r, c) => r >= 8 && r <= 12 && c >= 8 && c <= 12;

    let rects = "";
    const finder = (ox, oy) =>
      `<rect x="${ox}" y="${oy}" width="7" height="7" rx="1.6" fill="#0a84ff"/>` +
      `<rect x="${ox + 1}" y="${oy + 1}" width="5" height="5" rx="1.1" fill="#ffffff"/>` +
      `<rect x="${ox + 2}" y="${oy + 2}" width="3" height="3" rx="0.8" fill="#0f172a"/>`;
    rects += finder(0, 0) + finder(n - 7, 0) + finder(0, n - 7);

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (isFinder(r, c) || isCenter(r, c)) continue;
        if (rnd() > 48) {
          rects += `<rect x="${c + 0.08}" y="${r + 0.08}" width="0.84" height="0.84" rx="0.28" fill="#0f172a"/>`;
        }
      }
    }

    container.innerHTML = `
      <svg viewBox="0 0 ${n} ${n}" width="160" height="160" aria-label="QR-код для входа">
        ${rects}
        <rect x="8.1" y="8.1" width="4.8" height="4.8" rx="1.3" fill="url(#qrGrad)"/>
        <defs>
          <linearGradient id="qrGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#2aabee"/>
            <stop offset="100%" stop-color="#5e5ce6"/>
          </linearGradient>
        </defs>
        <path transform="translate(9.05 9.05) scale(0.12)" fill="#fff" d="M21.5 3.6 2.8 10.9c-.8.3-.8 1.5.1 1.7l4.6 1.5 1.8 5.4c.2.7 1.1.9 1.6.4l2.7-2.6 4.7 3.4c.7.5 1.6.1 1.8-.7l2.9-14.6c.2-.9-.7-1.6-1.5-1.3Z"/>
      </svg>`;
  }

  function setBtnLoading(btn, loading, labelText) {
    btn.disabled = loading;
    btn.innerHTML = loading
      ? `<span class="auth-spinner"></span><span>Подождите…</span>`
      : `<span>${labelText}</span>`;
  }

  function startResendTimer() {
    clearInterval(resendTimer);
    let sec = 59;
    const el = $("authResendText");
    const render = () => {
      if (sec > 0) {
        el.textContent = `Отправить код повторно через ${sec} с`;
      } else {
        el.innerHTML = `<button class="auth-link" id="authResendBtn">Отправить код ещё раз</button>`;
        $("authResendBtn").onclick = () => {
          T.showToast("Код отправлен повторно");
          startResendTimer();
        };
      }
    };
    render();
    resendTimer = setInterval(() => {
      sec -= 1;
      render();
      if (sec <= 0) clearInterval(resendTimer);
    }, 1000);
  }

  function setupOtpBoxes() {
    const boxes = Array.from(document.querySelectorAll("#otpRow .otp-box"));
    boxes.forEach((box, idx) => {
      box.addEventListener("input", () => {
        const val = box.value.replace(/\D/g, "");
        box.value = val.slice(-1);
        if (val && idx < boxes.length - 1) boxes[idx + 1].focus();
        if (boxes.every((b) => b.value.length === 1)) submitCode();
      });
      box.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" && !box.value && idx > 0) {
          boxes[idx - 1].focus();
        }
      });
      box.addEventListener("paste", (e) => {
        const text = (e.clipboardData?.getData("text") || "").replace(/\D/g, "").slice(0, 5);
        if (!text) return;
        e.preventDefault();
        text.split("").forEach((ch, i) => {
          if (boxes[i]) boxes[i].value = ch;
        });
        if (text.length === 5) submitCode();
      });
    });
  }

  function getOtpValue() {
    return Array.from(document.querySelectorAll("#otpRow .otp-box"))
      .map((b) => b.value)
      .join("");
  }

  function clearOtp() {
    document.querySelectorAll("#otpRow .otp-box").forEach((b) => (b.value = ""));
  }

  async function submitPhone() {
    const code = $("authCountryCode").value;
    const raw = $("authPhoneInput").value.trim();
    const fullPhone = `${code} ${raw}`.trim();
    const errEl = $("authPhoneError");
    errEl.textContent = "";

    const apiIdRaw = $("authApiId").value.trim();
    const apiHashRaw = $("authApiHash").value.trim();
    const btn = $("authSendCodeBtn");
    setBtnLoading(btn, true, "Продолжить");
    try {
      const res = await api("auth_request_code", {
        phone: fullPhone,
        apiId: apiIdRaw ? Number(apiIdRaw) : null,
        apiHash: apiHashRaw || null,
      });
      $("authCodePhone").textContent = fullPhone;
      if (res?.message) $("authCodeHint").textContent = res.message;
      clearOtp();
      showScreen("authCode");
      startResendTimer();
      setTimeout(() => document.querySelector("#otpRow .otp-box")?.focus(), 220);
    } catch (e) {
      errEl.textContent = e?.message || String(e);
      T.shake($("authPhoneInput"));
    } finally {
      setBtnLoading(btn, false, "Продолжить");
    }
  }

  async function submitCode() {
    const errEl = $("authCodeError");
    errEl.textContent = "";
    const btn = $("authVerifyCodeBtn");
    setBtnLoading(btn, true, "Подтвердить");
    try {
      const res = await api("auth_verify_code", { code: getOtpValue() });
      if (res.state === "password_required") {
        $("authPasswordHint").textContent = res.hint
          ? `Подсказка: ${res.hint}`
          : "Введите ваш облачный пароль Telegram";
        $("authPasswordInput").value = "";
        showScreen("authPassword");
        setTimeout(() => $("authPasswordInput").focus(), 220);
      } else if (res.state === "authorized") {
        completeAuth(res.user);
      }
    } catch (e) {
      errEl.textContent = e?.message || String(e);
      T.shake($("otpRow"));
    } finally {
      setBtnLoading(btn, false, "Подтвердить");
    }
  }

  async function submitPassword() {
    const errEl = $("authPasswordError");
    errEl.textContent = "";
    const btn = $("authVerifyPasswordBtn");
    setBtnLoading(btn, true, "Войти");
    try {
      const res = await api("auth_verify_password", {
        password: $("authPasswordInput").value,
      });
      if (res.state === "authorized") completeAuth(res.user);
    } catch (e) {
      errEl.textContent = e?.message || String(e);
      T.shake($("authPasswordInput"));
    } finally {
      setBtnLoading(btn, false, "Войти");
    }
  }

  function completeAuth(user) {
    clearInterval(resendTimer);
    document.body.classList.remove("is-auth-open");
    $("authOverlay").classList.add("is-hidden");
    T.showToast(`Добро пожаловать, ${user?.name || "LiteGram"}!`);
    if (onAuthorizedCb) onAuthorizedCb(user);
  }

  function openAuthOverlay(startScreen = "authWelcome") {
    document.body.classList.add("is-auth-open");
    $("authOverlay").classList.remove("is-hidden");
    showScreen(startScreen);
  }

  async function switchAuthMethod(tab) {
    $("authMethodTabs").querySelectorAll(".t-tab").forEach((t) => {
      const sel = t.dataset.authTab === tab;
      t.setAttribute("aria-selected", String(sel));
      if (sel) T.moveTabPill($("authMethodTabs"), $("authMethodPill"), t);
    });
    const isPhone = tab === "phone";
    $("authPhonePane").classList.toggle("hidden", !isPhone);
    $("authPhonePane").style.display = isPhone ? "flex" : "none";
    $("authQrPane").classList.toggle("hidden", isPhone);
    $("authQrPane").style.display = isPhone ? "none" : "flex";
    if (!isPhone) {
      const res = await api("auth_start_qr");
      renderStylizedQr($("authQrBox"), res?.qrUrl || `tg://login?token=${Date.now()}`);
      $("authQrStatusText").textContent = "Ожидание сканирования…";
    }
  }

  async function init(onAuthorized) {
    onAuthorizedCb = onAuthorized;
    authStatus = await api("auth_status");

    // Hide developer API key override when release binary has keys embedded
    if (authStatus?.hasEmbeddedKeys) {
      $("authDevAcc").classList.add("hidden");
    }

    $("authStartBtn").onclick = () => showScreen("authLogin");
    $("authDemoBtn").onclick = async () => {
      const res = await api("auth_enter_demo");
      completeAuth(res.user);
    };
    $("authBackWelcome").onclick = () => showScreen("authWelcome");
    $("authBackPhone").onclick = () => showScreen("authLogin");
    $("authBackCode").onclick = () => showScreen("authCode");

    $("authMethodTabs").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-auth-tab]");
      if (btn) switchAuthMethod(btn.dataset.authTab);
    });

    $("authDevToggle").onclick = () => {
      const acc = $("authDevAcc");
      acc.dataset.open = acc.dataset.open === "true" ? "false" : "true";
    };

    $("authSendCodeBtn").onclick = submitPhone;
    $("authPhoneInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter") submitPhone();
    });
    $("authVerifyCodeBtn").onclick = submitCode;
    $("authVerifyPasswordBtn").onclick = submitPassword;
    $("authPasswordInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter") submitPassword();
    });

    $("authPwEyeBtn").onclick = () => {
      const input = $("authPasswordInput");
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      $("authPwEyeSwap").dataset.state = show ? "b" : "a";
    };

    $("authQrDemoBtn").onclick = async () => {
      $("authQrStatusText").textContent = "QR подтверждён!";
      const res = await api("auth_enter_demo");
      setTimeout(() => completeAuth(res.user), 360);
    };

    setupOtpBoxes();

    if (authStatus?.authorized && authStatus?.user) {
      document.body.classList.remove("is-auth-open");
      $("authOverlay").classList.add("is-hidden");
      if (onAuthorizedCb) onAuthorizedCb(authStatus.user);
    } else {
      openAuthOverlay("authWelcome");
    }
  }

  window.LiteGramAuth = { init, openAuthOverlay };
})();
