OpenWrt 25.12 x86_64

基于 OpenWrt 官方源码构建的 x86_64 Generic 软路由固件，面向常见 Intel / AMD x86_64 工控机、迷你主机及多网口软路由设备。

本项目以官方 OpenWrt 为基础，通过 GitHub Actions 自动编译，在保持官方系统基础架构的前提下，集成常用网络代理、DNS、存储、系统管理及网络诊断功能。

项目采用相对保守的通用配置，注重硬件兼容性、网络功能完整性和长期运行稳定性，不针对单一 CPU 或网卡平台进行激进调优。

固件信息

项目| 配置
固件基础| OpenWrt 官方源码
源码仓库| https://github.com/openwrt/openwrt
源码分支| openwrt-25.12
Stable 版本| v25.12.6
Snapshot 版本| openwrt-25.12 分支最新源码
目标架构| x86_64
设备类型| Generic
启动方式| BIOS / UEFI
文件系统| SquashFS
Kernel 分区| 32 MB
Rootfs 分区| 512 MB
默认 LAN 地址| 192.168.5.1
默认时区| Asia/Shanghai
默认语言| 简体中文

主要功能

1. 系统与网络

- 基于 OpenWrt 官方 25.12 系列源码。
- x86_64 Generic 通用目标。
- 支持传统 BIOS 和 UEFI 启动。
- 使用 SquashFS 固件格式。
- Firewall4 防火墙。
- nftables 网络防火墙框架。
- IPv4 / IPv6 网络支持。
- TCP BBR 拥塞控制。
- TCP Fast Open。
- x86 网口自动识别及 WAN / LAN 初始化配置。
- 默认 LAN 地址为 "192.168.5.1"。
- 默认时区为 "Asia/Shanghai"。

2. LuCI 管理界面

- LuCI Web 管理界面。
- 简体中文语言支持。
- Argon 主题。
- Argon 主题配置。
- HTTPS Web 管理支持。
- ttyd Web 终端。
- 文件传输管理。
- LuCI 状态概览 CPU 信息显示增强。

CPU 状态显示增强：

- 显示处理器型号。
- 显示 CPU 核心数和线程数。
- 显示当前 CPU 频率。
- 显示 CPU 温度。
- 单独显示 CPU 使用率。
- 使用 LuCI 官方状态页面的刷新机制更新数据。

CPU 信息显示示例：

"Intel(R) N100 × 2C 2T (699.996MHz, 30.0°C)"

CPU 使用率独立显示，例如：

"CPU 使用率 2.5%"

具体显示内容取决于设备处理器、内核接口及温度传感器支持情况。

3. 网络代理与 DNS

- PassWall 代理管理。
- SmartDNS DNS 解析与管理。
- Lucky 内网穿透及网络服务管理。
- DDNS 基础组件。
- TUN 内核模块支持。

PassWall 保持原有集成方式，不替换为 PassWall2。

SmartDNS 采用以下软件包来源：

- SmartDNS 核心及 WebUI：openwrt-passwall-packages。
- SmartDNS LuCI 管理界面：pymumu/luci-app-smartdns。

代理核心及具体运行功能以实际编译集成的软件包和运行配置为准。

4. WrtPilot 固件升级管理

集成自有 LuCI 固件升级插件 WrtPilot。

项目地址：

https://github.com/cheery-wen/WrtPilot

主要功能：

- 获取 GitHub Releases 固件信息。
- 显示系统与 Release 固件版本信息。
- 获取和筛选 Release 固件资产。
- 根据系统信息匹配适用固件。
- 支持手动下载固件。
- 支持 SHA256 完整性校验。
- 下载完成后由用户手动确认升级。
- 支持自动固件升级，默认关闭。
- 支持用户设置自动检查及升级执行时间。
- 自动升级进行固件匹配及 SHA256 校验。
- 支持配置备份。
- 支持保留配置或不保留配置升级。
- 固件来源采用后台固定配置，不提供 LuCI 仓库修改入口。

自动升级默认关闭。启用前应确认固件版本、设备架构和镜像适用性，并了解自动刷写固件的风险。

5. 存储与 NAS

