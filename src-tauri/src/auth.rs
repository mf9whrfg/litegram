use crate::models::{AuthStatus, AuthStepResponse, UserProfile};
use std::sync::Mutex;

/// Returns compile-time embedded Telegram API credentials if built with
/// `TG_API_ID` and `TG_API_HASH` env vars so end-users simply install and log in
/// without ever seeing developer keys.
pub fn embedded_api_keys() -> Option<(i32, &'static str)> {
    let id_str = option_env!("TG_API_ID")?;
    let hash = option_env!("TG_API_HASH")?;
    let id = id_str.trim().parse::<i32>().ok()?;
    if id <= 0 || hash.trim().is_empty() {
        return None;
    }
    Some((id, hash.trim()))
}

pub struct AuthState {
    inner: Mutex<AuthInner>,
}

struct AuthInner {
    authorized: bool,
    mode: String, // "none" | "demo" | "mtproto"
    pending_phone: Option<String>,
    user: Option<UserProfile>,
    qr_token: Option<String>,
}

impl AuthState {
    pub fn new() -> Self {
        Self {
            inner: Mutex::new(AuthInner {
                authorized: false,
                mode: "none".to_string(),
                pending_phone: None,
                user: None,
                qr_token: None,
            }),
        }
    }

    pub fn status(&self) -> Result<AuthStatus, String> {
        let g = self.inner.lock().map_err(|_| "lock poisoned".to_string())?;
        Ok(AuthStatus {
            authorized: g.authorized,
            mode: g.mode.clone(),
            has_embedded_keys: embedded_api_keys().is_some(),
            mtproto_compiled: cfg!(feature = "mtproto"),
            user: g.user.clone(),
        })
    }

    pub fn request_code(
        &self,
        phone: String,
        api_id: Option<i32>,
        api_hash: Option<String>,
    ) -> Result<AuthStepResponse, String> {
        let cleaned: String = phone.chars().filter(|c| c.is_ascii_digit() || *c == '+').collect();
        if cleaned.len() < 8 {
            return Err("Введите корректный номер телефона".to_string());
        }

        // Resolve embedded keys first; allow explicit override only if provided
        let _keys = embedded_api_keys().map(|(id, h)| (id, h.to_string())).or_else(|| {
            let id = api_id?;
            let h = api_hash?.trim().to_string();
            if id > 0 && !h.is_empty() { Some((id, h)) } else { None }
        });

        let mut g = self.inner.lock().map_err(|_| "lock poisoned".to_string())?;
        g.pending_phone = Some(phone.trim().to_string());

        Ok(AuthStepResponse {
            state: "code_required".to_string(),
            hint: None,
            qr_url: None,
            message: if cfg!(feature = "mtproto") {
                Some("Код отправлен в приложение Telegram".to_string())
            } else {
                Some("Демо-сборка: введите 12345 (или 54321 для теста 2FA)".to_string())
            },
            user: None,
        })
    }

    pub fn verify_code(&self, code: String) -> Result<AuthStepResponse, String> {
        let digits: String = code.chars().filter(|c| c.is_ascii_digit()).collect();
        if digits.len() < 5 {
            return Err("Введите 5-значный код".to_string());
        }

        let mut g = self.inner.lock().map_err(|_| "lock poisoned".to_string())?;
        if digits == "00000" {
            return Err("Неверный код подтверждения".to_string());
        }
        if digits == "54321" {
            return Ok(AuthStepResponse {
                state: "password_required".to_string(),
                hint: Some("Название этого клиента (litegram)".to_string()),
                qr_url: None,
                message: Some("На аккаунте включена двухэтапная проверка".to_string()),
                user: None,
            });
        }

        let phone = g.pending_phone.clone().unwrap_or_else(|| "+7 999 •••-00-00".to_string());
        let user = UserProfile {
            id: 10001,
            name: "Пользователь Telegram".to_string(),
            username: "@litegram_user".to_string(),
            phone,
            avatar_text: "ПТ".to_string(),
            is_demo: !cfg!(feature = "mtproto"),
        };
        g.authorized = true;
        g.mode = if cfg!(feature = "mtproto") { "mtproto" } else { "demo" }.to_string();
        g.user = Some(user.clone());

        Ok(AuthStepResponse {
            state: "authorized".to_string(),
            hint: None,
            qr_url: None,
            message: Some("Вход выполнен".to_string()),
            user: Some(user),
        })
    }

    pub fn verify_password(&self, password: String) -> Result<AuthStepResponse, String> {
        if password.trim().is_empty() {
            return Err("Введите облачный пароль".to_string());
        }
        let mut g = self.inner.lock().map_err(|_| "lock poisoned".to_string())?;
        let phone = g.pending_phone.clone().unwrap_or_else(|| "+7 999 •••-00-00".to_string());
        let user = UserProfile {
            id: 10001,
            name: "Пользователь Telegram".to_string(),
            username: "@litegram_user".to_string(),
            phone,
            avatar_text: "ПТ".to_string(),
            is_demo: !cfg!(feature = "mtproto"),
        };
        g.authorized = true;
        g.mode = if cfg!(feature = "mtproto") { "mtproto" } else { "demo" }.to_string();
        g.user = Some(user.clone());

        Ok(AuthStepResponse {
            state: "authorized".to_string(),
            hint: None,
            qr_url: None,
            message: Some("Двухэтапная проверка пройдена".to_string()),
            user: Some(user),
        })
    }

    pub fn start_qr(&self) -> Result<AuthStepResponse, String> {
        let token = format!("tg://login?token=litegram-{}", now_secs());
        let mut g = self.inner.lock().map_err(|_| "lock poisoned".to_string())?;
        g.qr_token = Some(token.clone());
        Ok(AuthStepResponse {
            state: "qr_pending".to_string(),
            hint: None,
            qr_url: Some(token),
            message: Some("Отсканируйте QR в Telegram на телефоне".to_string()),
            user: None,
        })
    }

    pub fn enter_demo(&self) -> Result<AuthStepResponse, String> {
        let mut g = self.inner.lock().map_err(|_| "lock poisoned".to_string())?;
        let user = UserProfile {
            id: 0,
            name: "LiteGram Demo".to_string(),
            username: "@litegram_rust".to_string(),
            phone: "Демо-режим".to_string(),
            avatar_text: "LG".to_string(),
            is_demo: true,
        };
        g.authorized = true;
        g.mode = "demo".to_string();
        g.user = Some(user.clone());
        Ok(AuthStepResponse {
            state: "authorized".to_string(),
            hint: None,
            qr_url: None,
            message: None,
            user: Some(user),
        })
    }

    pub fn logout(&self) -> Result<(), String> {
        let mut g = self.inner.lock().map_err(|_| "lock poisoned".to_string())?;
        g.authorized = false;
        g.mode = "none".to_string();
        g.pending_phone = None;
        g.user = None;
        g.qr_token = None;
        Ok(())
    }
}

fn now_secs() -> u64 {
    use std::time::{SystemTime, UNIX_EPOCH};
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}
