export function parseConfiguredDate(value: unknown, format: string): { timestamp: number; label: string } | null {
	if (typeof value !== 'string' && typeof value !== 'number') return null;
	if (!isSupportedDateFormat(format)) return null;
	const tokens = ['YYYY', 'MM', 'DD', 'HH', 'mm', 'ss'] as const;
	const parts: string[] = [];
	let pattern = '';
	for (let index = 0; index < format.length;) {
		const token = tokens.find(candidate => format.startsWith(candidate, index));
		if (token) {
			parts.push(token);
			pattern += token === 'YYYY' ? '(\\d{4})' : '(\\d{2})';
			index += token.length;
		} else {
			pattern += format[index]?.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') ?? '';
			index += 1;
		}
	}
	const match = new RegExp(`^${pattern}$`).exec(String(value).trim());
	if (!match) return null;
	const get = (token: typeof tokens[number], fallback: number) => {
		const position = parts.indexOf(token);
		return position >= 0 ? Number(match[position + 1]) : fallback;
	};
	const year = get('YYYY', 0);
	const month = get('MM', 1);
	const day = get('DD', 1);
	const hour = get('HH', 0);
	const minute = get('mm', 0);
	const second = get('ss', 0);
	if (year === 0 || month < 1 || month > 12 || day < 1 || day > 31
		|| hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) return null;
	const date = new Date(year, month - 1, day, hour, minute, second, 0);
	if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day
		|| date.getHours() !== hour || date.getMinutes() !== minute || date.getSeconds() !== second) return null;
	return {
		timestamp: date.getTime(),
		label: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
	};
}

export function isSupportedDateFormat(format: unknown): format is string {
	if (typeof format !== 'string' || !format.trim()) return false;
	const required = ['YYYY', 'MM', 'DD'];
	const optional = ['HH', 'mm', 'ss'];
	for (const token of required) if (format.split(token).length !== 2) return false;
	for (const token of optional) if (format.split(token).length > 2) return false;
	const remainder = [...required, ...optional].reduce((value, token) => value.replace(token, ''), format);
	return !/[A-Za-z]/.test(remainder);
}
