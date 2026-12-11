#!/bin/bash
set -euo pipefail

echo "========================================="
echo "OpenWrt 25.12 DIY2 开始"
echo "========================================="

# ==================================================
# 1. 自适应网口
# 第一张网卡作为 WAN，其余网卡作为 LAN
# 只有一张网卡时作为 LAN
# ==================================================
echo "配置 x86 自适应网口"

BOARD_D_PATH="target/linux/x86/base-files/etc/board.d"
mkdir -p "$BOARD_D_PATH"

cat > "$BOARD_D_PATH/02_network" << 'EOF'
#!/bin/sh

. /lib/functions.sh
. /lib/functions/uci-defaults.sh

board_config_update

ALL_ETH=$(
    ls /sys/class/net/ 2>/dev/null \
        | grep -E '^eth[0-9]+$' \
        | sed 's/^eth//' \
        | sort -n \
        | sed 's/^/eth/' || true
)

if [ -n "$ALL_ETH" ]; then
    COUNT=$(printf '%s\n' "$ALL_ETH" | wc -l)
else
    COUNT=0
fi

if [ "$COUNT" -ge 2 ]; then
    WAN_PORT=$(printf '%s\n' "$ALL_ETH" | head -n 1)
    LAN_PORTS=$(printf '%s\n' "$ALL_ETH" | tail -n +2 | tr '\n' ' ')

    ucidef_set_interfaces_lan_wan "$LAN_PORTS" "$WAN_PORT"

elif [ "$COUNT" -eq 1 ]; then
    ucidef_set_interface_lan "$ALL_ETH"

else
    echo "未找到 eth 网口"
fi

board_config_flush

exit 0
EOF

chmod +x "$BOARD_D_PATH/02_network"

if [ ! -x "$BOARD_D_PATH/02_network" ]; then
    echo "错误：网口配置文件创建失败"
    exit 1
fi

echo "网口配置文件创建完成"

# ==================================================
# 2. 默认 LAN IP
# ==================================================
echo "设置默认 LAN IP：192.168.5.1"

LAN_CONFIG="package/base-files/files/bin/config_generate"

if [ ! -f "$LAN_CONFIG" ]; then
    echo "错误：未找到 LAN 配置文件：$LAN_CONFIG"
    exit 1
fi

if grep -q '192\.168\.1\.1' "$LAN_CONFIG"; then
    sed -i 's/192\.168\.1\.1/192.168.5.1/g' "$LAN_CONFIG"
elif grep -q '192\.168\.5\.1' "$LAN_CONFIG"; then
    echo "LAN IP 已经是 192.168.5.1"
else
    echo "错误：未找到预期的默认 LAN IP，停止修改"
    exit 1
fi

if ! grep -q '192\.168\.5\.1' "$LAN_CONFIG"; then
    echo "错误：LAN IP 修改失败"
    exit 1
fi

echo "默认 LAN IP 设置完成"

# ==================================================
# 3. 默认时区
# ==================================================
echo "设置 Asia/Shanghai 时区"

TIMEZONE_DIR="package/base-files/files/etc/uci-defaults"
mkdir -p "$TIMEZONE_DIR"

cat > "$TIMEZONE_DIR/99-timezone" << 'EOF'
#!/bin/sh

uci set system.@system[0].timezone='CST-8'
uci set system.@system[0].zonename='Asia/Shanghai'
uci commit system

exit 0
EOF

chmod +x "$TIMEZONE_DIR/99-timezone"

if [ ! -x "$TIMEZONE_DIR/99-timezone" ]; then
    echo "错误：时区配置文件创建失败"
    exit 1
fi

echo "默认时区配置完成"

# ==================================================
# 4. 清理 Go Cache
# ==================================================
echo "清理 Go 模块缓存"

rm -rf dl/go-mod-cache

# ==================================================
# 5. 替换 Golang 27.x
# ==================================================
echo "配置 Golang 27.x"

GO_REPO="https://github.com/sbwml/packages_lang_golang"
GO_BRANCH="27.x"
GO_PATH="feeds/packages/lang/golang"

rm -rf "$GO_PATH"
mkdir -p "$(dirname "$GO_PATH")"

git clone --depth 1 \
    --branch "$GO_BRANCH" \
    "$GO_REPO" \
    "$GO_PATH"

GO_MAKEFILE="$GO_PATH/golang/Makefile"

if [ ! -f "$GO_MAKEFILE" ]; then
    echo "错误：未找到 Golang Makefile"
    exit 1
fi

