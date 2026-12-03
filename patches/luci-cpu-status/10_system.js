
'use strict';
'require baseclass';
'require fs';
'require rpc';
'require uci';

var previousCpuStats = null;

var callGetUnixtime = rpc.declare({
	object: 'luci',
	method: 'getUnixtime',
	expect: { result: 0 }
});

var callLuciVersion = rpc.declare({
	object: 'luci',
	method: 'getVersion'
});

var callSystemBoard = rpc.declare({
	object: 'system',
	method: 'board'
});

var callSystemInfo = rpc.declare({
	object: 'system',
	method: 'info'
});

/* 读取文件；文件不存在或没有权限时返回 null */
function readFile(path) {
	return L.resolveDefault(fs.read(path), null);
}

/* 读取目录；目录不存在或没有权限时返回空数组 */
function listDirectory(path) {
	return L.resolveDefault(fs.list(path), []);
}

/* 从目录列表中提取文件或目录名称 */
function getEntryName(entry) {
	if (typeof entry === 'string')
		return entry;

	if (entry && typeof entry.name === 'string')
		return entry.name;

	return null;
}

/* 读取并解析 CPU 型号、物理核心数和逻辑线程数 */
function parseCpuInfo(content) {
	var result = {
		model: null,
		cores: 0,
		threads: 0
	};

	if (!content)
		return result;

	var processors = content.match(/^processor\s*:/gm) || [];
	result.threads = processors.length;

	var coreIds = {};
	var hasTopology = false;

	content.split(/\n\s*\n/).forEach(function(block) {
		var model = block.match(/^(?:model name|Hardware|Processor)\s*:\s*(.+)$/m);
		var physical = block.match(/^physical id\s*:\s*(.+)$/m);
		var core = block.match(/^core id\s*:\s*(.+)$/m);

		if (!result.model && model)
			result.model = model[1].trim();

		if (physical && core) {
			hasTopology = true;
			coreIds[physical[1].trim() + ':' + core[1].trim()] = true;
		}
	});

	if (hasTopology)
		result.cores = Object.keys(coreIds).length;
	else
		result.cores = result.threads;

	if (!result.cores && result.threads)
		result.cores = result.threads;

	return result;
}

/* 按优先级读取 CPU 当前频率，sysfs 单位为 kHz */
function parseCpuFrequency(values) {
	for (var i = 0; i < values.length; i++) {
		if (values[i] == null)
			continue;

		var value = parseInt(values[i], 10);

		if (isFinite(value) && value > 0)
			return (value / 1000).toFixed(3) + 'MHz';
	}

	return null;
}

/* 根据传感器名称和标签判断是否为 CPU 温度 */
function getTemperaturePriority(name, label) {
	name = (name || '').toLowerCase();
	label = (label || '').toLowerCase();

	/* CPU 封装温度优先 */
	if (
		label.indexOf('package id') >= 0 ||
		label.indexOf('tctl') >= 0 ||
		label.indexOf('tdie') >= 0 ||
		label.indexOf('cpu package') >= 0
	)
		return 4;

	/* Intel coretemp、AMD k10temp 等 CPU 传感器 */
	if (
		name.indexOf('coretemp') >= 0 ||
		name.indexOf('k10temp') >= 0 ||
		name.indexOf('zenpower') >= 0
	) {
		if (
			label.indexOf('core') >= 0 ||
			label.indexOf('cpu') >= 0
		)
			return 3;

		return 2;
	}

	/* 其他明确标记为 CPU 的传感器 */
	if (
		label.indexOf('cpu') >= 0 ||
		name.indexOf('cpu') >= 0 ||
		name.indexOf('soc') >= 0
	)
		return 1;

	return 0;
}

/* 将温度转换为摄氏度，并过滤异常值 */
function normalizeTemperature(value) {
	if (value == null)
		return null;

	value = parseFloat(value);

	if (!isFinite(value))
		return null;

	/* sysfs 温度接口通常以毫摄氏度表示 */
	if (value > 1000)
		value = value / 1000;

	if (value < 0 || value > 150)
		return null;

	return value;
}

/* 读取 thermal zone 温度，优先 CPU 相关区域 */
function parseThermalTemperature(zones) {
	var candidates = [];

	zones.forEach(function(zone) {
		if (zone.type == null || zone.temp == null)
			return;

		var type = zone.type.trim().toLowerCase();
		var value = normalizeTemperature(zone.temp);

		if (value == null)
			return;

		var priority = 0;

		if (type.indexOf('x86_pkg_temp') >= 0)
			priority = 4;
		else if (type.indexOf('coretemp') >= 0)
			priority = 3;
		else if (
			type.indexOf('cpu') >= 0 ||
			type.indexOf('soc') >= 0
		)
			priority = 2;
		else if (type.indexOf('acpitz') >= 0)
			priority = 1;

		if (priority > 0) {
			candidates.push({
				priority: priority,
				value: value
			});
		}
	});

	if (!candidates.length)
		return null;

	candidates.sort(function(a, b) {
		return b.priority - a.priority;
	});

	return candidates[0].value.toFixed(1) + '°C';
}

