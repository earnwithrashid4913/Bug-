import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

/**
 * .xkill — OWNER ONLY
 * Terminates group: rename, revoke invite, lock, mass-remove members.
 * Critical — never allow normal group admins.
 */
export default async (context) => {
  await ownerMiddleware(context, async () => {
    const { client, m, isBotAdmin } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});

    if (!m.isGroup) {
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      return sendInteractive(
        client,
        m,
        `╭─❏ 「 XKILL 」\n│ This command is for groups only.\n╰───────────────\n★ Powered by Only FixA ★\nDeveloped by Only GOATS`
      );
    }

    if (!isBotAdmin) {
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      return sendInteractive(
        client,
        m,
        `╭─❏ 「 XKILL 」\n│ I need admin privileges first.\n╰───────────────\n★ Powered by Only FixA ★\nDeveloped by Only GOATS`
      );
    }

    const normalizeJid = (jid) => {
      if (!jid) return '';
      return jid.split('@')[0].split(':')[0].replace(/\D/g, '') + '@s.whatsapp.net';
    };

    const resolveParticipantJid = (p) => {
      if (p.pn) return String(p.pn).replace(/\D/g, '') + '@s.whatsapp.net';
      const base = p.jid || p.id || '';
      if (base && !base.endsWith('@lid')) return normalizeJid(base);
      if (globalThis.resolvePhoneFromLid) {
        const phone = globalThis.resolvePhoneFromLid(base);
        if (phone && !phone.endsWith('@lid')) return normalizeJid(phone);
      }
      if (globalThis.lidPhoneCache) {
        const lidNum = base.split('@')[0].split(':')[0].replace(/\D/g, '');
        const cached = globalThis.lidPhoneCache.get(lidNum);
        if (cached) return String(cached).replace(/\D/g, '') + '@s.whatsapp.net';
      }
      return normalizeJid(base);
    };

    const groupMetadata = await client.groupMetadata(m.chat);
    const participants = groupMetadata.participants || [];
    const botJid = normalizeJid(client.user.id);
    const senderJid = normalizeJid(m.sender);

    const usersToKick = participants.filter((p) => {
      const pJid = resolveParticipantJid(p);
      if (!pJid || pJid === botJid || pJid === senderJid) return false;
      return true;
    });

    await client.sendMessage(m.chat, { react: { text: '⚠️', key: m.reactKey } }).catch(() => {});
    await sendInteractive(
      client,
      m,
      `╭─❏ 「 TERMINATION 」\n│ OWNER AUTHORIZED\n│ Removing ${usersToKick.length} participants.\n│ Group will be locked & renamed.\n╰───────────────\n★ Powered by Only FixA ★\nDeveloped by Only GOATS`
    );

    try { await client.groupUpdateSubject(m.chat, 'Terminated'); } catch {}
    try { await client.groupUpdateDescription(m.chat, 'Terminated by Anime-MD (Owner action)'); } catch {}
    try { await client.groupRevokeInvite(m.chat); } catch {}
    try { await client.groupSettingUpdate(m.chat, 'announcement'); } catch {}

    for (const p of usersToKick) {
      try {
        const jid = resolveParticipantJid(p);
        if (!jid) continue;
        await client.groupParticipantsUpdate(m.chat, [jid], 'remove');
        await new Promise((r) => setTimeout(r, 400));
      } catch {}
    }

    await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
    await sendInteractive(
      client,
      m,
      `╭─❏ 「 COMPLETE 」\n│ Termination finished.\n│ Group secured by Owner.\n╰───────────────\n★ Powered by Only FixA ★\nDeveloped by Only GOATS`
    );
  });
};
