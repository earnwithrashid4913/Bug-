export default {
    name: 'testbutton',
    aliases: ['tb'],
    description: 'Send a single select list (iOS and Android)',
    run: async (context) => {
        const { client, m, prefix } = context;

        await client.sendMessage(m.chat, {
            text: 'Pick a command to run:',
            footer: '★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔵𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖',
            buttonText: 'Open List',
            sections: [{
                title: 'Bot Commands',
                rows: [
                    { title: 'Ping', description: 'Check bot response time', rowId: `${prefix}ping` },
                    { title: 'Alive', description: 'Confirm bot is running', rowId: `${prefix}alive` },
                    { title: 'Menu', description: 'Open the main menu', rowId: `${prefix}menu` }
                ]
            }]
        });
    }
};
