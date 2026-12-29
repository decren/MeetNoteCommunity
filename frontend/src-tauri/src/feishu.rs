// Keychain credentials. Never expose tokens to the webview.
use serde_json::{json, Value};
use std::time::Duration;
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::TcpListener,
    sync::Mutex,
};
use url::Url;
use uuid::Uuid;

const REDIRECT: &str = "http://127.0.0.1:48764/callback";
const FAILED: &str = "飞书请求失败，请检查账号、应用权限及网络";
#[derive(Default)]
pub struct Session(Mutex<Option<Account>>);
#[derive(Clone, serde::Serialize, serde::Deserialize)]
struct Account {
    app_id: String,
    secret: String,
    access: String,
    refresh: String,
    expires: i64,
}
const SERVICE: &str = "local.meetnote.community.feishu";
const KEYSTORE: &str = "Cannot access macOS Keychain";
#[cfg(target_os = "macos")]
fn store(account: Option<&Account>) -> Result<(), String> {
    use security_framework::passwords::*;
    let r = match account {
        Some(a) => set_generic_password(
            SERVICE,
            "oauth",
            &serde_json::to_vec(a).map_err(|_| KEYSTORE)?,
        ),
        None => delete_generic_password(SERVICE, "oauth"),
    };
    match r {
        Err(e) if account.is_none() && e.code() == -25300 => Ok(()),
        Err(_) => Err(KEYSTORE.into()),
        Ok(()) => Ok(()),
    }
}
#[cfg(target_os = "macos")]
fn restore() -> Result<Account, String> {
    let bytes = security_framework::passwords::get_generic_password(SERVICE, "oauth")
        .map_err(|_| "请先完成飞书授权")?;
    serde_json::from_slice(&bytes).map_err(|_| KEYSTORE.into())
}
#[cfg(not(target_os = "macos"))]
fn store(_: Option<&Account>) -> Result<(), String> {
    Err(KEYSTORE.into())
}
#[cfg(not(target_os = "macos"))]
fn restore() -> Result<Account, String> {
    Err(KEYSTORE.into())
}

fn credentials(app_id: String, secret: String, v: &Value) -> Result<Account, String> {
    let read = |key: &str| {
        v[key]
            .as_str()
            .filter(|s| !s.is_empty())
            .map(str::to_owned)
            .ok_or(FAILED)
    };
    Ok(Account {
        app_id,
        secret,
        access: read("access_token")?,
        refresh: read("refresh_token")?,
        expires: chrono::Utc::now().timestamp()
            + v["expires_in"]
                .as_i64()
                .filter(|n| *n > 0 && *n < 31536000)
                .ok_or(FAILED)?,
    })
}

impl Session {
    async fn token(&self) -> Result<String, String> {
        let mut guard = self.0.lock().await;
        if guard.is_none() {
            *guard = Some(restore()?)
        }
        let a = guard.as_ref().ok_or(FAILED)?;
        if chrono::Utc::now().timestamp() + 120 < a.expires {
            return Ok(a.access.clone());
        }
        let result:Value=client()?.post("https://open.feishu.cn/open-apis/authen/v2/oauth/token")
 .json(&json!({"grant_type":"refresh_token","client_id":a.app_id,"client_secret":a.secret,"refresh_token":a.refresh}))
 .send().await.map_err(|_|FAILED)?.json().await.map_err(|_|FAILED)?;
        let next = credentials(a.app_id.clone(), a.secret.clone(), &result)?;
        let token = next.access.clone();
        let persisted = store(Some(&next));
        *guard = Some(next);
        persisted?;
        Ok(token)
    }
}

fn client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(25))
        .build()
        .map_err(|_| FAILED.into())
}

fn callback(request: &str, state: &str) -> Option<String> {
    let target = request
        .strip_prefix("GET /callback?")?
        .split_whitespace()
        .next()?;
    let params =
        url::form_urlencoded::parse(target.as_bytes()).collect::<std::collections::HashMap<_, _>>();
    if params.get("state")? != state {
        return None;
    }
    Some(params.get("code")?.to_string())
}

