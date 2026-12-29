# MeetNote Community 单机试用版

基于 Meetily Community v0.5.1（f175a69），独立分支 feature/20261225-feishu-community。保留原版 MIT 许可。后续路线见 [长期规划](COMMUNITY-ROADMAP.md)。

## 第一次运行

1. 在引导页下载支持中文的多语言 Whisper 转写模型。转写需要模型，实时摘录使用本地规则，不调用生成式模型。上游会后模型总结有独立设置，使用云提供商前请检查数据范围。
2. 本机录音需要麦克风和系统音频权限。先征得参会人同意。程序可能采集其他应用的声音。默认录音目录为 ~/Movies/meetnote-community-recordings，应用标识为 local.meetnote.community。
3. 打开「设置 → 通用 → 飞书账号」，首次在「高级设置 · 自定义应用」填写凭证，点击「一键飞书登录」。旧版 CLI 连接不会自动转为个人登录，需重新授权。仅本地模式不查询飞书。
4. 国内版自有应用登记回调 http://127.0.0.1:48764/callback ，开通用户身份权限 offline_access、vc:meeting.meetingevent:read。仅需同步时开通 docx:document，勾选云文档权限重新授权，再单独开启同步。输入自己的 App ID 和 App Secret，浏览器完成授权。凭据保存在本机 macOS 钥匙串，临近到期按需刷新。刷新权限失效时重新授权。退出清除个人令牌，保留本机应用配置。退出后可在高级设置中选择「忘记应用配置」删除密钥。不要分发共享应用密钥。
5. Mac 待机时每分钟检查飞书客户端进程，运行期间每 15 分钟后台查询一次。进程只用于节省额度，不代表参会状态。网页版可手动刷新，刚入会可在首页手动刷新。单场自动关联，多场手选。名单只代表查询时快照。录音须本人主动开始。启用自动停止时，录音开始会重新核对所选会议，没有预选时只接受唯一活跃会议。之后每 30 秒查询一次。两次连续有效结果均缺少原会议 ID 时停止并保存。首次缺席时可点「继续录音」关闭本场自动停止。请求失败、数据异常、重新入会时取消本轮倒计时。未成功关联时请手动停止，电脑休眠或网络中断会延迟检测。
6. 用户点击开始录音。每 30 秒从已有转写中提取关键词及原句，每 2 分钟刷新议题、决策、待办候选。停止后本地保存成功时重新计算，历史会议顶部展开「会中摘录」。候选需人工核对。网页视图本地存储保存摘录和关联信息，侧栏删除本地会议时清理，云文档不随之删除。
7. 同步默认关闭。提前勾选后，关联会议停止且转写非空时在当前用户云空间创建文档，写入规则摘录，可能包含原话。未上传音频，不主动分享。文档权限以租户设置为准。失败不盲目重建，先查云空间，可能有空文档。无后台队列，等待同步完成再关闭。勿在录制或同步中切换 CLI 账户。测试企业仅使用虚构数据。

## 验收与限制

- 用测试会议说「讨论上线计划。决定周五发布。小王负责跟进。」等待 2 分钟，检查摘录和候选。停止后在历史页核对，可选检查云文档是否仅创建一次。断网或无权限仍应可以本地录音。
- 摘录为新增功能，独立于上游的会后生成总结，不等待上游模型，也不回写后续编辑。没有自动邀请机器人、自动开录、声纹识别或飞书任务派发。
- 在 frontend 运行 pnpm exec tsc --noEmit、node tests/community/test.cjs、bun test tests/hooks/meeting-details-refresh.test.tsx tests/hooks/paginated-transcripts.test.tsx tests/lib/transcription-model-readiness.test.ts。仓库根目录运行 cargo test -p meetily --lib feishu::tests。
- 构建参考 [上游文档](BUILDING.md)。本机使用完整 Xcode、pnpm 9.15.9、Rust 1.101、CMake。若本机 OpenSSL 4 与 llama.cpp 的 HTTP 库不兼容，给 CMAKE_PROJECT_INCLUDE 指定一个仅含 set(LLAMA_OPENSSL OFF CACHE BOOL "Local inference helper" FORCE) 的 cmake 文件。建议给 llama-helper 单独指定 --target-dir target/helper，避免新 Cargo 与 Tauri 的输出目录冲突。按上游说明暂存 helper 后在 frontend 执行 pnpm exec tauri build --debug --bundles app。
- 此次试用构建使用本机 Homebrew FFmpeg，依赖本机动态库。分发前需换回独立 FFmpeg，完成应用签名、公证、模型及权限实测。

