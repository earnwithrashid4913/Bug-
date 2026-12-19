import { getDeviceMode } from './deviceMode.js';
import { FOOTER } from './brand.js';
import { normalizeThemeText } from './theme.js';

export async function sendInteractive(client, m, text) {
    const themed = normalizeThemeText(String(text == null ? '' : text));
    const device = await getDeviceMode();
    if (device === 'ios') {
        return client.sendMessage(m.chat, { text: themed });
    }
    return client.sendMessage(m.chat, {
        text: themed,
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
