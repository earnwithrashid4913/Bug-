import { FOOTER } from '../../lib/brand.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

const MOODS = {
    life: [
        'Zindagi wo nahi jo mila, zindagi wo hai jo tum us se banaate ho.',
        'Har subah ek naya page hai. Kal ki galtiyan us page par nahi likhi jaati.',
        'Jo chala gaya use yaad rakhna band karo, jo paas hai use dekhna shuru karo.',
        'Sukoon bahar nahi milta. Sukoon andar se aata hai.',
        'Dheere chalna haar nahi hai, rukna haar hai.',
    ],
    love: [
        'Ishq wo nahi jo paa le, ishq wo hai jo dua mein reh jaye.',
        'Mohabbat lafzon se nahi, theharne se dikhti hai.',
        'Jise dil se chaho, uske liye waqt nahi nikalte, waqt bana lete hain.',
        'Kisi ka intezaar bhi ek tarah ki mohabbat hai.',
    ],
    sad: [
        'Kabhi kabhi tootna zaroori hai, taake andar ki roshni bahar aa sake.',
        'Aansu kamzori nahi, dil ka bojh utaarne ka tareeqa hai.',
        'Sab se mushkil waqt hi sikhaata hai ke tum kitne mazboot ho.',
        'Jo dard seh leta hai, wo baad mein kisi ka sahara ban jaata hai.',
    ],
    success: [
        'Mehnat kabhi zaya nahi hoti, bas uska waqt alag hota hai.',
        'Jo log jeetne se pehle haar maan lete hain, unhe jeet ka maza kabhi nahi milta.',
        'Raat kitni bhi lambi ho, subah aati zaroor hai.',
        'Chhoti shuruaat badi manzil tak le jaati hai.',
        'Tumhari raftaar tumhara raasta hai, kisi se compare mat karo.',
    ],
    funny: [
        'Neend poori nahi hoti, par umeed har roz poori hoti hai.',
        'Dimagh bahut use karne se ghum ho jaata hai, isliye main sochta nahi.',
        'Diet kal se. Aaj bas ek aakhri plate.',
        'Main single hoon, kyunki free time kisi ko nahi milta.',
        'Chai bana ke aane ka waqt kya hai, pura din nikal jaata hai.',
    ],
    late: [
        'Raat ke do baje ke khayal sabse sachche hote hain, sabse dhoka bhi wahi dete hain.',
        'Neend aa rahi hai? Yehi waqt hai apne aap se baat karne ka.',
        'Late night soch: kal kaam karna hai. Subah: kal dekhenge.',
    ],
};

const ALIASES = {
    zindagi: 'life',
    ishq: 'love',
    mohabbat: 'love',
    dukh: 'sad',
    khushi: 'success',
    mehnat: 'success',
    kam: 'success',
    joke: 'funny',
    mazaa: 'funny',
    maza: 'funny',
    raat: 'late',
    night: 'late',
};

const pick = (list) => list[Math.floor(Math.random() * list.length)];

const themes = (mood, s) => {
    if (mood === 'sad') return { top: '🌧️', side: '🖤', emoji: '💔', title: 'Dᴜᴋʜ' };
    if (mood === 'love') return { top: '🌹', side: '🤍', emoji: '❤️', title: 'Mᴏʜᴀʙʙᴀᴛ' };
    if (mood === 'funny') return { top: '😂', side: '🌼', emoji: '😄', title: 'Mᴀᴢᴀᴀᴋ' };
    if (mood === 'success') return { top: '🚀', side: '⭐', emoji: '🔥', title: 'Mᴇʜɴᴀᴛ' };
    if (mood === 'late') return { top: '🌙', side: '💭', emoji: '🌙', title: 'Lᴀᴛᴇ Nɪɢʜᴛ' };
    return { top: '🍃', side: '💭', emoji: '✨', title: 'Zɪɴᴅᴀɢɪ' };
};

export default {
    name: 'thoughts',
    aliases: ['thought', 'thot', 'soch', 'sayari'],
    description: 'Send a random thought or quote, by mood',
    run: async (context) => {
        const { client, m, text } = context;
        const asked = String(text || '').trim().toLowerCase().split(/\s+/)[0];
        const mood = MOODS[asked] ? asked : ALIASES[asked] || 'random';

        if (asked && !MOODS[asked] && !ALIASES[asked] && asked !== 'random') {
            return sendInteractive(
                client,
                m,
                `╭─❏ 「 Tʜᴏᴜɢʜᴛs」
│ Moods: ${Object.keys(MOODS).join(', ')}
│ Example: .thoughts sad
╰───────────────
${FOOTER}`
            );
        }

        const key = mood === 'random' ? pick(Object.keys(MOODS)) : mood;
        const line = pick(MOODS[key]);
        const t = themes(key);

        await client.sendMessage(m.chat, { react: { text: t.emoji, key: m.reactKey } }).catch(() => {});

        return sendInteractive(
            client,
            m,
            `╭━━〔 ${t.top} ${t.title} ${t.top} 〕━╮
┃ ${t.side} ${line}
╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯
${FOOTER}`
        );
    },
};
