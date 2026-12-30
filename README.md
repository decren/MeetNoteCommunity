# MeetNote Community

**简体中文** · [English](README.en.md)

**为中文会议和飞书协作改进的本地会议纪要工具** · macOS 14.2+ · Apple Silicon · 0.7.2 内测

一人安装，其他人照常开会。MeetNote 从你的 Mac 采集麦克风和系统声音，在本机生成带时间戳的字幕。会中可以看重点，会后可以回查原话、整理决策和待办。无需邀请会议机器人，也无需购买飞书智能纪要额度。

[源码安装](#源码安装) · [第一次开会](#第一次开会) · [飞书设置](#飞书设置) · [开发路线图](docs/COMMUNITY-ROADMAP.md)

## 一场会议能得到什么

| 时间 | 看到的内容 | 如何使用 |
|---|---|---|
| 说话时 | 持续追加的逐字稿和时间戳 | 检查自己和远端参会人的声音是否都被识别。延迟取决于设备、模型和语音停顿 |
| 每 30 秒 | 关键词和重点原句 | 快速回看刚才讨论了什么 |
| 每 2 分钟 | 议题线索、决策和待办候选 | 及时确认负责人、交付物和截止时间 |
| 会后 | 本地录音、可检索的历史记录、按需生成的 AI 纪要 | 回到原话核对结论，编辑后再分享 |

前两种定时摘录直接使用本地规则，无需大语言模型。规则可能把提议当成决定，也可能漏掉隐含的任务。对外分享前请人工核对。

## 相比上游 Meetily Community 改了什么

对照基线为 [Meetily Community 0.5.1 · f175a69](https://github.com/Zackriya-Solutions/meetily/tree/f175a69)。本仓库是独立分支，以下比较只针对该快照，不涉及后续上游版本或 Pro 版。

上游已经提供本地录音、音频导入、Whisper / Parakeet 转写、历史会议搜索、重新转写和多种摘要模型。我们保留这些能力，重点做了以下改动。

| 场景 | 本分支的改进 | 使用边界 |
|---|---|---|
| 中文开会 | 中英文界面可跟随系统，会议语言独立设置。增加中文引导和 Whisper Small 推荐 | 最新源码在中文导入和重新转写时过滤 Parakeet 和英文专用模型。此前的 0.7.1 安装包仍需手选模型 |
| 会中跟进 | 增加按固定间隔更新的重点、议题、决策和待办面板 | 摘录来自逐字稿，识别错误会影响结果 |
| 飞书会议 | 增加 OAuth 登录、本机钥匙串存储、会议检测、关联和离会停录倒计时 | 需要授权并成功关联会议，录音仍由本人手动开始 |
| 会后同步 | 可选将重点原句和行动候选写入个人飞书云空间 | 需单独授权并开启。不会自动向群发消息或写入项目多维表格 |
| 复用开发工具 | 可调用已登录的 Codex CLI 或 Claude Code，编辑预览后另存 Markdown | 需要逐次确认，可能产生费用。Claude Code 在测试环境遇到过 403 |
| 说话人区分 | 支持导入 speakers.json，将说话人编号标到逐字稿上 | 自动分离需额外脚本，不能仅凭参会名单自动认出真实姓名 |
| 数据管理 | 增加数据与隐私设置、独立数据目录和内测包卸载工具 | 默认保留录音，删除前请备份 |

## 需要安装哪些模型

- **只要字幕和会中重点**：首次联网下载 Whisper Small 多语言版（约 466 MB）。无需 Ollama、Python、飞书账号或大语言模型。
- **希望会后生成完整纪要**：可再下载本机摘要模型，例如 Qwen3.5 2B（约 1.2 GB）。模型就绪后，本地转写和本地摘要可离线使用。
- **已经使用 Codex 或 Claude**：在历史会议中选择对应 CLI，确认后交给工具处理带时间戳的逐字稿。上限 5 万字符，最多等待 3 分钟。离开预览前请另存 Markdown。CLI 在本机启动，内容仍可能传到外部服务。

## 安装方式

[GitHub Releases](https://github.com/decren/MeetNoteCommunity/releases) 提供通过构建测试的预发布包。请核对版本，选择 Apple Silicon DMG 和同版 SHA256SUMS.txt，在下载目录执行 `shasum -a 256 -c SHA256SUMS.txt`。校验通过后打开 DMG，将应用拖到 Applications。临时签名无法证明开发者身份，系统仍可能拦截，请勿关闭安全保护。

### Homebrew 源码安装

需要完整 Xcode、网络连接和足够的磁盘空间。首次安装会编译 Rust、FFmpeg 和前端。若提示 untrusted tap，先阅读[配方](https://github.com/decren/homebrew-tap/blob/main/Formula/meetnote-community.rb)，确认后运行 `brew trust --formula decren/tap/meetnote-community` 再重试。

```bash
brew tap decren/tap
brew install --build-from-source decren/tap/meetnote-community
brew test decren/tap/meetnote-community
meetnote-community
```

## 源码安装

当前 DMG 尚未通过 Apple 公证。请保留系统安全保护。有开发环境的同事可按下面的步骤在自己的 Mac 编译。首次构建需要联网和足够的磁盘空间，可能超过半小时。

1. 准备 完整 Xcode（首次打开并完成组件安装，终端执行 `xcodebuild -version` 应显示版本号。仅安装 Command Line Tools 无法编译音频依赖 cidre）、[Rust stable](https://rustup.rs/)、Node.js 22、CMake、pnpm 9.15.9。可用 Homebrew 安装 CMake，使用 `npm install -g pnpm@9.15.9` 安装 pnpm。
2. 在终端执行以下命令。脚本会安装锁定的前端依赖、下载并校验 FFmpeg 源码、编译 FFmpeg 和 llama-helper，然后构建本地发布版应用。

```bash
git clone https://github.com/decren/MeetNoteCommunity.git
cd MeetNoteCommunity
bash scripts/mac-source.sh
```

3. 成功后 Finder 会选中 `target/release/bundle/macos/MeetNote Community.app`。退出旧版后将新应用复制到“应用程序”。请勿关闭系统安全保护。

## 第一次开会

1. 在 macOS「系统设置 → 隐私与安全性」中允许麦克风和系统音频采集。建议戴耳机，关闭其他应用的声音和通知。录音会包含系统播放的其他声音，文件 audio.mp4 只保存声音。
2. 首页将会议语言设为中文，选择 Whisper Small 多语言版。征得参会人同意后手动开始录音，先用模拟会议试录两分钟。
3. 确认双方字幕正常，结束后检查录音已停止并保存。打开历史会议，点击中栏「录音」进入对应目录。默认位置为 `~/Movies/meetnote-community-recordings/`。
4. 如果中文被识别成英语，先备份原会议，再选「重新转写」和中文多语言模型。检查逐字稿后再生成纪要。只改界面语言或重新生成摘要不会纠正旧字幕。

## 飞书设置

打开「设置 → 通用 → 飞书账号」，在高级设置中配置自己的飞书应用，按界面提示配置 OAuth 回调和权限后完成浏览器授权。单机版无需 lark-cli。不要把 App Secret、令牌或授权回调链接发到群里。

- **检测到会议**后，确认关联并手动开始录音。未绑定也可以录音，结束时需手动停止。
- **离会或会议结束**后，开启了自动停录的关联会议会进入 30 秒倒计时，复核后停止。可以选择继续录音。若网络异常或会议状态不明，程序会继续录音并重试，请及时手动检查。
- **云文档同步**单独开启。仅在允许外发的会议中使用。测试企业请使用模拟数据。

## 开发与反馈

[单机版设计](docs/COMMUNITY-V1.md) · [构建说明](docs/BUILDING.md) · [架构](docs/architecture.md) · [反馈问题](https://github.com/decren/MeetNoteCommunity/issues)

反馈请附 macOS 版本、芯片、所选模型、会议语言和复现步骤。仓库公开，请勿上传真实会议内容、数据库、密钥或未脱敏截图。

感谢 [Zackriya Solutions 和 Meetily 社区](https://github.com/Zackriya-Solutions/meetily)。本项目沿用 [MIT 许可证](LICENSE.md)，保留上游版权声明。第三方模型和工具适用各自的许可。
