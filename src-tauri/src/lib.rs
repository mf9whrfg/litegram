mod auth;
mod models;
mod mtproto;
mod telegram;

use auth::AuthState;
use models::{AppSettings, AuthStatus, AuthStepResponse, Chat, Contact, Message, RuntimeInfo, SearchResult};
use std::sync::Arc;
use tauri::State;
use telegram::{MockTelegramClient, TelegramBackend};

pub struct AppState {
    pub backend: Arc<dyn TelegramBackend>,
    pub auth: AuthState,
}

#[tauri::command]
fn list_chats(state: State<'_, AppState>) -> Result<Vec<Chat>, String> {
    state.backend.list_chats()
}

#[tauri::command]
fn list_contacts(state: State<'_, AppState>) -> Result<Vec<Contact>, String> {
    state.backend.list_contacts()
}

#[tauri::command]
fn get_messages(state: State<'_, AppState>, chat_id: u64) -> Result<Vec<Message>, String> {
    state.backend.get_messages(chat_id)
}

#[tauri::command]
fn send_message(
    state: State<'_, AppState>,
    chat_id: u64,
    text: String,
    kind: Option<String>,
    meta: Option<String>,
    reply_to_id: Option<u64>,
) -> Result<Message, String> {
    state.backend.send_message(chat_id, text, kind, meta, reply_to_id)
}

#[tauri::command]
fn edit_message(
    state: State<'_, AppState>,
    chat_id: u64,
    message_id: u64,
    new_text: String,
) -> Result<Message, String> {
    state.backend.edit_message(chat_id, message_id, new_text)
}

#[tauri::command]
fn delete_message(
    state: State<'_, AppState>,
    chat_id: u64,
    message_id: u64,
) -> Result<(), String> {
    state.backend.delete_message(chat_id, message_id)
}

#[tauri::command]
fn toggle_reaction(
    state: State<'_, AppState>,
    chat_id: u64,
    message_id: u64,
    emoji: String,
) -> Result<Message, String> {
    state.backend.toggle_reaction(chat_id, message_id, emoji)
}

#[tauri::command]
fn mark_read(state: State<'_, AppState>, chat_id: u64) -> Result<Chat, String> {
    state.backend.mark_read(chat_id)
}

#[tauri::command]
fn toggle_pin(state: State<'_, AppState>, chat_id: u64) -> Result<Chat, String> {
    state.backend.toggle_pin(chat_id)
}

#[tauri::command]
fn toggle_mute(state: State<'_, AppState>, chat_id: u64) -> Result<Chat, String> {
    state.backend.toggle_mute(chat_id)
}

#[tauri::command]
fn pin_message(
    state: State<'_, AppState>,
    chat_id: u64,
    message_id: u64,
) -> Result<Chat, String> {
    state.backend.pin_message(chat_id, message_id)
}

#[tauri::command]
fn search_messages(state: State<'_, AppState>, query: String) -> Result<Vec<SearchResult>, String> {
    state.backend.search_messages(query)
}

#[tauri::command]
fn get_settings(state: State<'_, AppState>) -> Result<AppSettings, String> {
    state.backend.get_settings()
}

#[tauri::command]
fn update_settings(
    state: State<'_, AppState>,
    settings: AppSettings,
) -> Result<AppSettings, String> {
    state.backend.update_settings(settings)
}

#[tauri::command]
fn runtime_info(state: State<'_, AppState>) -> RuntimeInfo {
    state.backend.runtime_info()
}

#[tauri::command]
fn auth_status(state: State<'_, AppState>) -> Result<AuthStatus, String> {
    state.auth.status()
}

#[tauri::command]
fn auth_request_code(
    state: State<'_, AppState>,
    phone: String,
    api_id: Option<i32>,
    api_hash: Option<String>,
) -> Result<AuthStepResponse, String> {
    state.auth.request_code(phone, api_id, api_hash)
}

#[tauri::command]
fn auth_verify_code(state: State<'_, AppState>, code: String) -> Result<AuthStepResponse, String> {
    state.auth.verify_code(code)
}

#[tauri::command]
fn auth_verify_password(
    state: State<'_, AppState>,
    password: String,
) -> Result<AuthStepResponse, String> {
    state.auth.verify_password(password)
}

#[tauri::command]
fn auth_start_qr(state: State<'_, AppState>) -> Result<AuthStepResponse, String> {
    state.auth.start_qr()
}

#[tauri::command]
fn auth_enter_demo(state: State<'_, AppState>) -> Result<AuthStepResponse, String> {
    state.auth.enter_demo()
}

#[tauri::command]
fn auth_logout(state: State<'_, AppState>) -> Result<(), String> {
    state.auth.logout()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app_state = AppState {
        backend: Arc::new(MockTelegramClient::new()),
        auth: AuthState::new(),
    };

    tauri::Builder::default()
        .manage(app_state)
        .invoke_handler(tauri::generate_handler![
            list_chats,
            list_contacts,
            get_messages,
            send_message,
            edit_message,
            delete_message,
            toggle_reaction,
            mark_read,
            toggle_pin,
            toggle_mute,
            pin_message,
            search_messages,
            get_settings,
            update_settings,
            runtime_info,
            auth_status,
            auth_request_code,
            auth_verify_code,
            auth_verify_password,
            auth_start_qr,
            auth_enter_demo,
            auth_logout,
        ])
        .run(tauri::generate_context!())
        .expect("error while running LiteGram");
}