fn saved_app() -> Result<(String,String),String> {
    if let Ok(a) = restore() { return Ok((a.app_id,a.secret)); }
    #[cfg(target_os="macos")]
    if let Ok(bytes) = security_framework::passwords::get_generic_password(SERVICE,"application") {
        return serde_json::from_slice(&bytes).map_err(|_|KEYSTORE.into());
    }
    Err(KEYSTORE.into())
}

#[tauri::command]
pub fn fs_app_id() -> Result<String,String> {
    saved_app().map(|pair|pair.0)
}

#[tauri::command]
pub async fn fs_forget_app(session: tauri::State<'_, Session>) -> Result<(),String> {
    let mut guard = session.0.lock().await;
    store(None)?;
    *guard = None;
    #[cfg(target_os="macos")]
    if let Err(e) = security_framework::passwords::delete_generic_password(SERVICE,"application") {
        if e.code()!=-25300 { return Err(KEYSTORE.into()); }
    }
    Ok(())
}

#[tauri::command]
pub async fn fs_login(
    app: tauri::AppHandle,
    session: tauri::State<'_, Session>,
    app_id: String,
    secret: String,
    documents: bool,
) -> Result<(), String> {
    let (app_id,secret) = if secret.is_empty() {
        let pair = saved_app()?;
        if pair.0 != app_id { return Err(KEYSTORE.into()); }
        pair
    } else { (app_id,secret) };
    let listener = TcpListener::bind("127.0.0.1:48764")
        .await
        .map_err(|_| "本机授权端口被占用")?;
    let state = Uuid::new_v4().to_string();
    let mut url = Url::parse("https://accounts.feishu.cn/open-apis/authen/v1/authorize").unwrap();
    url.query_pairs_mut()
        .append_pair("client_id", &app_id)
        .append_pair("redirect_uri", REDIRECT)
        .append_pair("response_type", "code")
        .append_pair("state", &state)
        .append_pair(
            "scope",
            if documents {
                "offline_access vc:meeting.meetingevent:read docx:document"
            } else {
                "offline_access vc:meeting.meetingevent:read"
            },
        );
    open::that(url.as_str()).map_err(|_| "无法打开授权页面")?;
    let code=tokio::time::timeout(Duration::from_secs(150),async {
        loop {
            let (mut s,_)=listener.accept().await.map_err(|_|FAILED)?;
            let mut buf=[0;8192];
            if let Ok(Ok(n))=tokio::time::timeout(Duration::from_secs(3),s.read(&mut buf)).await {
                if let Some(c)=callback(&String::from_utf8_lossy(&buf[..n]),&state){
                    let response = concat!(
                        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\n",
                        "Cache-Control: no-store\r\nReferrer-Policy: no-referrer\r\n",
                        "Connection: close\r\n\r\n",
                        r#"<!doctype html><meta charset="utf-8"><title>MeetNote Community</title>
<script>history.replaceState(null,'','/callback')</script>
<main style="font:16px system-ui;text-align:center;margin:18vh auto">
<h2>MeetNote Community</h2>
<p>已收到飞书回调，请在 MeetNote 查看授权结果。可以关闭此页。</p>
<p>Check MeetNote for the sign-in result. You can close this tab.</p>
</main>"#
                    );
                    let _ = s.write_all(response.as_bytes()).await;
                    let _ = s.shutdown().await;
                    return Ok::<_,&str>(c)
                }
            }
        }
    }).await.map_err(|_|"授权超时")??;
    let result:Value=client()?.post("https://open.feishu.cn/open-apis/authen/v2/oauth/token")
        .json(&json!({"grant_type":"authorization_code","client_id":app_id,"client_secret":secret,"code":code,"redirect_uri":REDIRECT}))
        .send().await.map_err(|_|FAILED)?.json().await.map_err(|_|FAILED)?;
    let account = credentials(app_id, secret, &result)?;
    let mut guard = session.0.lock().await;
    store(Some(&account))?;
    *guard = Some(account);
    drop(guard);
    crate::tray::focus_main_window(&app);
    Ok(())
}

