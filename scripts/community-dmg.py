"""Run from repository root with dmgbuild 2.0.0 -s scripts/community-dmg.py."""
from pathlib import Path

app = Path(defines.get("app", "target/debug/bundle/macos/MeetNote Community.app")).resolve(strict=True)
helper = Path("target/Uninstall MeetNote.app").resolve(strict=True)
files = [str(app), str(helper)]
symlinks = {"Applications": "/Applications"}
window_rect = ((180, 180), (660, 430))
icon_locations = {app.name: (180, 110), "Applications": (480, 110), helper.name: (330, 305)}
icon_size = 112
text_size = 14
default_view = "icon-view"
arrange_by = None
format = "UDZO"
