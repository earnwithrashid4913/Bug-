import axios from 'axios';
import * as cheerio from 'cheerio';
import { sendInteractive } from '../../lib/sendInteractive.js';

export default async (context) => {
    const { client, m, text } = context;
    const reactKey = m.reactKey || m.key;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: reactKey } }).catch(() => {});

    if (!text) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: reactKey } }).catch(() => {});
        return sendInteractive(client, m, `╭─❏ 「 XVIDEOS」\n│ You dumb fuck, type something.\n│ I'm not psychic.\n╰───────────────\n> ★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`);
    }
    if (text.length > 150) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: reactKey } }).catch(() => {});
        return sendInteractive(client, m, `╭─❏ 「 XVIDEOS」\n│ Keep your search under 150 characters.\n╰───────────────\n> ★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`);
    }

    const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

    try {
        await client.sendMessage(m.chat, { react: { text: '⌛', key: reactKey } });

        const searchRes = await axios.get(`https://www.xvideos.com/?k=${encodeURIComponent(text.trim())}&sort=new`, {
            headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' },
            timeout: 15000
        });

        const $s = cheerio.load(searchRes.data);
        let firstHref = null;
        $s('div.thumb-block a[href^="/video"]').each((i, el) => {
            if (!firstHref) firstHref = $s(el).attr('href');
        });

        if (!firstHref) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: reactKey } });
            return sendInteractive(client, m, `╭─❏ 「 XVIDEOS 」
│ \n│ Couldn't find shit for "${text}".\n│ Try better keywords, retard.\n╰───────────────\n> ★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`);
        }

        const videoUrl = `https://www.xvideos.com${firstHref}`;
        const videoRes = await axios.get(videoUrl, {
            headers: { 'User-Agent': UA },
            timeout: 15000
        });

        const html = videoRes.data;
        const highUrl = /html5player\.setVideoUrlHigh\('([^']+)'\)/.exec(html)?.[1];
        const lowUrl = /html5player\.setVideoUrlLow\('([^']+)'\)/.exec(html)?.[1];
        const thumb = /html5player\.setThumbUrl169\('([^']+)'\)/.exec(html)?.[1];
        const videoTitle = /html5player\.setVideoTitle\('([^']+)'\)/.exec(html)?.[1] || 'Untitled';

        const mp4Url = highUrl || lowUrl;
        if (!mp4Url) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: reactKey } });
            return sendInteractive(client, m, `╭─❏ 「 XVIDEOS 」
│ \n│ Found it but no MP4 link. Try a different search.\n╰───────────────\n> ★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`);
        }

        const cleanTitle = `${videoTitle.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 60)}`;

        await client.sendMessage(m.chat, { react: { text: '✅', key: reactKey } });

        await client.sendMessage(m.chat, {
            video: { url: mp4Url },
            mimetype: 'video/mp4',
            fileName: `${cleanTitle}.mp4`,
            caption: `╭─❏ 「 XVIDEOS」
│ *${videoTitle.slice(0, 80)}*\n│ \n│ Go jerk off somewhere else.\n╰───────────────\n> ★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`,
            contextInfo: {
                externalAdReply: {
                    title: videoTitle.length > 80 ? videoTitle.substring(0, 77) + '...' : videoTitle,
                    body: 'Suck it up',
                    thumbnailUrl: thumb || '',
                    sourceUrl: videoUrl,
                    mediaType: 2,
                    renderLargerThumbnail: true } } });

    } catch (error) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: reactKey } });
        sendInteractive(client, m, `╭─❏ 「 ERROR」
│ Everything broke because\n│ you're cursed. Fix your life.\n│ ${error.message?.slice(0, 60)}\n╰───────────────\n> ★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`);
    }
};