#[tauri::command]
pub async fn fs_logout(session: tauri::State<'_, Session>) -> Result<(), String> {
    let mut guard = session.0.lock().await;
    invalidate_watch();
    #[cfg(target_os="macos")]
    if let Ok(pair) = saved_app() {
        security_framework::passwords::set_generic_password(SERVICE,"application",
            &serde_json::to_vec(&pair).map_err(|_|KEYSTORE)?).map_err(|_|KEYSTORE)?;
    }
    store(None)?;
    *guard = None;
    Ok(())
}

async fn api(session: &Session, path: &str, body: Option<Value>) -> Result<Value, String> {
    let result: Value = {
        let token = session.token().await?;
        let u = format!("https://open.feishu.cn{path}");
        let req = match body {
            Some(v) => client()?.post(u).json(&v),
            None => client()?.get(u),
        };
        req.bearer_auth(token)
            .send()
            .await
            .map_err(|_| FAILED)?
            .json()
            .await
            .map_err(|_| FAILED)?
    };
    if result["code"].as_i64() != Some(0) || result["ok"] == false {
        return Err(FAILED.into());
    }
    result.get("data").cloned().ok_or_else(|| FAILED.into())
}

#[tauri::command]
pub async fn fs_active(session: tauri::State<'_, Session>) -> Result<Vec<Value>, String> {
    query_active(&session).await
}
async fn query_active(session: &Session) -> Result<Vec<Value>, String> {
    let data = api(session, "/open-apis/vc/v1/bots/user_active_meeting", None).await?;
    checked_meetings(&data)
}
fn checked_meetings(data: &Value) -> Result<Vec<Value>, String> {
    let rows = data["meetings"].as_array().ok_or(FAILED)?;
    let meetings = active_meetings(&data);
    if rows.len() != meetings.len() {
        return Err(FAILED.into());
    }
    Ok(meetings)
}

fn active_meetings(data: &Value) -> Vec<Value> {
    data["meetings"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|m| {
            let id = match &m["meeting_id"] {
                Value::Number(n) if n.is_u64() => n.to_string(),
                Value::String(s) if !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit()) => {
                    s.clone()
                }
                _ => return None,
            };
            let title = m["meeting_title"]
                .as_str()
                .filter(|s| !s.is_empty())
                .or_else(|| m["topic"].as_str())
                .unwrap_or("飞书会议");
            Some(json!({"id":id,"title":title}))
        })
        .collect()
}

#[tauri::command]
pub async fn fs_people(
    session: tauri::State<'_, Session>,

    id: String,
) -> Result<Vec<String>, String> {
    if id.is_empty() || !id.bytes().all(|b| b.is_ascii_digit()) {
        return Err("无效会议 ID".into());
    }
    let path =
        format!("/open-apis/vc/v1/meetings/{id}?with_participants=true&user_id_type=open_id");
    let data = api(&session, &path, None).await?;
    let mut names = vec![];
    for (i, p) in data["meeting"]["participants"]
        .as_array()
        .ok_or(FAILED)?
        .iter()
        .enumerate()
    {
        let mut name = format!("参会人 {}", i + 1);
        if i < 12 && p["user_type"] == 1 {
            if let Some(uid) = p["id"].as_str().filter(|s| {
                s.starts_with("ou_") && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_')
            }) {
                if let Ok(contact) = api(
                    &session,
                    &format!("/open-apis/contact/v3/users/{uid}?user_id_type=open_id"),
                    None,
                )
                .await
                {
                    if let Some(n) = contact["user"]["name"].as_str() {
                        name = n.into()
                    }
                }
            }
        }
        if p["is_host"] == true {
            name.push_str("（主持人）")
        }
        names.push(name)
    }
    Ok(names)
}