/* 读取 hwmon 温度，优先 CPU 封装温度 */
function parseHwmonTemperature(sensors) {
	var candidates = [];

	sensors.forEach(function(sensor) {
		var value = normalizeTemperature(sensor.temp);

		if (value == null)
			return;

		var priority = getTemperaturePriority(
			sensor.name,
			sensor.label
		);

		if (priority > 0) {
			candidates.push({
				priority: priority,
				value: value
			});
		}
	});

	if (!candidates.length)
		return null;

	candidates.sort(function(a, b) {
		return b.priority - a.priority;
	});

	return candidates[0].value.toFixed(1) + '°C';
}

/* 根据 /proc/stat 的两次采样计算 CPU 使用率 */
function parseCpuUsage(content) {
	if (!content)
		return null;

	var match = content.match(/^cpu\s+(.+)$/m);

	if (!match)
		return null;

	var values = match[1].trim().split(/\s+/).map(Number);

	if (values.length < 4)
		return null;

	/*
	 * 只统计前八项：
	 * user、nice、system、idle、iowait、irq、softirq、steal。
	 * guest 和 guest_nice 已包含在 user 和 nice 中，不重复累加。
	 */
	values = values.slice(0, 8);

	for (var i = 0; i < values.length; i++) {
		if (!isFinite(values[i]) || values[i] < 0)
			return null;
	}

	var idle = values[3] + (values[4] || 0);
	var total = values.reduce(function(sum, value) {
		return sum + value;
	}, 0);

	var current = {
		idle: idle,
		total: total
	};

	if (!previousCpuStats) {
		previousCpuStats = current;
		return null;
	}

	var totalDiff = current.total - previousCpuStats.total;
	var idleDiff = current.idle - previousCpuStats.idle;

	previousCpuStats = current;

	if (totalDiff <= 0 || idleDiff < 0 || idleDiff > totalDiff)
		return null;

	var usage = (1 - idleDiff / totalDiff) * 100;

	if (!isFinite(usage))
		return null;

	usage = Math.max(0, Math.min(100, usage));

	return usage.toFixed(1) + '%';
}

/* 组合 CPU 显示信息 */
function getCpuDescription(cpuInfo, frequency, temperature) {
	var info = parseCpuInfo(cpuInfo);

	if (!info.model && !info.cores && !info.threads)
		return 'N/A';

	var parts = [];

	if (info.model)
		parts.push(info.model);

	if (info.cores > 0 && info.threads > 0)
		parts.push('× ' + info.cores + 'C ' + info.threads + 'T');

	parts.push(
		'(' + (frequency || 'N/A') + ', ' + (temperature || 'N/A') + ')'
	);

	return parts.join(' ');
}

/* 动态读取实际存在的 thermal zone */
function loadThermalZones() {
	return listDirectory('/sys/class/thermal').then(function(entries) {
		var paths = [];

		entries.forEach(function(entry) {
			var name = getEntryName(entry);

			if (!name || !/^thermal_zone\d+$/.test(name))
				return;

			var base = '/sys/class/thermal/' + name;

			paths.push({
				type: base + '/type',
				temp: base + '/temp'
			});
		});

		return Promise.all(paths.map(function(path) {
			return Promise.all([
				readFile(path.type),
				readFile(path.temp)
			]).then(function(values) {
				return {
					type: values[0],
					temp: values[1]
				};
			});
		}));
	});
}

/* 动态读取实际存在的 hwmon 温度传感器 */
function loadHwmonSensors() {
	return listDirectory('/sys/class/hwmon').then(function(entries) {
		var devices = [];

		entries.forEach(function(entry) {
			var name = getEntryName(entry);

			if (!name || !/^hwmon\d+$/.test(name))
				return;

			devices.push('/sys/class/hwmon/' + name);
		});

		return Promise.all(devices.map(function(devicePath) {
			return Promise.all([
				readFile(devicePath + '/name'),
				listDirectory(devicePath)
			]).then(function(values) {
				var sensorName = values[0];
				var entries = values[1];
				var sensors = [];

				entries.forEach(function(entry) {
					var name = getEntryName(entry);

					if (!name || !/^temp\d+_input$/.test(name))
						return;

					var labelPath = devicePath + '/' +
						name.replace('_input', '_label');

					sensors.push({
						name: sensorName,
						inputPath: devicePath + '/' + name,
						labelPath: labelPath
					});
				});

				return Promise.all(sensors.map(function(sensor) {
					return Promise.all([
						readFile(sensor.inputPath),
						readFile(sensor.labelPath)
					]).then(function(values) {
						return {
							name: sensor.name,
							temp: values[0],
							label: values[1]
						};
					});
				}));
			});
		})).then(function(results) {
			var sensors = [];

			results.forEach(function(deviceSensors) {
				sensors = sensors.concat(deviceSensors);
			});

			return sensors;
		});
	});
}

