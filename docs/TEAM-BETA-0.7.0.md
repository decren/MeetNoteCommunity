# MeetNote Community 0.7.0 内测说明

适用 Apple Silicon Mac，最低系统版本 14.2。当前为临时签名的开发构建，未公证，Gatekeeper 检查未通过，暂缓全员分发。不要关闭系统安全保护。

## 首次使用
- 先下载 Whisper Small（约 466 MB）。完成后可直接继续，录音、转写和规则摘录无需 Ollama、Python 或飞书账号。
- 如需本机 AI 完整纪要，按需下载摘要模型。测试使用已存在的 Qwen3.5 2B GGUF，约 1.2 GB。配置外部 API 前先确认逐字稿允许外发。
- 飞书绑定可选。勿分发 App Secret。未配置专属凭证的同事使用本地模式，不会自动检测离会，请手动停止录音。测试企业只用模拟会议。
- 征得参会人同意后录音。确认麦克风与系统音频权限。说话人自动标注脚本不包含在内测包中。
- 卸载前退出应用，使用安装盘内的 Uninstall MeetNote。默认保留录音。

## 验证记录
- 前端与 Rust 开发构建、社区版测试、DMG 校验、应用和卸载器签名完整性通过。
- scripts/check-team-beta.sh 在本机使用临时 HOME 和系统 PATH 检查四个可执行文件的动态链接、合成音频 AAC/MP4 编解码、卸载器自检及内置 llama-helper 的中文生成。未调用外部模型服务。
- 未验证全新 Mac 的首次下载、权限弹窗、实际会议录音及离会自动停录。发布前需 Developer ID 签名、公证和隔离下载测试。共享应用凭据管理尚未解决。
- 先执行 bash scripts/build-portable-ffmpeg.sh，再在项目已完成前端及原生构建、具备签名模板和 dmgbuild 环境后执行 bash scripts/package-team-beta.sh。打包脚本使用临时签名，不用于生产发布。