- Block Mount 磁盘挂载管理。
- ext4 文件系统。
- exFAT 文件系统。
- NTFS3 文件系统。
- FAT / VFAT 文件系统。
- USB 2.0 / USB 3.0 存储支持。
- USB UAS 支持。
- Samba4 文件共享。
- DiskMan 磁盘管理界面。
- Parted 分区工具。
- Smartmontools 磁盘健康检测。
- hd-idle 硬盘休眠管理。
- fstrim 存储维护工具。

6. 系统管理与辅助功能

- PowerOffDevice 设备关机管理。
- TimeControl 网络时间控制。
- OpenAppFilter 应用过滤。
- htop 系统资源查看。
- curl 网络请求工具。
- chrony 时间同步。
- ttyd Web 终端。
- 文件传输管理。

7. 网络诊断与性能测试

集成常用网络诊断工具：

工具| 主要用途
iperf3| 网络吞吐量测试
tcpdump| 网络数据包抓取与分析
ethtool| 网卡驱动、链路状态及网卡功能查询
htop| CPU、内存及进程资源查看
curl| 网络请求与连通性测试

其中，ethtool 主要用于查看网卡状态和诊断问题，不会自动修改网卡参数，也不代表安装后网络性能会自动提升。

硬件兼容性

本项目采用 x86_64 Generic 通用目标，不绑定特定 CPU、主板或网卡型号，适用于具备 x86_64 启动能力且受到 OpenWrt 内核及驱动支持的常见软路由设备。

CPU 平台

可参考以下常见 Intel / AMD 平台：

- Intel Celeron 3215U。
- Intel Celeron J4125。
- Intel Processor N100。
- Intel Celeron / Pentium / Core 系列。
- AMD Ryzen 及其他 x86_64 处理器平台。

以上为适用平台示例，并不代表所有型号均经过实机测试。

网卡支持

固件配置包含常见 x86 网卡驱动：

网卡类型| 常见驱动
Intel 8254x 系列| e1000
Intel 82574 / i219 部分型号| e1000e
Intel i210 / i211 等| igb
Intel i225 / i226| igc
Intel 部分 10GbE 网卡| ixgbe
Realtek RTL8125| r8125
Realtek RTL8168 系列| r8168

实际使用的驱动取决于网卡硬件版本、内核版本及设备支持情况。

网口与网络环境

- 支持常见双网口、四网口、六网口及多网口 x86 软路由。
- 支持常见千兆及 2.5G 网络接口。
- 适用于家庭宽带及多 WAN 网络环境。
- 可作为主路由或旁路由使用。
- 支持 IPv4 / IPv6 网络环境。

固件包含 x86 网口自动识别逻辑：

- 自动识别系统中的 "eth" 数字接口。
- 按接口数字顺序排列。
- 两个及以上网口时，第一张网卡作为 WAN，其余网卡作为 LAN。
- 只有一个网口时，将其配置为 LAN。
- 不依赖固定网卡数量。

不同设备的网卡命名和实际接口顺序可能存在差异。首次启动后应检查 WAN / LAN 分配，并根据实际接线情况进行确认。

启动与存储

- 支持传统 BIOS（Legacy）启动。
- 支持 UEFI 启动。
- 支持常见 SATA SSD、机械硬盘及 USB 存储设备。
- 使用 SquashFS 固件格式。

网络与稳定性设计原则

本项目优先考虑不同 x86 硬件平台之间的兼容性，采用相对保守的网络配置。

主要原则：

- 使用官方 OpenWrt 内核及基础网络架构。
- 保留常见 Intel / Realtek 网卡驱动支持。
- 不绑定特定 CPU 型号。
- 不强制指定 CPU 频率或调频策略。
- 不强制修改网卡中断分配。
- 不盲目调整网卡卸载参数。
- 不强制启用软件或硬件流量分载。
- 不默认加入 SQM 等额外网络管理组件。
- 不为追求理论性能而改变已经验证的网络配置。

固件中包含 "kmod-nft-offload" 软件包配置，但软件包存在不等于运行时已经启用流量卸载。具体运行状态由系统防火墙配置决定。

不同 CPU、网卡、主板及网络环境会影响实际性能。建议根据设备实际情况进行测试，不建议在没有明确问题和测试依据时修改驱动及网络参数。

编译方式

本项目使用 GitHub Actions 自动构建固件。

编译步骤

1. 进入 GitHub 仓库。
2. 打开 Actions 页面。
3. 选择「编译官方 OpenWrt 25.12」工作流。
4. 点击 Run workflow。
5. 选择编译模式。
6. 启动编译并等待任务完成。
7. 在对应 Release 或 Actions Artifacts 中获取编译产物。