return baseclass.extend({
	title: _('System'),

	load: function() {
		var paths = [
			'/proc/cpuinfo',
			'/proc/stat',

			/* CPU 0 的频率接口 */
			'/sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq',
			'/sys/devices/system/cpu/cpu0/cpufreq/cpuinfo_cur_freq',

			/* 部分设备通过 cpufreq policy 提供频率 */
			'/sys/devices/system/cpu/cpufreq/policy0/scaling_cur_freq',
			'/sys/devices/system/cpu/cpufreq/policy0/cpuinfo_cur_freq'
		];

		return Promise.all([
			L.resolveDefault(callSystemBoard(), {}),
			L.resolveDefault(callSystemInfo(), {}),
			L.resolveDefault(callLuciVersion(), {
				revision: _('unknown version'),
				branch: 'LuCI'
			}),
			L.resolveDefault(callGetUnixtime(), 0),
			uci.load('system'),
			Promise.all(paths.map(readFile)),
			loadThermalZones(),
			loadHwmonSensors()
		]);
	},

	render: function(data) {
		var boardinfo = data[0],
			systeminfo = data[1],
			luciversion = data[2],
			unixtime = data[3],
			cpuFiles = data[5],
			zones = data[6] || [],
			sensors = data[7] || [];

		luciversion = luciversion.branch + ' ' + luciversion.revision;

		var datestr = null;

		if (unixtime) {
			var date = new Date(unixtime * 1000),
				zn = uci.get('system', '@system[0]', 'zonename')?.replaceAll(' ', '_') || 'UTC',
				ts = uci.get('system', '@system[0]', 'clock_timestyle') || 0,
				hc = uci.get('system', '@system[0]', 'clock_hourcycle') || 0;

			datestr = new Intl.DateTimeFormat(undefined, {
				dateStyle: 'medium',
				timeStyle: (ts == 0) ? 'long' : 'full',
				hourCycle: (hc == 0) ? undefined : hc,
				timeZone: zn
			}).format(date);
		}

		var cpuInfo = cpuFiles[0];
		var cpuStat = cpuFiles[1];

		/* 依次尝试 CPU 0 和 policy0 的频率接口 */
		var frequency = parseCpuFrequency([
			cpuFiles[2],
			cpuFiles[3],
			cpuFiles[4],
			cpuFiles[5]
		]);

		/* thermal zone 优先；没有可用 CPU 温度时再读取 hwmon */
		var temperature = parseThermalTemperature(zones);

		if (!temperature)
			temperature = parseHwmonTemperature(sensors);

		var cpuUsage = parseCpuUsage(cpuStat);

		var cpuDescription = getCpuDescription(
			cpuInfo,
			frequency,
			temperature
		);

		var architecture = boardinfo.system || '';

		if (cpuDescription !== 'N/A')
			architecture += (architecture ? ' / ' : '') + cpuDescription;

		var fields = [
			_('Hostname'),         boardinfo.hostname,
			_('Model'),            boardinfo.model,
			_('Architecture'),     architecture || '?',
			'CPU 使用率（%）',      cpuUsage || 'N/A',
			_('Target Platform'),  (L.isObject(boardinfo.release) ? boardinfo.release.target : ''),
			_('Firmware Version'), (L.isObject(boardinfo.release) ? boardinfo.release.description + ' / ' : '') + (luciversion || ''),
			_('Kernel Version'),   boardinfo.kernel,
			_('Local Time'),       datestr,
			_('Uptime'),           systeminfo.uptime ? '%t'.format(systeminfo.uptime) : null,
			_('Load Average'),     Array.isArray(systeminfo.load) ? '%.2f, %.2f, %.2f'.format(
				systeminfo.load[0] / 65535.0,
				systeminfo.load[1] / 65535.0,
				systeminfo.load[2] / 65535.0
			) : null
		];

		var table = E('table', { 'class': 'table' });

		for (var i = 0; i < fields.length; i += 2) {
			table.appendChild(E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td left', 'width': '33%' }, [ fields[i] ]),
				E('td', { 'class': 'td left' }, [
					(fields[i + 1] != null) ? fields[i + 1] : '?'
				])
			]));
		}

		return table;
	}
});
