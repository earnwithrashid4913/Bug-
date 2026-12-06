export function buildMsg(title, lines = [], footer = '★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖') {
    const body = lines.map(l => `│ ${l}`).join('\n');
    return `╭─❏ 「 ${title}」\n${body}\n╰───────────────\n> ${footer}`;
}

export function buildLine(msg, footer = '★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖') {
    return `│ ${msg}\n╰───────────────\n> ${footer}`;
}

export function buildError(title, err, footer = '★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖') {
    const msg = err instanceof Error ? err.message : String(err);
    return `╭─❏ 「 ${title} ERROR」\n│ ${msg}\n╰───────────────\n> ${footer}`;
}

export function buildList(title, items = [], footer = '★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖') {
    const body = items.map((item, i) => `│ ${i + 1}. ${item}`).join('\n');
    return `╭─❏ 「 ${title}」\n${body}\n╰───────────────\n> ${footer}`;
}

export function buildField(title, fields = {}, footer = '★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖') {
    const body = Object.entries(fields).map(([k, v]) => `│ ${k}: ${v}`).join('\n');
    return `╭─❏ 「 ${title}」\n${body}\n╰───────────────\n> ${footer}`;
}

export function buildUsage(cmd, usage, example, footer = '★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖') {
    return `╭─❏ 「 ${cmd.toUpperCase()}」\n│ Usage: ${usage}\n│ Example: ${example}\n╰───────────────\n> ${footer}`;
}
