# MeetNote Community

[简体中文](README.md) · **English**

**Local meeting notes for Chinese-language meetings and Feishu** · macOS 14.2+ · Apple Silicon · 0.7.2 beta

Only the person taking notes needs to install MeetNote. Everyone else joins the call as usual. MeetNote captures microphone and system audio on your Mac and creates a timestamped transcript locally. Follow highlights during the call, then review the original wording before sharing decisions and action items. No meeting bot or Feishu AI meeting minutes credits are required.

[Build from source](#build-from-source) · [Your first meeting](#your-first-meeting) · [Connect Feishu](#connect-feishu) · [Roadmap](docs/COMMUNITY-ROADMAP.md)

## What to expect during a meeting

| When | What you see | What to check |
|---|---|---|
| As people speak | A live transcript with timestamps | Check that the transcript includes both sides of the call. Latency varies with hardware, model choice, and pauses in speech. |
| Every 30 seconds | Keywords and excerpts | Catch up on the most recent discussion. |
| Every 2 minutes | Possible topics, decisions, and action items | Confirm who agreed to do what and by when. |
| After the call | Local audio, searchable meeting history, and optional AI notes | Check the transcript and edit the notes before sharing. |

Both timed updates use local rules and work without a large language model. They can mistake a proposal for a decision or miss an implied task. Review the results before sharing them.

## Changes from Meetily Community

This independent fork is based on [Meetily Community 0.5.1 at f175a69](https://github.com/Zackriya-Solutions/meetily/tree/f175a69). The comparison below covers that snapshot only. Later upstream releases and Meetily Pro are outside its scope.

Meetily already included local recording, audio import, Whisper and Parakeet transcription, meeting search, retranscription, and a choice of summarization models. MeetNote builds on those features.

| Area | What MeetNote adds | Requirements and limits |
|---|---|---|
| Chinese transcription | English and Chinese interfaces with a system language option, an independent meeting language setting, and guidance for choosing Whisper Small | For Chinese imports and retranscription, the latest source filters out Parakeet and English-only models. In the earlier 0.7.1 DMG, select a multilingual model manually. |
| Live notes | A panel that periodically updates highlights, topics, decisions, and tasks | Transcription errors can affect the results. |
| Feishu meetings | OAuth sign-in, credentials in macOS Keychain, meeting detection and linking, and a countdown before recording stops | Requires authorization and a linked meeting. You start recording manually. |
| Feishu documents | Optional sync of excerpts and suggested tasks to your personal Feishu cloud space | Requires separate authorization and opt-in. Sync does not post to group chats or update project tables in Feishu Base. |
| Developer tools | Editable previews from Codex CLI or Claude Code, with Markdown export | Confirm each request. Provider charges may apply. Claude Code returned HTTP 403 in our test environment. |
| Speaker labels | Import `speakers.json` to label transcript segments with speaker numbers | Automatic speaker separation requires a separate script. The participant list alone cannot identify voices by name. |
| Data management | Data and privacy settings, a separate data directory, and an uninstaller in the beta disk image | The uninstaller keeps recordings by default. Back up important files before deleting data. |

## Choose your models

- **Live captions and highlights:** Download multilingual Whisper Small (about 466 MB) on first use. This setup works without Ollama, Python, a Feishu account, or an LLM.
- **Full AI notes on your Mac:** Download a local summarization model such as Qwen3.5 2B (about 1.2 GB). Once the models are installed, local transcription and summarization work offline.
- **Codex CLI or Claude Code:** Install and sign in to your preferred tool. Open a past meeting, select the tool, and confirm before sending the timestamped transcript. Each request accepts up to 50,000 characters and times out after three minutes. Save the preview as Markdown before leaving. A CLI running on your Mac may send content to an external service.

## Installation options

Check [GitHub Releases](https://github.com/decren/MeetNoteCommunity/releases) for tested prerelease builds. Download the Apple Silicon DMG and SHA256SUMS.txt from the same release. Run `shasum -a 256 -c SHA256SUMS.txt` in the download directory. If verification succeeds, open the DMG and drag the app into Applications. Ad-hoc signing does not authenticate the publisher. Keep Gatekeeper enabled.

### Homebrew source install

Requires full Xcode, network access and free disk space. If Homebrew reports an untrusted tap, review the [formula](https://github.com/decren/homebrew-tap/blob/main/Formula/meetnote-community.rb) before running `brew trust --formula decren/tap/meetnote-community` and retrying.

```bash
brew tap decren/tap
brew install --build-from-source decren/tap/meetnote-community
brew test decren/tap/meetnote-community
meetnote-community
```

## Build from source

The current DMG has not been notarized by Apple. Keep macOS security protections enabled. If you have a development environment, you can build the app locally. The first build requires internet access and free disk space and may take more than 30 minutes.

1. Install **full Xcode**, launch it, and finish installing its components. Run `xcodebuild -version` to verify the installation. Command Line Tools alone cannot build the `cidre` audio dependency. Also install [stable Rust](https://rustup.rs/), Node.js 22, CMake, and pnpm 9.15.9. You can install CMake with Homebrew and pnpm with `npm install -g pnpm@9.15.9`.
2. Run the commands below. The script installs the locked frontend dependencies, downloads and verifies the FFmpeg source, compiles FFmpeg and llama-helper, and builds a local release app.

```bash
git clone https://github.com/decren/MeetNoteCommunity.git
cd MeetNoteCommunity
bash scripts/mac-source.sh
```

3. When the build succeeds, Finder selects `target/release/bundle/macos/MeetNote Community.app`. Quit any older version before copying the new app to Applications.

## Your first meeting

1. In **System Settings → Privacy & Security**, allow microphone and system audio capture. Wear headphones and mute other apps and notifications. The recording can include other sounds playing on your Mac. The file `audio.mp4` contains audio only.
2. For a Chinese-language meeting, choose **Chinese** on the home screen and select multilingual Whisper Small. Get everyone's consent, then start recording manually. Try a two-minute practice call first.
3. Check that captions appear for both sides. At the end, verify that recording has stopped and the meeting was saved. Open the meeting from your history and click **Recording** in the middle panel to open its folder. The default location is `~/Movies/meetnote-community-recordings/`.
4. If Chinese speech appears as English text, back up the meeting, then retranscribe the audio with Chinese selected and a multilingual Whisper model. Check the transcript before generating notes. Changing the interface language or regenerating a summary leaves the original transcript unchanged.

## Connect Feishu

Open **Settings → General → Feishu Account**. Enter your own app credentials under advanced settings, configure the OAuth callback and permissions as shown, and authorize in your browser. The standalone app works without lark-cli. Keep app secrets, tokens, and authorization callback URLs out of chat messages.

- **Meeting detection:** Confirm the detected meeting and start recording manually. You can also record without connecting Feishu. In that case, stop recording manually.
- **Automatic stop:** When enabled for a linked meeting, leaving the call or ending the meeting starts a 30-second countdown. MeetNote checks the meeting status again before stopping. You can choose to keep recording. If the network fails or the status is unclear, recording continues while MeetNote retries. Check the recording indicator yourself.
- **Cloud sync:** Enable document sync separately and only for meetings approved for external sharing. Use simulated data in test tenants.

## Development and feedback

[Standalone design](docs/COMMUNITY-V1.md) · [Build guide](docs/BUILDING.md) · [Architecture](docs/architecture.md) · [Report an issue](https://github.com/decren/MeetNoteCommunity/issues)

Include your macOS version, chip, model, meeting language, and steps to reproduce the issue. This repository is public. Keep real meeting content, databases, credentials, and unredacted screenshots out of reports.

Thanks to [Zackriya Solutions and the Meetily community](https://github.com/Zackriya-Solutions/meetily). MeetNote retains the upstream copyright notice and [MIT license](LICENSE.md). Third-party models and tools have their own licenses.