编译模式

Stable

- 使用官方 OpenWrt "v25.12.6" 标签。
- 源码版本固定。
- 适合日常使用和稳定版本构建。

Snapshot

- 使用官方 "openwrt-25.12" 分支最新源码。
- 源码随上游更新。
- 适合测试上游更新及后续版本变化。

注意：Stable 固定的是 OpenWrt 官方源码版本，第三方软件包仍由 DIY 脚本从各自上游仓库获取最新代码，因此第三方软件包更新可能影响编译结果。

项目文件结构

.
├── .github/
│   └── workflows/
│       └── build.yml
├── .config
├── diy1.sh
├── diy2.sh
├── README.md
├── LICENSE
└── patches/
    └── luci-cpu-status/
        ├── 10_system.js
        └── luci-mod-status-index.json

文件说明

文件| 用途
".github/workflows/build.yml"| GitHub Actions 自动编译工作流
".config"| OpenWrt 固件基础配置及软件包选择
"diy1.sh"| 第三方软件包及插件集成
"diy2.sh"| 系统、网络及 LuCI 状态页面自定义配置
"patches/luci-cpu-status/"| LuCI CPU 状态显示增强文件
"README.md"| 项目说明文档
"LICENSE"| 项目许可证

项目保留现有五文件核心编译架构，不通过额外重构改变原有编译流程。

源码与软件包来源

OpenWrt 官方源码

https://github.com/openwrt/openwrt

- 源码分支："openwrt-25.12"
- Stable 标签："v25.12.6"
- 使用官方源码内置的 "feeds.conf.default"。

第三方软件包

项目| 上游仓库
Argon 主题| https://github.com/jerrykuku/luci-theme-argon
Argon 主题配置| https://github.com/jerrykuku/luci-app-argon-config
Lucky| https://github.com/gdy666/luci-app-lucky
PassWall 软件包| https://github.com/Openwrt-Passwall/openwrt-passwall
PassWall 依赖软件包| https://github.com/Openwrt-Passwall/openwrt-passwall-packages
PowerOffDevice| https://github.com/sirpdboy/luci-app-poweroffdevice
WrtPilot| https://github.com/cheery-wen/WrtPilot
OpenAppFilter| https://github.com/destan19/OpenAppFilter
DiskMan| https://github.com/lisaac/luci-app-diskman
TimeControl| https://github.com/sirpdboy/luci-app-timecontrol
SmartDNS LuCI| https://github.com/pymumu/luci-app-smartdns

第三方软件包通过 DIY 脚本集成，实际进入固件的软件包以最终编译配置及编译结果为准。

使用注意事项

1. 本固件面向 x86_64 Generic 设备，不保证适用于所有硬件平台。
2. 首次刷写前，请确认设备支持的启动方式与 BIOS / UEFI 设置匹配。
3. 默认 LAN 地址为 "192.168.5.1"，请确保局域网内不存在地址冲突。
4. 首次启动后，建议检查 WAN / LAN 网口分配及实际接线。
5. 不同网卡的驱动、接口名称及硬件特性可能不同。
6. 使用 WrtPilot 自动升级前，请确认固件适用性，并了解自动刷写风险。
7. 建议在升级固件前备份系统配置及重要数据。
8. 第三方插件可能随上游更新发生变化，实际功能以编译和运行结果为准。

许可证

本项目原创的编译配置、DIY 脚本、GitHub Actions 工作流及相关说明，除另有声明外，采用 GNU General Public License v3.0（GPL-3.0）授权。

本项目基于 OpenWrt 官方源码构建，并集成第三方软件包及插件。

OpenWrt 官方源码、第三方软件包、插件及其他外部组件均保留其各自原有的版权声明和许可证，不因本项目的许可证声明而改变。

使用、修改或再分发本项目及其构建产物时，请遵守相关组件各自适用的许可证及其附带义务。

GPL-3.0 完整许可证文本见仓库根目录 "LICENSE" 文件。

免责声明

本项目仅供个人学习、测试及技术交流使用。

刷写固件前请自行备份原有配置和重要数据。因刷写、配置或使用本固件造成的数据丢失、设备故障及其他损失，由使用者自行承担。
