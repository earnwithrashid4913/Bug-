import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
export default async (context) => {

    await ownerMiddleware(context, async () => {

    const { client, m } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

const Myself = await client.decodeJid(client.user.id);
    
    const {
                readreceipts,
                profile,
                status,
                online,
                last,
                groupadd,
                calladd
        } = await client.fetchPrivacySettings(true);
        
        const fnn = `╭─❏ 「 PRIVACY SETTINGS」
│ Name: ${client.user.name}\n│ Online: ${online}\n│ Profile Picture: ${profile}\n│ Last Seen: ${last}\n│ Read Receipt: ${readreceipts}\n│ Group Add: ${groupadd}\n│ Status: ${status}\n│ Call Add: ${calladd}\n╰───────────────\n★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★
𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖`;


const avatar = await client.profilePictureUrl(Myself, 'image').catch(_ => 'https://telegra.ph/file/b34645ca1e3a34f1b3978.jpg');

await client.sendMessage(m.chat, { image: { url: avatar}, caption: fnn}) 


})

}
        
