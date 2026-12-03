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

function readFile(path) {
	return L.resolveDefault(fs.read(path), null);
}

function listDirectory(path) {
	return L.resolveDefault(fs.list(path), []);
}

function getEntryName(entry) {
	return (entry && typeof entry === 'object') ? entry.name : entry;
}

function parseCpuList(content) {
	var cpus = [];

	if (!content)
		return cpus;

	content.trim().split(',').forEach(function(part) {
		var range = part.trim().match(/^(\d+)(?:-(\d+))?$/);

		if (!range)
			return;

		var start = parseInt(range[1], 10);
		var end = range[2] ? parseInt(range[2], 10) : start;

		if (end < start || end - start > 4096)
			return;

		for (var i = start; i <= end; i++)
			cpus.push(i);
	});

	return cpus;
}

function loadCpuTopology() {
	return readFile('/sys/devices/system/cpu/online').then(function(online) {
		var cpuIds = parseCpuList(online);

		if (cpuIds.length === 0) {
			return listDirectory('/sys/devices/system/cpu').then(function(entries) {
				entries.forEach(function(entry) {
					var name = getEntryName(entry);
					var match = (name || '').match(/^cpu(\d+)$/);

					if (match)
						cpuIds.push(parseInt(match[1], 10));
				});

				return readTopology(cpuIds);
			});
		}

		return readTopology(cpuIds);
	});
}

function readTopology(cpuIds) {
	if (!cpuIds.length)
		return Promise.resolve(null);

	var tasks = cpuIds.map(function(id) {
		var path = '/sys/devices/system/cpu/cpu' + id + '/topology';

		return Promise.all([
			readFile(path + '/physical_package_id'),
			readFile(path + '/core_id')
		]).then(function(values) {
			if (values[0] === null || values[1] === null)
				return null;

			var packageId = parseInt(values[0], 10);
			var coreId = parseInt(values[1], 10);

			if (isNaN(packageId) || isNaN(coreId))
				return null;

			return {
				packageId: packageId,
				coreId: coreId
			};
		});
	});

	return Promise.all(tasks).then(function(results) {
		var cores = {};

		for (var i = 0; i < results.length; i++) {
			if (!results[i])
				return null;

			var key = results[i].packageId + ':' + results[i].coreId;
			cores[key] = true;
		}

		var coreCount = Object.keys(cores).length;

		if (!coreCount)
			return null;

		return {
			cores: coreCount,
			threads: cpuIds.length
		};
	});
}

function parseCpuInfo(content) {
	var model = null;
	var processors = 0;
	var physicalCores = {};

	if (!content)
		return {
			model: _('Unknown'),
			cores: null,
			threads: null
		};

	var blocks = content.split(/\n\s*\n/);

	for (var i = 0; i < blocks.length; i++) {
		var block = blocks[i];
		var processor = block.match(/^processor\s*:\s*(\d+)/m);
		var modelName = block.match(/^(?:model name|Hardware)\s*:\s*(.+)$/m);
		var physicalId = block.match(/^physical id\s*:\s*(\d+)/m);
		var coreId = block.match(/^core id\s*:\s*(\d+)/m);

		if (processor)
			processors++;

		if (!model && modelName)
			model = modelName[1].trim();

		if (physicalId && coreId)
			physicalCores[physicalId[1] + ':' + coreId[1]] = true;
	}

	var coreCount = Object.keys(physicalCores).length;

	return {
		model: model || _('Unknown'),
		cores: coreCount || (processors || null),
		threads: processors || null
	};
}

function parseCpuFrequency(values) {
	for (var i = 0; i < values.length; i++) {
		var value = parseInt(values[i], 10);

		if (!isNaN(value) && value > 0)
			return (value / 1000).toFixed(3) + 'MHz';
	}

	return 'N/A';
}

function normalizeTemperature(value) {
	var temperature = parseFloat(value);

	if (isNaN(temperature))
		return null;

	if (Math.abs(temperature) > 1000)
		temperature /= 1000;

	if (temperature < 0 || temperature > 150)
		return null;

	return temperature;
}

