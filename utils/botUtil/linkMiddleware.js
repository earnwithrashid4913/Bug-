export default async (context, next) => {
    const { m, isBotAdmin } = context;

    if (!m.isGroup) {
        return m.reply(`╭─❏ 「 Gʀᴏᴜᴘ Oɴʟʏ」
│ This command only works in groups!\n│ Private chat? For this? Pathetic.\n╰───────────────\n★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`);
    }

    if (!isBotAdmin) {
        return m.reply(`╭─❏ 「 Aᴅᴍɪɴ Rᴇϙᴜɪʀᴇᴅ」
│ I need admin rights to get the group link!\n│ Make me admin or watch me do nothing.\n╰───────────────\n★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`);
    }

    await next();
};