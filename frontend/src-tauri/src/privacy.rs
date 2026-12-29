#[tauri::command]
pub async fn clean_local(app: tauri::AppHandle, session: tauri::State<'_, crate::feishu::Session>, action: String, recordings: bool, zh: bool) -> Result<(), String> {
    use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
    if !cfg!(target_os="macos") { return Err("platform".into()); }
    let home = dirs::home_dir().ok_or("home")?;
    let (title, info) = match (action.as_str(),zh) {
        ("cache",true) => ("清理缓存并退出","仅移动应用缓存，保留账号、模型和会议。"),
        ("cache",false) => ("Clear cache and quit","Keep the account, models and meetings."),
        ("reset",true) => ("重置本机数据","退出应用，移除飞书凭证，将会议历史、设置、模型和缓存移到废纸篓。"),
        ("reset",false) => ("Reset local data","Quit, remove Feishu credentials and trash history, settings, models and cache."),
        ("uninstall",true) => ("卸载并清理","退出并将本应用、会议历史、设置、模型和缓存移到废纸篓，移除飞书凭证。"),
        ("uninstall",false) => ("Uninstall and clean up","Quit, remove Feishu credentials and trash this app, history, settings, models and cache."),
        _ => return Err("action".into()),
    };
    let full = action != "cache";
    if recordings && !full { return Err("action".into()); }
    let mut paths = vec![home.join("Library/Caches/local.meetnote.community")];
    if full {
        for name in ["Application Support/local.meetnote.community","WebKit/local.meetnote.community","Preferences/local.meetnote.community.plist"] {
            paths.push(home.join("Library").join(name));
        }
    }
    let folder = home.join("Movies/meetnote-community-recordings");
    let mut msg = info.to_owned();
    if recordings {
        msg.push_str(if zh {"\n同时移走以下整个目录（包括所有录音和导出文件）\n"} else {"\nAlso trash this entire folder including recordings and exports\n"});
        msg.push_str(&folder.to_string_lossy());
        paths.push(folder);
    } else { msg.push_str(if zh {"\n保留录音目录。"} else {"\nKeep recording folders."}); }
    if action=="uninstall" {
        let exe = std::env::current_exe().map_err(|_|"location")?;
        let bundle = exe.ancestors().nth(3).ok_or("location")?;
        if ![home.join("Applications/MeetNote Community.app"),std::path::PathBuf::from("/Applications/MeetNote Community.app")].contains(&bundle.to_owned()) {return Err("location".into());}
        paths.push(bundle.to_owned());
    }
    if crate::is_recording().await {return Err("busy".into());}
    if !app.dialog().message(msg).title(title).kind(MessageDialogKind::Warning)
        .buttons(MessageDialogButtons::OkCancelCustom(title.into(),if zh {"取消".into()}else{"Cancel".into()})).blocking_show() {return Ok(());}
    if crate::is_recording().await {return Err("busy".into());}
    if full { crate::feishu::fs_forget_app(session).await?; }
    use std::process::{Command,Stdio};
    Command::new("/bin/sh").args(["-c",include_str!("cleanup.sh"),"MeetNote"])
        .arg(std::process::id().to_string()).arg(action).args(paths)
        .current_dir("/").stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null())
        .spawn().map_err(|_|"helper")?;
    app.exit(0);
    Ok(())
}