if ! grep -qE '^GO_VERSION_MAJOR_MINOR:=1\.27([[:space:]]|$)' "$GO_MAKEFILE"; then
    echo "错误：Golang 仓库版本不是预期的 1.27 系列"
    grep -E 'GO_VERSION_MAJOR_MINOR|GO_VERSION_PATCH' "$GO_MAKEFILE" || true
    exit 1
fi

echo "Golang 27.x 版本确认完成"
grep -E 'GO_VERSION_MAJOR_MINOR|GO_VERSION_PATCH' "$GO_MAKEFILE"

# ==================================================
# ==================================================
# 6. SmartDNS：使用 DIY1 获取的自定义软件包
#
# DIY1 本地源码：
# package/openwrt-passwall-packages
# package/luci-app-smartdns
#
# 移除官方 Feed 中的同名软件包，避免重复扫描。
# ==================================================
echo "配置 SmartDNS 自定义软件包"

# 移除官方 SmartDNS 核心软件包
rm -rf feeds/packages/net/smartdns
rm -rf package/feeds/packages/smartdns

# 移除官方 SmartDNS LuCI 应用
rm -rf feeds/luci/applications/luci-app-smartdns
rm -rf package/feeds/luci/luci-app-smartdns

# 确认 DIY1 获取的自定义源码存在
if [ ! -d "package/openwrt-passwall-packages" ]; then
    echo "错误：未找到 PassWall 软件包仓库"
    exit 1
fi

if [ ! -f "package/luci-app-smartdns/Makefile" ]; then
    echo "错误：未找到自定义 luci-app-smartdns"
    exit 1
fi

echo "SmartDNS 自定义软件包配置完成"

# ==================================================
# 7. Material Theme：使用 DIY1 获取的自定义主题
#
# DIY1 本地源码：
# package/luci-theme-material
#
# 移除官方 LuCI Feed 中的同名主题，
# 保留 DIY1 的本地 package 源码。
# ==================================================
echo "配置 Material Theme 自定义主题"

# 移除官方 LuCI Material 主题源码
rm -rf feeds/luci/themes/luci-theme-material

# 移除官方 Feed 安装生成的主题链接
rm -rf package/feeds/luci/luci-theme-material

# 确认 DIY1 获取的自定义主题源码存在
if [ ! -d "package/luci-theme-material/.git" ]; then
    echo "错误：未找到自定义 Material 主题 Git 仓库"
    exit 1
fi

if [ ! -f "package/luci-theme-material/Makefile" ]; then
    echo "错误：自定义 Material 主题缺少 Makefile"
    exit 1
fi

if [ ! -f "package/luci-theme-material/ucode/template/themes/material/header.ut" ] || \
   [ ! -f "package/luci-theme-material/ucode/template/themes/material/footer.ut" ]; then
    echo "错误：自定义 Material 主题缺少必要的 ucode 模板文件"
    exit 1
fi

echo "Material Theme 自定义主题配置完成"


# ==================================================
# 8. 安装 LuCI CPU 状态补丁
# ==================================================
echo "安装 LuCI CPU 状态补丁"

LUCI_STATUS_DIR="feeds/luci/modules/luci-mod-status"
STATUS_JS="$LUCI_STATUS_DIR/htdocs/luci-static/resources/view/status/include/10_system.js"
STATUS_ACL="$LUCI_STATUS_DIR/root/usr/share/rpcd/acl.d/luci-mod-status-index.json"

CPU_PATCH_DIR="../patches/luci-cpu-status"
CPU_STATUS_JS="$CPU_PATCH_DIR/10_system.js"
CPU_STATUS_ACL="$CPU_PATCH_DIR/luci-mod-status-index.json"

if [ ! -f "$STATUS_JS" ]; then
    echo "错误：未找到 LuCI 状态页面源文件：$STATUS_JS"
    exit 1
fi

if [ ! -f "$STATUS_ACL" ]; then
    echo "错误：未找到 LuCI 状态页面 ACL 文件：$STATUS_ACL"
    exit 1
fi

if [ ! -f "$CPU_STATUS_JS" ]; then
    echo "错误：未找到 CPU 状态 JS 补丁：$CPU_STATUS_JS"
    exit 1
fi

if [ ! -f "$CPU_STATUS_ACL" ]; then
    echo "错误：未找到 CPU 状态 ACL 补丁：$CPU_STATUS_ACL"
    exit 1
fi

install -m 0644 "$CPU_STATUS_JS" "$STATUS_JS"
install -m 0644 "$CPU_STATUS_ACL" "$STATUS_ACL"

echo "LuCI CPU 状态补丁安装完成"

# ==================================================
# DIY2 完成
# ==================================================
echo "========================================="
echo "OpenWrt 25.12 DIY2 执行完成"
echo "========================================="
