# OpenWrt 25.12 x86_64

基于 OpenWrt 官方源码构建的 x86_64 Generic 软路由固件，通过 GitHub Actions 自动编译，集成常用网络代理、DNS、存储管理及系统工具。

项目以兼容性和长期运行稳定性为优先，不针对特定硬件进行激进调优。

## 一、固件信息

- 系统源码：OpenWrt 官方源码
- 源码仓库：https://github.com/openwrt/openwrt
- 源码分支：openwrt-25.12
- Stable 版本：v25.12.6
- Snapshot：分支最新源码
- 目标架构：x86_64 Generic
- 启动方式：BIOS / UEFI
- 文件系统：SquashFS
- Kernel：32 MB
- Rootfs：512 MB
- 默认 LAN：192.168.5.1
- 时区：Asia/Shanghai

## 二、主要功能

### 2.1 网络与系统

- 官方 OpenWrt 25.12 基础系统
- Firewall4、nftables
- IPv4 / IPv6
- TCP BBR、TCP Fast Open
- x86 网口自动识别
- 常见 Intel、Realtek 网卡驱动

### 2.2 集成软件

- PassWall
- SmartDNS
- Lucky
- WrtPilot
- OpenAppFilter
- DiskMan
- TimeControl
- PowerOffDevice
- Argon 主题
- Material 主题
- Netora 主题
- Samba4 文件共享
- USB 存储及常见文件系统支持

### 2.3 网络诊断工具

- ethtool：网卡状态及驱动信息查询
- iperf3：网络吞吐量测试
- tcpdump：网络数据包分析
- htop：系统资源查看
- curl：网络请求工具

### 2.4 LuCI 状态页面增强

- 显示 CPU 型号、核心数和线程数
- 显示 CPU 当前频率及温度
- 独立显示 CPU 使用率
- 使用 LuCI 官方状态页面刷新机制

CPU 温度显示取决于设备传感器及驱动支持。

## 三、硬件兼容性

采用 x86_64 Generic 通用目标，适用于常见 Intel / AMD x86_64 软路由设备。

### 3.1 参考平台

- Intel Celeron 3215U
- Intel Celeron J4125
- Intel Processor N100
- Intel Core 系列
- AMD Ryzen 系列

### 3.2 网卡驱动

- Intel：e1000、e1000e、igb、igc、ixgbe
- Realtek：r8125、r8168

支持常见双网口、四网口及六网口设备，实际兼容性取决于硬件和驱动支持。

### 3.3 网口自动识别

- 自动识别 `eth` 数字接口
- 按接口数字顺序排序
- 第一张网卡作为 WAN，其余作为 LAN
- 只有一个网口时配置为 LAN

首次启动后请检查实际网口分配。

## 四、网络配置原则

项目以通用兼容性和稳定性为优先：

- 保留官方内核及常见网卡驱动
- 不绑定特定 CPU 型号
- 不强制修改 CPU 调频策略
- 不强制修改网卡中断及卸载参数
- 不强制启用 Packet Steering 或 Flow Offloading
- 不默认加入 SQM 等额外网络管理组件

不以增加插件数量或未经测试的参数调整作为性能优化手段。

## 五、编译方式

通过 GitHub Actions 手动触发编译，提供两种模式。

### 5.1 Stable

- 使用官方 OpenWrt `v25.12.6` 标签
- 固定官方源码版本

### 5.2 Snapshot

- 使用官方 `openwrt-25.12` 分支
- 获取分支最新源码

### 5.3 主要编译流程

1. 获取官方 OpenWrt 源码
2. 执行 `diy1.sh` 集成第三方软件包
3. 更新并安装 feeds
4. 导入 `.config`
5. 执行 `diy2.sh`
6. 执行 `make defconfig`
7. 编译固件
8. 整理固件并生成 SHA256 校验文件，发布 Release

## 六、项目文件结构

项目主要由以下文件组成。

### 6.1 编译工作流

- `.github/workflows/build.yml`：GitHub Actions 编译工作流。

### 6.2 固件配置

- `.config`：固件配置及软件包选择。

### 6.3 编译脚本

- `diy1.sh`：第三方软件包集成。
- `diy2.sh`：系统、网络及 LuCI 定制。

### 6.4 项目说明

- `README.md`：项目介绍及使用说明。
- `LICENSE`：项目许可证。

### 6.5 LuCI 定制补丁

- `patches/luci-cpu-status/10_system.js`：CPU 状态信息显示。
- `patches/luci-cpu-status/luci-mod-status-index.json`：状态页面相关配置。

## 七、主要源码

### 7.1 系统源码

- OpenWrt：https://github.com/openwrt/openwrt

### 7.2 网络代理与 DNS

- PassWall：https://github.com/Openwrt-Passwall/openwrt-passwall
- PassWall Packages：https://github.com/Openwrt-Passwall/openwrt-passwall-packages
- SmartDNS：https://github.com/pymumu/luci-app-smartdns

### 7.3 LuCI 主题

- Argon：https://github.com/jerrykuku/luci-theme-argon
- Material：https://github.com/cheery-wen/luci-theme-material
- Netora：https://github.com/cheery-wen/luci-theme-netora

### 7.4 系统应用与工具

- Lucky：https://github.com/gdy666/luci-app-lucky
- WrtPilot：https://github.com/cheery-wen/WrtPilot
- OpenAppFilter：https://github.com/destan19/OpenAppFilter
- DiskMan：https://github.com/lisaac/luci-app-diskman

第三方软件包保留各自原有版权及许可证。

## 八、使用说明

1. 刷写前确认设备支持 BIOS 或 UEFI 启动。
2. 默认 LAN 地址为 `192.168.5.1`。
3. 首次启动后检查 WAN / LAN 接口分配。
4. 升级前备份重要配置及数据。
5. 使用 WrtPilot 自动升级前，确认固件与设备匹配。

## 九、许可证与免责声明

本项目原创配置、脚本及工作流采用 GPL-3.0 许可证。OpenWrt 官方源码及第三方软件包保留各自原有版权声明和许可证。

本项目仅供学习、测试及技术交流使用。刷写前请自行备份配置和重要数据，使用者需自行承担相关风险。
