/**
 * ✦ 𝘼𝙉𝙄𝙈𝙀-𝙈𝘿 ✦ — Group Admin Commands (Toxic-MD migration, consolidated)
 * Strict: user must be admin + bot must be admin
 * UI uses branded image
 */
import middleware from '../../utils/botUtil/middleware.js';
import { resolveTargetJid } from '../../lib/lidResolver.js';
import { resolveTarget as resolveUserTarget, pickActionableJid, primeGroupUsernames } from '../../lib/usernameResolver.js';
import { LOGO_URL, PROJECT_NAME, FOOTER } from '../../lib/brand.js';

const DEV_NUMBER = (process.env.OWNER_NUMBER || '').replace(/\D/g, '');

const sendUI = async (client, m, text) => {
    const caption = `╭───────────────────
│  ${PROJECT_NAME}
│
${text.split('\n').map(l => `│  ${l}`).join('\n')}
│
│  ${FOOTER}
╰───────────────────`;
    try {
        await client.sendMessage(m.chat, { image: { url: LOGO_URL }, caption }, { quoted: m });
    } catch {
        await client.sendMessage(m.chat, { text: caption }, { quoted: m });
    }
};

const getTarget = async (client, context, groupParticipants) => {
    const { m } = context;
    primeGroupUsernames(client, { participants: groupParticipants }, { chat: m.chat }).catch(() => {});
    const picked = await resolveUserTarget(client, { ...context, participants: groupParticipants }, { participants: groupParticipants, chat: m.chat }).catch(() => null);
    let rawJid = picked?.jid || null;
    if (!rawJid && m.mentionedJid?.length) rawJid = m.mentionedJid[0];
    if (!rawJid && m.quoted?.sender) rawJid = m.quoted.sender;
    if (!rawJid && context.args?.[0]) {
        const num = String(context.args[0]).replace(/\D/g, '');
        if (num.length >= 8) rawJid = num + '@s.whatsapp.net';
    }
    if (!rawJid) return null;
    return picked?.jid || resolveTargetJid(rawJid, groupParticipants) || pickActionableJid(rawJid, groupParticipants) || rawJid;
};

const isProtected = (targetJid, client) => {
    const t = String(targetJid || '').split('@')[0].replace(/\D/g, '');
    const botNum = String(client.user?.id || '').split(':')[0].split('@')[0].replace(/\D/g, '');
    const botLid = String(client.user?.lid || '').split(':')[0].split('@')[0].replace(/\D/g, '');
    return t === DEV_NUMBER || t === botNum || (botLid && t === botLid);
};

// ---------- KICK ----------
const kickCmd = {
    name: 'kick',
    aliases: ['remove', 'yeet', 'boot', 'removemember'],
    description: 'Remove a member from the group',
    run: async (context) => {
        await middleware(context, async () => {
            const { client, m, prefix } = context;
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
            try {
                const meta = await client.groupMetadata(m.chat);
                const participants = meta.participants || [];
                const target = await getTarget(client, context, participants);
                if (!target) {
                    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                    return sendUI(client, m, `Mention, quote or reply a user.\nUsage: ${prefix}kick @user`);
                }
                if (isProtected(target, client)) {
                    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                    return sendUI(client, m, `Cannot kick the bot or owner.`);
                }
                await client.groupParticipantsUpdate(m.chat, [target], 'remove');
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
                return sendUI(client, m, `Removed @${String(target).split('@')[0].replace(/\D/g,'')}\nAction completed.`);
            } catch (e) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendUI(client, m, `Failed: ${String(e.message || e).slice(0, 80)}`);
            }
        });
    }
};

// ---------- ADD ----------
const addCmd = {
    name: 'add',
    aliases: ['addmember', 'invite'],
    description: 'Add a number to the group',
    run: async (context) => {
        await middleware(context, async () => {
            const { client, m, args, prefix } = context;
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
            try {
                let numbers = [];
                if (m.quoted?.sender) numbers.push(String(m.quoted.sender).split('@')[0].replace(/\D/g, ''));
                if (m.mentionedJid?.length) numbers.push(...m.mentionedJid.map(j => String(j).split('@')[0].replace(/\D/g, '')));
                if (args?.length) numbers.push(...args.map(a => String(a).replace(/\D/g, '')).filter(n => n.length >= 8));
                numbers = [...new Set(numbers)].filter(Boolean);
                if (!numbers.length) {
                    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                    return sendUI(client, m, `Provide number(s).\nUsage: ${prefix}add 923xxxxxxxxx`);
                }
                const jids = numbers.map(n => n + '@s.whatsapp.net');
                const res = await client.groupParticipantsUpdate(m.chat, jids, 'add');
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
                return sendUI(client, m, `Add request sent for:\n${numbers.map(n => '@' + n).join(', ')}\n(Privacy may block some adds)`);
            } catch (e) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendUI(client, m, `Failed: ${String(e.message || e).slice(0, 80)}`);
            }
        });
    }
};

// ---------- PROMOTE ----------
const promoteCmd = {
    name: 'promote',
    aliases: ['admin', 'makeadmin'],
    description: 'Promote member to admin',
    run: async (context) => {
        await middleware(context, async () => {
            const { client, m, prefix } = context;
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
            try {
                const meta = await client.groupMetadata(m.chat);
                const participants = meta.participants || [];
                const target = await getTarget(client, context, participants);
                if (!target) {
                    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                    return sendUI(client, m, `Mention or quote a user.\nUsage: ${prefix}promote @user`);
                }
                await client.groupParticipantsUpdate(m.chat, [target], 'promote');
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
                return sendUI(client, m, `Promoted @${String(target).split('@')[0].replace(/\D/g,'')} to admin.`);
            } catch (e) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendUI(client, m, `Failed: ${String(e.message || e).slice(0, 80)}`);
            }
        });
    }
};

