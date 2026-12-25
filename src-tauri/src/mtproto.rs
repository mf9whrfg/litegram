//! Real pure-Rust MTProto authentication powered by `grammers-client` 0.12.0.
//!
//! Compile with:
//!   TG_API_ID=123456 TG_API_HASH=your_hash cargo tauri build --features mtproto
//!
//! End-users do NOT need to enter `api_id` or `api_hash` — they simply install
//! LiteGram and sign in with their phone number (+ optional 2FA password) or QR.

#[cfg(feature = "mtproto")]
pub mod live {
    use grammers_client::client::auth::{LoginToken, PasswordToken, SignInError};
    use grammers_client::Client;
    use grammers_session::storages::SqliteSession;
    use std::path::Path;
    use std::sync::Arc;
    use tokio::sync::Mutex;

    pub struct MtProtoSession {
        pub client: Client,
        pub api_hash: String,
        login_token: Mutex<Option<LoginToken>>,
        password_token: Mutex<Option<PasswordToken>>,
    }

    impl MtProtoSession {
        pub async fn connect(
            session_path: &Path,
            api_id: i32,
            api_hash: String,
        ) -> Result<Self, String> {
            let session = Arc::new(
                SqliteSession::open(session_path)
                    .map_err(|e| format!("session open error: {e}"))?,
            );
            let client = Client::connect(grammers_client::Config {
                session,
                api_id,
                api_hash: api_hash.clone(),
                params: Default::default(),
            })
            .await
            .map_err(|e| format!("MTProto connect error: {e}"))?;

            Ok(Self {
                client,
                api_hash,
                login_token: Mutex::new(None),
                password_token: Mutex::new(None),
            })
        }

        pub async fn is_authorized(&self) -> Result<bool, String> {
            self.client
                .is_authorized()
                .await
                .map_err(|e| format!("auth check failed: {e}"))
        }

        pub async fn request_code(&self, phone: &str) -> Result<(), String> {
            let token = self
                .client
                .request_login_code(phone, &self.api_hash)
                .await
                .map_err(|e| format!("send code failed: {e}"))?;
            *self.login_token.lock().await = Some(token);
            Ok(())
        }

        /// Returns `Ok(None)` when authorized, or `Ok(Some(hint))` when 2FA password is required.
        pub async fn submit_code(&self, code: &str) -> Result<Option<String>, String> {
            let token = self
                .login_token
                .lock()
                .await
                .take()
                .ok_or_else(|| "Сначала запросите код входа".to_string())?;

            match self.client.sign_in(&token, code).await {
                Ok(_user) => Ok(None),
                Err(SignInError::PasswordRequired(pw_token)) => {
                    let hint = pw_token.hint().unwrap_or("").to_string();
                    *self.password_token.lock().await = Some(pw_token);
                    Ok(Some(hint))
                }
                Err(SignInError::InvalidCode) => {
                    *self.login_token.lock().await = Some(token);
                    Err("Неверный код подтверждения".to_string())
                }
                Err(SignInError::SignUpRequired) => {
                    Err("Регистрация нового аккаунта доступна только в официальном приложении Telegram".to_string())
                }
                Err(e) => Err(format!("Ошибка входа: {e}")),
            }
        }

        pub async fn submit_password(&self, password: &str) -> Result<(), String> {
            let pw_token = self
                .password_token
                .lock()
                .await
                .take()
                .ok_or_else(|| "2FA сессия устарела, начните вход заново".to_string())?;

            match self.client.check_password(pw_token, password).await {
                Ok(_user) => Ok(()),
                Err(SignInError::InvalidPassword(next_token)) => {
                    *self.password_token.lock().await = Some(next_token);
                    Err("Неверный облачный пароль".to_string())
                }
                Err(e) => Err(format!("Ошибка проверки пароля: {e}")),
            }
        }

        pub async fn sign_out(&self) -> Result<(), String> {
            self.client
                .sign_out()
                .await
                .map_err(|e| format!("sign out failed: {e}"))?;
            Ok(())
        }
    }
}
