import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

/**
 * .kill — OWNER ONLY (same as xkill)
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
        `╭─❏ 「 KILL 」\n│ This command is for groups only.\n╰───────────────\n★ Powered by Only FixA ★\nDeveloped by Only GOATS`
      );
    }

    if (!isBotAdmin) {
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      return sendInteractive(
        client,
        m,
        `╭─❏ 「 KILL 」\n│ I need admin privileges first.\n╰───────────────\n★ Powered by Only FixA ★\nDeveloped by Only GOATS`
      );
    }

    const normalizeJid = (jid) => {
      if (!jid) return '';
      return jid.split('@')[0].split(':')[0].replace(/\D/g, '') + '@s.whatsapp.net';
    };

    const groupMetadata = await client.groupMetadata(m.chat);
    const participants = groupMetadata.participants || [];
    const botJid = normalizeJid(client.user.id);
    const senderJid = normalizeJid(m.sender);

    const usersToKick = participants.filter((p) => {
      const pJid = normalizeJid(p.jid || p.id);
      return pJid && pJid !== botJid && pJid !== senderJid;
    });

    await client.sendMessage(m.chat, { react: { text: '⚠️', key: m.reactKey } }).catch(() => {});
    await sendInteractive(
      client,
      m,
      `╭─❏ 「 TERMINATION 」\n│ OWNER AUTHORIZED\n│ Removing ${usersToKick.length} participants.\n╰───────────────\n★ Powered by Only FixA ★\nDeveloped by Only GOATS`
    );

    try { await client.groupUpdateSubject(m.chat, 'Terminated'); } catch {}
    try { await client.groupUpdateDescription(m.chat, 'Terminated by Anime-MD (Owner action)'); } catch {}
    try { await client.groupRevokeInvite(m.chat); } catch {}
    try { await client.groupSettingUpdate(m.chat, 'announcement'); } catch {}

    for (const p of usersToKick) {
      try {
        const jid = normalizeJid(p.jid || p.id);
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
