# The app supplies an explicit allowlist, never user-entered shell commands.
parent=$1
action=$2
shift 2
i=0
while kill -0 "$parent" 2>/dev/null; do
  [ "$i" -lt 60 ] || exit 1
  sleep 1
  i=$((i+1))
done
trash_item() {
  if [ -x /usr/bin/trash ]; then
    /usr/bin/trash "$1"
  else
    /usr/bin/osascript -l JavaScript -e 'function run(args) { ObjC.import("Foundation"); if (!$.NSFileManager.defaultManager.trashItemAtURLResultingItemURLError($.NSURL.fileURLWithPath(args[0]),null,null)) throw Error("Trash failed"); }' "$1"
  fi
}
for item do
  if [ -e "$item" ] || [ -L "$item" ]; then
    trash_item "$item" || {
      /usr/bin/osascript -e 'on run argv' -e 'display alert "MeetNote Community" message ("未能移至废纸篓 / Could not move to Trash: " & item 1 of argv)' -e 'end run' "$item"
      exit 1
    }
  fi
done
if [ "$action" != cache ]; then
  /usr/bin/defaults delete local.meetnote.community 2>/dev/null || :
fi
