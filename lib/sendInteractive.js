import { getDeviceMode } from './deviceMode.js';
import { FOOTER } from './brand.js';

export async function sendInteractive(client, m, text) {
    const device = await getDeviceMode();
    if (device === 'ios') {
        return client.sendMessage(m.chat, { text });
    }
    return client.sendMessage(m.chat, {
        text,
        title: "Anime-MD",
        subtitle: "Q",
        footer: FOOTER,
        interactiveButtons: [
            {
                name: "inapp_signup",
                buttonParamsJson: JSON.stringify({}),
            },
        ],
    });
}
