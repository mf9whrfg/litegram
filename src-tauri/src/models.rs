use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Reaction {
    pub emoji: String,
    pub count: u32,
    pub me: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReplyPreview {
    pub message_id: u64,
    pub sender: String,
    pub text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Message {
    pub id: u64,
    pub chat_id: u64,
    pub sender_name: String,
    pub text: String,
    pub timestamp: String,
    pub outgoing: bool,
    pub read: bool,
    pub edited: bool,
    pub kind: String, // "text" | "voice" | "media" | "file"
    pub meta: Option<String>,
    pub reply_to: Option<ReplyPreview>,
    pub reactions: Vec<Reaction>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Chat {
    pub id: u64,
    pub title: String,
    pub username: String,
    pub avatar_text: String,
    pub avatar_gradient: String,
    pub folder: String, // "personal" | "groups" | "channels"
    pub online: bool,
    pub verified: bool,
    pub status_text: String,
    pub last_message: String,
    pub last_time: String,
    pub last_outgoing: bool,
    pub last_read: bool,
    pub unread_count: u32,
    pub pinned: bool,
    pub muted: bool,
    pub draft: String,
    pub pinned_message: Option<String>,
    pub bio: String,
    pub members_count: Option<u32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Contact {
    pub id: u64,
    pub name: String,
    pub username: String,
    pub avatar_text: String,
    pub avatar_gradient: String,
    pub online: bool,
    pub last_seen: String,
    pub phone: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub theme: String,        // "dark" | "light"
    pub glass_mode: String,   // "high" | "balanced" | "eco"
    pub reduced_motion: bool,
    pub notifications: bool,
    pub data_saver: bool,
    pub auto_download_media: bool,
    pub send_on_enter: bool,
    pub font_size: u32,       // 13..18
    pub passcode_lock: bool,
    pub two_step_auth: bool,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            theme: "dark".to_string(),
            glass_mode: "high".to_string(),
            reduced_motion: false,
            notifications: true,
            data_saver: false,
            auto_download_media: true,
            send_on_enter: true,
            font_size: 15,
            passcode_lock: false,
            two_step_auth: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchResult {
    pub chat_id: u64,
    pub chat_title: String,
    pub message_id: u64,
    pub text: String,
    pub timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeInfo {
    pub engine: String,
    pub backend_mode: String,
    pub mtproto_ready: bool,
    pub has_embedded_keys: bool,
    pub version: String,
    pub platform: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserProfile {
    pub id: i64,
    pub name: String,
    pub username: String,
    pub phone: String,
    pub avatar_text: String,
    pub is_demo: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthStatus {
    pub authorized: bool,
    pub mode: String, // "mtproto" | "demo" | "none"
    pub has_embedded_keys: bool,
    pub mtproto_compiled: bool,
    pub user: Option<UserProfile>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthStepResponse {
    pub state: String, // "code_required" | "password_required" | "authorized" | "qr_pending"
    pub hint: Option<String>,
    pub qr_url: Option<String>,
    pub message: Option<String>,
    pub user: Option<UserProfile>,
}