function getTemperaturePriority(name, label) {
	var sensor = ((name || '') + ' ' + (label || '')).toLowerCase();

	if (/package\s*id|cpu\s*package|x86_pkg_temp|tctl|tdie/.test(sensor))
		return 5;

	if (/coretemp|k10temp|zenpower/.test(sensor)) {
		if (/cpu|package|core|tctl|tdie/.test(sensor))
			return 4;

		return 3;
	}

	if (/\bcpu\b|\bsoc\b|processor/.test(sensor))
		return 2;

	if (/acpitz|acpi/.test(sensor))
		return 1;

	return 0;
}

function parseCpuTemperature(sensors) {
	var bestTemperature = null;
	var bestPriority = 0;

	for (var i = 0; i < sensors.length; i++) {
		var sensor = sensors[i];
		var temperature = normalizeTemperature(sensor.value);
		var priority = getTemperaturePriority(sensor.name, sensor.label);

		if (temperature === null || priority === 0)
			continue;

		if (priority > bestPriority) {
			bestPriority = priority;
			bestTemperature = temperature;
		}
	}

	return bestTemperature !== null
		? bestTemperature.toFixed(1) + '°C'
		: 'N/A';
}

function parseCpuUsage(content) {
	if (!content)
		return null;

	var line = content.match(/^cpu\s+(.+)$/m);

	if (!line)
		return null;

	var values = line[1].trim().split(/\s+/).slice(0, 8).map(function(value) {
		return parseInt(value, 10) || 0;
	});

	if (values.length < 4)
		return null;

	var idle = values[3] + values[4];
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

	var usage = (totalDiff - idleDiff) / totalDiff * 100;

	return Math.max(0, Math.min(100, usage)).toFixed(1);
}

function getCpuDescription(cpu, frequency, temperature) {
	var description = cpu.model;

	if (cpu.cores && cpu.threads)
		description += ' × ' + cpu.cores + 'C ' + cpu.threads + 'T';

	description += ' (' + frequency + ', ' + temperature + ')';

	return description;
}

function loadThermalZones() {
	return listDirectory('/sys/class/thermal').then(function(entries) {
		var tasks = [];

		entries.forEach(function(entry) {
			var name = getEntryName(entry);

			if (!/^thermal_zone\d+$/.test(name || ''))
				return;

			var path = '/sys/class/thermal/' + name;

			tasks.push(Promise.all([
				readFile(path + '/type'),
				readFile(path + '/temp')
			]).then(function(values) {
				if (values[0] === null || values[1] === null)
					return null;

				return {
					name: values[0].trim(),
					label: values[0].trim(),
					value: values[1]
				};
			}));
		});

		return Promise.all(tasks).then(function(results) {
			return results.filter(function(item) {
				return item !== null;
			});
		});
	});
}

function loadHwmonSensors() {
	return listDirectory('/sys/class/hwmon').then(function(entries) {
		var tasks = [];

		entries.forEach(function(entry) {
			var name = getEntryName(entry);

			if (!/^hwmon\d+$/.test(name || ''))
				return;

			var path = '/sys/class/hwmon/' + name;

			tasks.push(readFile(path + '/name').then(function(sensorName) {
				if (sensorName === null)
					return [];

				sensorName = sensorName.trim();

				return listDirectory(path).then(function(files) {
					var sensorTasks = [];

					files.forEach(function(file) {
						var fileName = getEntryName(file);
						var match = (fileName || '').match(/^temp(\d+)_input$/);

						if (!match)
							return;

						var index = match[1];

						sensorTasks.push(Promise.all([
							readFile(path + '/' + fileName),
							readFile(path + '/temp' + index + '_label')
						]).then(function(values) {
							if (values[0] === null)
								return null;

							return {
								name: sensorName,
								label: values[1] ? values[1].trim() : '',
								value: values[0]
							};
						}));
					});

					return Promise.all(sensorTasks).then(function(results) {
						return results.filter(function(item) {
							return item !== null;
						});
					});
				});
			}));
		});

		return Promise.all(tasks).then(function(results) {
			return results.reduce(function(all, sensors) {
				return all.concat(sensors);
			}, []);
		});
	});
}

