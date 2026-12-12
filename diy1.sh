#!/bin/bash
set -euo pipefail

echo "========================================="
echo "OpenWrt DIY1"
echo "========================================="

# ==================================================
# 通用克隆函数
# 获取上游最新代码，不固定提交版本
# ==================================================
clone_latest() {
    local repo="$1"
    local target="$2"

    if [ -e "$target" ]; then
        echo "ERROR：目标目录已存在：$target"
        exit 1
    fi

    echo "正在获取：$repo"

    git clone --depth 1 "$repo" "$target"

    if [ ! -d "$target/.git" ]; then
        echo "ERROR：仓库克隆失败：$repo"
        exit 1
    fi
}

# ==================================================
# 1. Argon Theme
# ==================================================
clone_latest \
    https://github.com/jerrykuku/luci-theme-argon.git \
    package/luci-theme-argon

clone_latest \
    https://github.com/jerrykuku/luci-app-argon-config.git \
    package/luci-app-argon-config

# ==================================================
# 2. Lucky
# ==================================================
clone_latest \
    https://github.com/gdy666/luci-app-lucky.git \
    package/lucky

# ==================================================
# 3. PassWall
# 保留 PassWall，不替换为 PassWall2
# ==================================================
clone_latest \
    https://github.com/Openwrt-Passwall/openwrt-passwall-packages.git \
    package/openwrt-passwall-packages

PASSWALL_SRC="package/luci-app-passwall-src"

clone_latest \
    https://github.com/Openwrt-Passwall/openwrt-passwall.git \
    "$PASSWALL_SRC"

mkdir -p package/luci-app-passwall

cp -a \
    "$PASSWALL_SRC/luci-app-passwall/." \
    package/luci-app-passwall/

rm -rf "$PASSWALL_SRC"

echo "PassWall 软件包安装完成"

# ==================================================
# 4. PowerOffDevice
# ==================================================
POWEROFF_SRC="package/luci-app-poweroffdevice-src"

clone_latest \
    https://github.com/sirpdboy/luci-app-poweroffdevice.git \
    "$POWEROFF_SRC"

mkdir -p package/luci-app-poweroffdevice

cp -a \
    "$POWEROFF_SRC/luci-app-poweroffdevice/." \
    package/luci-app-poweroffdevice/

rm -rf "$POWEROFF_SRC"

echo "PowerOffDevice 软件包安装完成"

# ==================================================
# 5. WrtPilot
# 使用自己的 WrtPilot 仓库
# ==================================================
WRTPILOT_SRC="package/luci-app-wrtpilot-src"

clone_latest \
    https://github.com/cheery-wen/WrtPilot.git \
    "$WRTPILOT_SRC"

mkdir -p package/luci-app-wrtpilot

cp -a \
    "$WRTPILOT_SRC/luci-app-wrtpilot/." \
    package/luci-app-wrtpilot/

rm -rf "$WRTPILOT_SRC"

echo "WrtPilot 软件包安装完成"

# ==================================================
# 6. OpenAppFilter (OAF)
# ==================================================
clone_latest \
    https://github.com/destan19/OpenAppFilter.git \
    package/oaf

# ==================================================
# 7. Disk Management
# 使用 OpenWrt 官方 feed 提供的 parted
# ==================================================
DISKMAN_SRC="package/luci-app-diskman-src"

clone_latest \
    https://github.com/lisaac/luci-app-diskman.git \
    "$DISKMAN_SRC"

mkdir -p package/luci-app-diskman

cp -a \
    "$DISKMAN_SRC/applications/luci-app-diskman/." \
    package/luci-app-diskman/

rm -rf "$DISKMAN_SRC"

echo "DiskMan 软件包安装完成"

# ==================================================
# 8. TimeControl
# 使用自己的独立仓库：
# cheery-wen/luci-app-timecontrol
# ==================================================
TIMECONTROL_SRC="package/luci-app-timecontrol-src"

clone_latest \
    https://github.com/cheery-wen/luci-app-timecontrol.git \
    "$TIMECONTROL_SRC"

mkdir -p package/luci-app-timecontrol

cp -a \
    "$TIMECONTROL_SRC/luci-app-timecontrol/." \
    package/luci-app-timecontrol/

rm -rf "$TIMECONTROL_SRC"

echo "TimeControl 软件包安装完成"
# ==================================================
# 9. LuCI 文件上传与 APK 安装
# 适配官方 OpenWrt 25.12 / APK
# ==================================================
RUN_SRC="package/luci-app-run-src"

clone_latest \
    https://github.com/wukongdaily/luci-app-run.git \
    "$RUN_SRC"

if [ ! -f "$RUN_SRC/luci-app-run/Makefile" ]; then
    echo "错误：未找到 luci-app-run 软件包 Makefile"
    exit 1
fi

mkdir -p package/luci-app-run

cp -a \
    "$RUN_SRC/luci-app-run/." \
    package/luci-app-run/

rm -rf "$RUN_SRC"

echo "LuCI 文件上传与 APK 安装功能源码获取完成"

# ==================================================
# 10. SmartDNS
# ==================================================
clone_latest \
    https://github.com/pymumu/luci-app-smartdns.git \
    package/luci-app-smartdns

# ==================================================
# 11. Material Theme
# 使用自己的 Material 主题仓库
#
# 直接放入 OpenWrt 本地 package 目录
# 与 luci-app-smartdns 采用相同接入方式
# ==================================================
clone_latest \
    https://github.com/cheery-wen/luci-theme-material.git \
    package/luci-theme-material

echo "Material 主题源码获取完成"

# ==================================================
# 12. OpenTomato Theme
# 使用自己的独立主题仓库
# 适配官方 OpenWrt 25.12
# ==================================================
clone_latest \
    https://github.com/cheery-wen/luci-theme-opentomato.git \
    package/luci-theme-opentomato

echo "OpenTomato 主题源码获取完成"

# ==================================================
# DIY1 完成
# ==================================================
echo "========================================="
echo "DIY1 Finished"
echo "========================================="
