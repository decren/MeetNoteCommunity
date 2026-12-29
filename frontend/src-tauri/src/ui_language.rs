use std::sync::atomic::{AtomicBool, Ordering};

static CHINESE: AtomicBool = AtomicBool::new(false);

#[tauri::command]
pub fn set_ui_chinese(app: tauri::AppHandle, enabled: bool) {
    CHINESE.store(enabled, Ordering::Relaxed);
    crate::tray::update_tray_menu(&app);
    #[cfg(target_os = "macos")]
    if let Some(menu) = app.menu() {
        let labels = [
            ("File", "文件"),
            ("Edit", "编辑"),
            ("View", "显示"),
            ("Window", "窗口"),
            ("Help", "帮助"),
            ("Close Window", "关闭窗口"),
            ("Close", "关闭"),
            ("Undo", "撤销"),
            ("Redo", "重做"),
            ("Copy", "复制"),
            ("Cut", "剪切"),
            ("Paste", "粘贴"),
            ("Select All", "全选"),
            ("Minimize", "最小化"),
            ("Maximize", "最大化"),
            ("Zoom", "缩放"),
            ("Enter Full Screen", "进入全屏幕"),
            ("Full Screen", "全屏幕"),
            ("Fullscreen", "全屏"),
            ("Services", "服务"),
            ("Hide Others", "隐藏其他应用"),
            ("Quit", "退出"),
            ("About MeetNote Community", "关于 MeetNote Community"),
            ("Hide MeetNote Community", "隐藏 MeetNote Community"),
            ("Quit MeetNote Community", "退出 MeetNote Community"),
        ];
        let translated = |text: String| {
            labels
                .iter()
                .find(|(en, zh)| text == *en || text == *zh)
                .map(|(en, zh)| if enabled { *zh } else { *en })
        };
        for item in menu.items().unwrap_or_default() {
            if let Some(sub) = item.as_submenu() {
                if let Some(name) = sub.text().ok().and_then(translated) {
                    let _ = sub.set_text(name);
                }
                for child in sub.items().unwrap_or_default() {
                    if let Some(action) = child.as_predefined_menuitem() {
                        if let Some(name) = action.text().ok().and_then(translated) {
                            let _ = action.set_text(name);
                        }
                    }
                }
            }
        }
    }
}

pub fn chinese() -> bool {
    CHINESE.load(Ordering::Relaxed)
}

pub fn label(en: &'static str, zh: &'static str) -> &'static str {
    if chinese() {
        zh
    } else {
        en
    }
}
