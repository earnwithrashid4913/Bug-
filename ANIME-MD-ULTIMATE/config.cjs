'use strict';

module.exports = {
  botName: 'Anime-MD',
  ownerName: 'Only F!xa Dev',
  prefix: '.',
  isMultiUser: true,

  telegram: {
    enabled: true,

    // Paste BotFather token here:
    botToken: 'YOUR_TELEGRAM_BOT_TOKEN',

    // Paste your Telegram numeric user ID here:
    ownerIds: ['6531042566'],

    pairingMessage: 'Please enter your WhatsApp number with country code (e.g., 923001234567):',
    publicMode: true,
    premiumOnly: false,
    startImage: 'https://files.catbox.moe/cvdoo3.png',
    connectedImage: 'https://files.catbox.moe/uuuqdm.png',
    controllerDbPath: './data/telegram-controllers.json',
    requiredChannels: []
  },

  session: {
    useSessionFile: true,
    sessionFilePath: './session.json',
    sessionString: ''
  },

  countryCode: '92',
  authDir: './Session',
  dataDir: './data',

  AUTO_FOLLOW_CHANNELS: [
    '120363433734757592@newsletter',
    '120363415682385002@newsletter',
    '120363434690873370@newsletter',
  ],
  AUTO_REACT_CHANNELS: [
    '120363433734757592@newsletter',
    '120363415682385002@newsletter',
    '120363434690873370@newsletter',
  ],
  CHANNEL_REACT_EMOJIS: ['❤️', '🔥', '👍🏻', '🤩', '⚡', '🗿', '😮', '💯'],
};