// ---------- DEMOTE ----------
const demoteCmd = {
    name: 'demote',
    aliases: ['unadmin', 'removeadmin'],
    description: 'Demote an admin',
    run: async (context) => {
        await middleware(context, async () => {
            const { client, m, prefix } = context;
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
            try {
                const meta = await client.groupMetadata(m.chat);
                const participants = meta.participants || [];
                const target = await getTarget(client, context, participants);
                if (!target) {
                    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                    return sendUI(client, m, `Mention or quote a user.\nUsage: ${prefix}demote @user`);
                }
                if (isProtected(target, client)) {
                    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                    return sendUI(client, m, `Cannot demote the bot/owner.`);
                }
                await client.groupParticipantsUpdate(m.chat, [target], 'demote');
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
                return sendUI(client, m, `Demoted @${String(target).split('@')[0].replace(/\D/g,'')}.`);
            } catch (e) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendUI(client, m, `Failed: ${String(e.message || e).slice(0, 80)}`);
            }
        });
    }
};

// ---------- MUTE (close) ----------
const muteCmd = {
    name: 'mute',
    aliases: ['close', 'mutegroup', 'groupclose'],
    description: 'Close group (only admins can send)',
    run: async (context) => {
        await middleware(context, async () => {
            const { client, m } = context;
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
            try {
                await client.groupSettingUpdate(m.chat, 'announcement');
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
                return sendUI(client, m, `Group closed / muted.\nOnly admins can send messages.`);
            } catch (e) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendUI(client, m, `Failed: ${String(e.message || e).slice(0, 80)}`);
            }
        });
    }
};

// ---------- UNMUTE (open) ----------
const unmuteCmd = {
    name: 'unmute',
    aliases: ['open', 'unmutegroup', 'groupopen'],
    description: 'Open group (everyone can send)',
    run: async (context) => {
        await middleware(context, async () => {
            const { client, m } = context;
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
            try {
                await client.groupSettingUpdate(m.chat, 'not_announcement');
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
                return sendUI(client, m, `Group opened / unmuted.\nEveryone can send messages.`);
            } catch (e) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendUI(client, m, `Failed: ${String(e.message || e).slice(0, 80)}`);
            }
        });
    }
};

// ---------- TAGALL ----------
const tagallCmd = {
    name: 'tagall',
    aliases: ['tag', 'everyone', 'all', 'mentionall'],
    description: 'Tag all group members',
    run: async (context) => {
        await middleware(context, async () => {
            const { client, m, args, text } = context;
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
            try {
                const meta = await client.groupMetadata(m.chat);
                const participants = meta.participants || [];
                const mentions = participants.map(p => p.id || p.jid).filter(Boolean);
                const msgText = (text || args?.join(' ') || 'Attention everyone!').trim();
                await client.sendMessage(m.chat, {
                    text: `╭───────────────────\n│  ${PROJECT_NAME}\n│\n│  ${msgText}\n│\n│  ${FOOTER}\n╰───────────────────`,
                    mentions
                }, { quoted: m });
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
            } catch (e) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendUI(client, m, `Failed: ${String(e.message || e).slice(0, 80)}`);
            }
        });
    }
};

// ---------- HIDETAG ----------
const hidetagCmd = {
    name: 'hidetag',
    aliases: ['ht', 'hide', 'htag'],
    description: 'Hidden tag all members',
    run: async (context) => {
        await middleware(context, async () => {
            const { client, m, args, text } = context;
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
            try {
                const meta = await client.groupMetadata(m.chat);
                const participants = meta.participants || [];
                const mentions = participants.map(p => p.id || p.jid).filter(Boolean);
                const msgText = (text || args?.join(' ') || 'ᅠ').trim() || 'ᅠ';
                await client.sendMessage(m.chat, { text: msgText, mentions }, { quoted: m });
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
            } catch (e) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendUI(client, m, `Failed: ${String(e.message || e).slice(0, 80)}`);
            }
        });
    }
};

// ---------- LINKGC ----------
const linkgcCmd = {
    name: 'linkgc',
    aliases: ['link', 'grouplink', 'gclink', 'invitelink'],
    description: 'Get group invite link',
    run: async (context) => {
        await middleware(context, async () => {
            const { client, m } = context;
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
            try {
                const code = await client.groupInviteCode(m.chat);
                const link = `https://chat.whatsapp.com/${code}`;
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
                return sendUI(client, m, `Group Invite Link:\n${link}`);
            } catch (e) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendUI(client, m, `Failed (bot must be admin):\n${String(e.message || e).slice(0, 80)}`);
            }
        });
    }
};

// ---------- REVOKE ----------
const revokeCmd = {
    name: 'revoke',
    aliases: ['resetlink', 'revokelink', 'newlink'],
    description: 'Revoke / reset group invite link',
    run: async (context) => {
        await middleware(context, async () => {
            const { client, m } = context;
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
            try {
                await client.groupRevokeInvite(m.chat);
                const code = await client.groupInviteCode(m.chat);
                const link = `https://chat.whatsapp.com/${code}`;
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
                return sendUI(client, m, `Link revoked.\nNew link:\n${link}`);
            } catch (e) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendUI(client, m, `Failed: ${String(e.message || e).slice(0, 80)}`);
            }
        });
    }
};


export default [
    kickCmd,
    addCmd,
    promoteCmd,
    demoteCmd,
    muteCmd,
    unmuteCmd,
    tagallCmd,
    hidetagCmd,
    linkgcCmd,
    revokeCmd
];