#[tauri::command]
pub async fn fs_publish(
    session: tauri::State<'_, Session>,

    title: String,
    text: String,
) -> Result<String, String> {
    if text.trim().is_empty() || text.chars().count() > 30000 {
        return Err("无内容或篇幅超限，已保留本地记录".into());
    }
    let doc = api(
        &session,
        "/open-apis/docx/v1/documents",
        Some(json!({"title":title.chars().take(120).collect::<String>()})),
    )
    .await?;
    let id = doc["document"]["document_id"].as_str().ok_or(FAILED)?;
    let chars = text.chars().collect::<Vec<_>>();
    let blocks=chars.chunks(1000).map(|s|json!({"block_type":2,"text":{"elements":[{"text_run":{"content":s.iter().collect::<String>()}}]}})).collect::<Vec<_>>();
    let path = format!("/open-apis/docx/v1/documents/{id}/blocks/{id}/children");
    api(&session, &path, Some(json!({"children":blocks,"index":0})))
        .await
        .map_err(|_| format!("文档 {id} 已创建，写入未确认，请检查云空间"))?;
    Ok(id.into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn meeting_formats() {
        let rows = active_meetings(
            &json!({"meetings":[{"meeting_id":123,"topic":"A"},{"meeting_id":"234","meeting_title":"B"},{"meeting_id":"bad"}]}),
        );
        assert_eq!(
            rows,
            vec![
                json!({"id":"123","title":"A"}),
                json!({"id":"234","title":"B"})
            ]
        );
    }
    #[test]
    fn verify_state() {
        let r = "GET /callback?code=abc&state=random HTTP/1.1";
        assert_eq!(callback(r, "random").as_deref(), Some("abc"));
        assert_eq!(callback(r, "other"), None);
    }
}

use std::sync::atomic::{AtomicU64, Ordering};
use tauri::{Emitter, Manager};
static GENERATION: AtomicU64 = AtomicU64::new(0);

pub fn invalidate_watch() {
    GENERATION.fetch_add(1, Ordering::SeqCst);
}

#[tauri::command]
pub fn fs_keep_recording(app: tauri::AppHandle, generation: u64) {
    if GENERATION
        .compare_exchange(
            generation,
            generation + 1,
            Ordering::SeqCst,
            Ordering::SeqCst,
        )
        .is_ok()
    {
        let _ = app.emit("fs-watch", json!({"state":"cancelled"}));
    }
}

#[derive(Debug, PartialEq)]
enum Step {
    Active,
    Unknown,
    Countdown,
    Stop,
}
fn transition(missing: bool, present: Option<bool>) -> Step {
    match present {
        None => Step::Unknown,
        Some(true) => Step::Active,
        Some(false) if missing => Step::Stop,
        Some(false) => Step::Countdown,
    }
}

#[tauri::command]
pub fn fs_watch(app: tauri::AppHandle, id: Option<String>) {
    let generation = GENERATION.fetch_add(1, Ordering::SeqCst) + 1;
    tauri::async_runtime::spawn(async move {
        let valid = || GENERATION.load(Ordering::SeqCst) == generation;
        let mut bound = None;
        let mut previous = Step::Unknown;
        let mut warned = false;
        let mut attempts = 0;
        loop {
            if !valid() || !crate::audio::recording_commands::is_recording().await {
                return;
            }
            let rows = query_active(&app.state::<Session>()).await;
            if !valid() || !crate::audio::recording_commands::is_recording().await {
                return;
            }
            let notify = |state: &str| {
                let _ = app.emit("fs-watch", json!({"generation":generation,"state":state}));
            };
            if bound.is_none() {
                attempts += 1;
                if let Ok(list) = &rows {
                    let found = match &id {
                        Some(expected) => list.iter().find(|m| m["id"] == expected.as_str()),
                        None if list.len() == 1 => list.first(),
                        _ => None,
                    };
                    if let Some(meeting) = found {
                        bound = meeting["id"].as_str().map(str::to_owned);
                        notify("linked");
                    } else {
                        notify("unlinked");
                        return;
                    }
                } else if attempts >= 3 {
                    notify("unlinked");
                    return;
                }
            }
            if let Some(target) = &bound {
                let present = rows
                    .as_ref()
                    .ok()
                    .map(|list| list.iter().any(|m| m["id"] == target.as_str()));
                let next = transition(previous == Step::Countdown, present);
                match next {
                    Step::Unknown => {
                        if !warned {
                            notify("unknown");
                            warned = true;
                        }
                    }
                    Step::Active => {
                        if previous == Step::Countdown || warned {
                            notify("resumed");
                        }
                        warned = false;
                    }
                    Step::Countdown => {
                        crate::tray::focus_main_window(&app);
                        notify("countdown");
                    }
                    Step::Stop => {
                        if valid() {
                            notify("stopping");
                            crate::tray::stop_recording_handler(&app);
                        }
                        return;
                    }
                }
                previous = next;
            }
            tokio::time::sleep(Duration::from_secs(30)).await;
        }
    });
}

#[cfg(test)]
mod watch_tests {
    use super::*;
    #[test]
    fn malformed_is_not_departure() {
        assert!(checked_meetings(&json!({})).is_err());
        assert!(checked_meetings(&json!({"meetings":[{}]})).is_err());
        assert!(checked_meetings(&json!({"meetings":[]}))
            .unwrap()
            .is_empty());
    }
    #[test]
    fn only_two_confirmed_absences_stop() {
        assert_eq!(transition(false, Some(false)), Step::Countdown);
        assert_eq!(transition(true, None), Step::Unknown);
        assert_eq!(transition(true, Some(true)), Step::Active);
        assert_eq!(transition(false, None), Step::Unknown);
        assert_eq!(transition(true, Some(false)), Step::Stop);
    }
    #[test]
    fn token_rotation_requires_complete_response() {
        assert!(credentials(
            "app".into(),
            "s".into(),
            &json!({"access_token":"a","expires_in":7200})
        )
        .is_err());
        let a = credentials(
            "app".into(),
            "s".into(),
            &json!({"access_token":"a","refresh_token":"new","expires_in":7200}),
        )
        .unwrap();
        assert_eq!(a.refresh, "new");
        assert!(a.expires > chrono::Utc::now().timestamp() + 7100);
    }
}

static SCAN: AtomicU64 = AtomicU64::new(0);
// An idle scan hint only. Never infer departure from a process exiting.
fn desktop_running() -> bool {
    if !cfg!(target_os = "macos") { return true; }
    !matches!(std::process::Command::new("/usr/bin/pgrep")
        .args(["-x", "Feishu|Lark"]).output().ok()
        .and_then(|out| out.status.code()), Some(1))
}

#[tauri::command]
pub fn fs_scan(app: tauri::AppHandle, enabled: bool) {
    let generation = SCAN.fetch_add(1, Ordering::SeqCst) + 1;
    if !enabled {
        return;
    }
    tauri::async_runtime::spawn(async move {
        let current = || SCAN.load(Ordering::SeqCst) == generation;
        let mut last = Vec::<String>::new();
        let mut next = std::time::Instant::now();
        while current() {
            if !desktop_running() {
                next = std::time::Instant::now();
                if !last.is_empty() {
                    last.clear();
                    let _ = app.emit("fs-detected", Vec::<Value>::new());
                }
            } else if std::time::Instant::now() >= next && !crate::audio::recording_commands::is_recording().await {
                next = std::time::Instant::now() + Duration::from_secs(900);
                let result = query_active(&app.state::<Session>()).await;
                if !current() {
                    return;
                }
                if let Ok(rows) = result {
                    let ids: Vec<_> = rows
                        .iter()
                        .filter_map(|m| m["id"].as_str().map(str::to_owned))
                        .collect();
                    if ids != last && !crate::audio::recording_commands::is_recording().await {
                        let _ = app.emit("fs-detected", &rows);
                        last = ids;
                    }
                } else {
                    last.clear();
                    let _ = app.emit("fs-detected", Vec::<Value>::new());
                }
            }
            tokio::time::sleep(Duration::from_secs(60)).await;
        }
    });
}

#[tauri::command]
pub async fn fs_account(session: tauri::State<'_, Session>) -> Result<String, String> {
    session.token().await?;
    let guard = session.0.lock().await;
    guard
        .as_ref()
        .map(|a| a.app_id.clone())
        .ok_or(FAILED.into())
}
