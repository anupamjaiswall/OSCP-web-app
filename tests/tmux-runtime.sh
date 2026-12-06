#!/usr/bin/env bash
# Headless runtime check: tmux must parse the actual installed config + colors.
# Also tests clipboard helper dispatch with a fake X11 clipboard, not the user's GUI.
set -euo pipefail
root="$(cd -- "$(dirname -- "$0")/.." && pwd)"
# Roast #690 (Round 2): the skip is printed distinctly as SKIPPED (not a
# silent pass), and it FAILS in CI, where tmux is a declared dependency.
command -v tmux >/dev/null || { echo 'SKIPPED: tmux not installed; tmux runtime gate did not run' >&2; if [ "${CI:-}" = "true" ]; then echo 'SKIPPED is a failure in CI: tmux is a declared dependency of the workflow' >&2; exit 1; fi; exit 0; }
tmp="$(mktemp -d)"
sock="oscp-ci-$$"
cleanup() { HOME="$tmp" tmux -L "$sock" kill-server >/dev/null 2>&1 || true; rm -rf -- "$tmp"; }
trap cleanup EXIT
mkdir -p "$tmp/bin" "$tmp/oscp/logs" "$tmp/fakebin"
for name in clipboard.sh tmux-mouse.conf tmux-start-log.sh tmux-log.sh; do
  cp "$root/tmux/$name" "$tmp/bin/$name"
done
chmod +x "$tmp/bin/"*.sh
cp "$root/tmux/tmux.conf" "$tmp/.tmux.conf"
cp "$root/tmux/tmux-theme.conf" "$tmp/.tmux-theme.conf"
export HOME="$tmp"
export TERM=xterm-256color
tmux -L "$sock" -f "$tmp/.tmux.conf" new-session -d -s oscp_test
[[ "$(tmux -L "$sock" show-options -gv prefix)" == "C-a" ]]
[[ "$(tmux -L "$sock" show-options -sv set-clipboard)" == "on" ]]  # terminal OSC52 fallback enabled
tmux -L "$sock" show-options -gv status-left | grep -q 'OSCP'
tmux -L "$sock" show-options -gv pane-active-border-style | grep -q 'colour37'
tmux -L "$sock" list-keys -T copy-mode-vi y | grep -q 'copy-pipe-and-cancel'
tmux -L "$sock" list-keys -T copy-mode-vi Y | grep -q 'copy-pipe-and-cancel'
tmux -L "$sock" list-keys -T copy-mode-vi MouseDragEnd1Pane | grep -q 'copy-pipe-and-cancel'
tmux -L "$sock" list-keys -T prefix '|' | grep -q 'split-window -h'
tmux -L "$sock" list-keys -T prefix '-' | grep -q 'split-window -v'
tmux -L "$sock" source-file "$tmp/.tmux.conf"
# Roast #688 (Round 2): tmux-splits.conf used to be verified only by string
# comparison — load it on the throwaway server so a bad option or key
# binding fails here, not when a human loads it.
tmux -L "$sock" source-file "$root/tmux/tmux-splits.conf"

# Fake clipboard executable: prove the selection reaches CLIPBOARD and can be read.
cat > "$tmp/fakebin/xclip" <<'XCLIP'
#!/usr/bin/env bash
set -euo pipefail
if [[ " $* " == *" -out "* ]]; then
  cat "$OSCP_TEST_CLIP"
else
  cat > "$OSCP_TEST_CLIP"
fi
XCLIP
chmod +x "$tmp/fakebin/xclip"
export PATH="$tmp/fakebin:$PATH"
export OSCP_TEST_CLIP="$tmp/clipboard.txt"
export DISPLAY=:88
export XDG_SESSION_TYPE=x11
unset WAYLAND_DISPLAY
printf 'OSCP-CLIPBOARD-ROUNDTRIP' | "$tmp/bin/clipboard.sh" copy
[[ "$("$tmp/bin/clipboard.sh" paste)" == 'OSCP-CLIPBOARD-ROUNDTRIP' ]]
echo 'PASS: tmux config/theme/keys parse, and desktop clipboard helper X11 dispatch works.'

# Roast #575, second block: the installer --check path and the target.sh
# dry-run. Neither touches the network, apt, or a live tmux server:
# --check only reports (clipboard check failure is tolerated with || true
# inside install.sh), and target.sh with no/invalid args exits 2 with
# usage before creating any session.
if ! HOME="$tmp" DISPLAY= WAYLAND_DISPLAY= XDG_SESSION_TYPE= bash "$root/tmux/install.sh" --check >"$tmp/install-check.log" 2>&1; then
  echo 'install.sh --check failed:' >&2; cat "$tmp/install-check.log" >&2; exit 1
fi
grep -q 'Clipboard environment:' "$tmp/install-check.log"
grep -q 'tmux socket directory for new servers:' "$tmp/install-check.log"
if bash "$root/tmux/target.sh" >"$tmp/target-noargs.log" 2>&1; then echo 'target.sh with no args must exit non-zero' >&2; exit 1; fi
grep -q 'Usage: target.sh' "$tmp/target-noargs.log"
if bash "$root/tmux/target.sh" 'bad label!' >"$tmp/target-badlabel.log" 2>&1; then echo 'target.sh must reject an invalid label' >&2; exit 1; fi
grep -q 'Invalid target label' "$tmp/target-badlabel.log"
for script in fix-tmux-prefix.sh clean-logs.sh tmux-start-log.sh tmux-log.sh; do
  bash -n "$root/tmux/$script" || { echo "$script fails bash syntax check" >&2; exit 1; }
done
echo 'PASS: install.sh --check reports, target.sh dry-run rejects bad input, remaining helpers parse as bash.'
