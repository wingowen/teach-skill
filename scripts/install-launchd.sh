#!/usr/bin/env bash
# 把本站点的静态文件服务挂为 macOS 用户级 launchd 后台任务：开机自启、崩溃重启。
# 仅托管静态文件，不写后端接口。用法：bash scripts/install-launchd.sh
set -euo pipefail

LABEL="local.teach-skill.static-site"
SITE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
AGENT_DIR="$HOME/Library/LaunchAgents"
PLIST="$AGENT_DIR/$LABEL.plist"
TMPL="$SITE_ROOT/scripts/launchd.plist.tmpl"
LOG_DIR="$SITE_ROOT/logs"

# 选一个稳定的 python3：优先 Homebrew，退回 /usr/bin/python3
PY="$(command -v /opt/homebrew/bin/python3 || true)"
[ -z "$PY" ] && PY="/usr/bin/python3"

mkdir -p "$AGENT_DIR" "$LOG_DIR"

# 展开模板里的路径占位与解释器路径
sed -e "s|__SITE_ROOT__|$SITE_ROOT|g" -e "s|__PYTHON__|$PY|g" "$TMPL" > "$PLIST"

# 若已有旧任务先卸载
launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
launchctl kickstart -k "gui/$(id -u)/$LABEL"

echo "已安装常驻任务：$PLIST"
echo "python: $PY"
echo "站点根：$SITE_ROOT"
echo "访问： http://127.0.0.1:9999/  （Tailscale: http://100.123.177.71:9999/）"