## 本机验证记录

Apple Silicon。前端生产构建、TypeScript 检查、模拟同步测试、15 项上游前端测试和 2 项 Rust 飞书测试通过。未实测音频权限、转写质量、OAuth、真实名单或文档写入。未使用真实会议数据。

本机默认命令行工具和 Xcode SDK 不一致，直接执行 tauri build 时 Whisper 和 ONNX Runtime 构建失败。首次构建通过设置 DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer 选择 Xcode，未修改全局 xcode-select。已在 frontend 完成 pnpm build 和两个 sidecar 准备后，从仓库根目录执行以下命令。

~~~sh
cargo build --locked -p meetily --bins --features tauri/custom-protocol
cd frontend
pnpm exec tauri bundle --debug --bundles app --config '{"bundle":{"macOS":{"minimumSystemVersion":"14.2"}}}'
~~~

本次 Tauri 在 xattr 步骤中断，已生成的包内容完整。对包内 ffmpeg、llama-helper 和主程序使用本机临时签名，主程序使用 src-tauri/entitlements.plist。codesign --verify --deep --strict 校验通过，打开应用后独立数据库初始化成功，包内 FFmpeg 8.0.1 可执行。仅适用于本机试用，未公证。

## 重置和卸载（macOS）

0.6.5 起可从「设置 → 数据与隐私」选择清理缓存、重置或卸载。使用安装至 /Applications 或 ~/Applications 的 MeetNote Community.app 执行卸载。退出后自动移至废纸篓，默认保留录音。若选择清理默认录音目录，会移动整个目录，包含手工放入的文件。自定义录音位置不参与清理。以下为手工操作方法。

1. 如果只需要解除飞书绑定，在「设置 → 通用 → 飞书账号」退出登录，再展开「高级设置」选择「忘记应用配置」。0.6.3 及更早版本从侧栏进入。若已卸载，可在「钥匙串访问」搜索 `local.meetnote.community.feishu`，只移除该服务的 `oauth` 和 `application` 项（若存在）。不要删除飞书客户端或其他应用的凭证。本机清理不会撤销飞书端授权。
2. 先确认所有会议已保存，备份要保留的逐字稿、录音和纪要。用 ⌘Q 完全退出。卸载时移走「应用程序」里的 MeetNote Community.app，弹出已挂载的安装盘。仅重置可保留应用。
3. Finder 按 ⇧⌘G 逐项定位，建议先移到备份目录。移走以下四项会清空应用历史、模型和偏好。需要保留模型时先单独备份第一项内的 models 目录。
   - `~/Library/Application Support/local.meetnote.community`
   - `~/Library/WebKit/local.meetnote.community`
   - `~/Library/Caches/local.meetnote.community`
   - `~/Library/Preferences/local.meetnote.community.plist`
4. 彻底清理时另查 `~/Movies/meetnote-community-recordings`、自选录音目录与导出位置。仅移走确认属于本应用且不再需要的文件。保留录音时跳过此步。不会删除已同步的云文档或浏览器中的飞书登录状态。
5. 如需重置系统权限，单独到系统设置的隐私与安全性管理麦克风、屏幕与系统音频录制。再次启动应进入首次设置。验证备份无误后再决定是否永久清除。

## DMG 布局

先运行 `bash scripts/build-uninstaller.sh` 生成独立卸载器，再用 dmgbuild 2.0.0，在仓库根目录执行 `dmgbuild -s scripts/community-dmg.py "MeetNote Community 0.6.6" MeetNote-Community-0.6.6-arm64.dmg`。输入为已签名的 target/debug/bundle/macos/MeetNote Community.app。

安装盘下方的 Uninstall MeetNote 可在主程序已被移除后清理残留。先退出应用，确认清理目标后再操作。它只处理标准安装路径下标识匹配的应用、当前用户的本地数据和飞书凭证。录音目录默认保留。钥匙串删除无法通过废纸篓撤回。