return baseclass.extend({
	title: _('System'),

	load: function() {
		return Promise.all([
			L.resolveDefault(callSystemBoard(), {}),
			L.resolveDefault(callSystemInfo(), {}),
			L.resolveDefault(callLuciVersion(), {
				revision: _('unknown version'),
				branch: 'LuCI'
			}),
			L.resolveDefault(callGetUnixtime(), 0),
			L.resolveDefault(uci.load('system'), null),
			readFile('/proc/cpuinfo'),
			readFile('/proc/stat'),
			readFile('/sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq'),
			readFile('/sys/devices/system/cpu/cpu0/cpufreq/cpuinfo_cur_freq'),
			readFile('/sys/devices/system/cpu/cpufreq/policy0/scaling_cur_freq'),
			readFile('/sys/devices/system/cpu/cpufreq/policy0/cpuinfo_cur_freq'),
			loadThermalZones(),
			loadHwmonSensors(),
			loadCpuTopology()
		]);
	},

	render: function(data) {
		var boardinfo = data[0];
		var systeminfo = data[1];
		var luciversion = data[2];
		var unixtime = data[3];

		var cpu = parseCpuInfo(data[5]);
		var topology = data[13];

		if (topology) {
			cpu.cores = topology.cores;
			cpu.threads = topology.threads;
		}

		var frequency = parseCpuFrequency([
			data[7],
			data[8],
			data[9],
			data[10]
		]);

		var sensors = (data[11] || []).concat(data[12] || []);
		var temperature = parseCpuTemperature(sensors);
		var cpuDescription = getCpuDescription(cpu, frequency, temperature);
		var cpuUsage = parseCpuUsage(data[6]);

		/*
		 * 保留官方提供的平台信息。
		 * 如果其中已经包含 CPU 型号，就不再重复追加 CPU 型号。
		 */
		var architecture = (boardinfo.system || '').trim();
		var cpuModel = (cpu.model || '').trim();

		if (architecture && cpuModel &&
			architecture.toLowerCase().indexOf(cpuModel.toLowerCase()) !== -1)
			architecture = '';

		luciversion = luciversion.branch + ' ' + luciversion.revision;

		var datestr = null;

		if (unixtime) {
			var date = new Date(unixtime * 1000);
			var zn = uci.get('system', '@system[0]', 'zonename')?.replaceAll(' ', '_') || 'UTC';
			var ts = uci.get('system', '@system[0]', 'clock_timestyle') || 0;
			var hc = uci.get('system', '@system[0]', 'clock_hourcycle') || 0;

			datestr = new Intl.DateTimeFormat(undefined, {
				dateStyle: 'medium',
				timeStyle: (ts == 0) ? 'long' : 'full',
				hourCycle: (hc == 0) ? undefined : hc,
				timeZone: zn
			}).format(date);
		}

		var fields = [
			_('Hostname'), boardinfo.hostname,
			_('Model'), boardinfo.model,
			_('Architecture'), architecture ? architecture + ' / ' + cpuDescription : cpuDescription,
			_('Target Platform'), (L.isObject(boardinfo.release) ? boardinfo.release.target : ''),
			_('Firmware Version'), (L.isObject(boardinfo.release) ? boardinfo.release.description + ' / ' : '') + (luciversion || ''),
			_('Kernel Version'), boardinfo.kernel,
			_('Local Time'), datestr,
			_('Uptime'), systeminfo.uptime ? '%t'.format(systeminfo.uptime) : null,
			_('Load Average'), Array.isArray(systeminfo.load) ? '%.2f, %.2f, %.2f'.format(
				systeminfo.load[0] / 65535.0,
				systeminfo.load[1] / 65535.0,
				systeminfo.load[2] / 65535.0
			) : null,
			_('CPU 使用率'), cpuUsage !== null ? cpuUsage + '%' : 'N/A'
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
