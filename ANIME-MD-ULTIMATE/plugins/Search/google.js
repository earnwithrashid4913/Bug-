import { sendInteractive } from '../../lib/sendInteractive.js';
  import axios from 'axios';
export default async (context) => {
  const { client, m, text } = context;
  await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

  if (!text) {
    sendInteractive(client, m, 
      "╭─❏ 「 USAGE 」\n│ 🚫 Please provide a search term!\n│ Example: .google What is treason\n╰───────────────\n★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖"
    );
    return;
  }

  try {
    let { data } = await axios.get(
      `https://www.googleapis.com/customsearch/v1?q=${text}&key=${process.env.GOOGLE_API_KEY || ''}&cx=baf9bdb0c631236e5`
    );

    if (data.items.length == 0) {
      sendInteractive(client, m, 
        "╭─❏ 「 ERROR 」\n│ ❌ Unable to find any results\n╰───────────────\n★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖"
      );
      return;
    }

    let tex = "";
    tex += "╭─❏ 「 GOOGLE SEARCH 」\n";
    tex += "│ 🔍 Search Term: " + text + "\n";
    tex += "";

    for (let i = 0; i < data.items.length; i++) {
      tex += "│ Result " + (i + 1) + "\n";
      tex += "│ 🪧 Title: " + data.items[i].title + "\n";
      tex += "│ 📝 Description: " + data.items[i].snippet + "\n";
      tex += "│ 🌐 Link: " + data.items[i].link + "\n";
      tex += "";
    }

    sendInteractive(client, m, tex);
  } catch (e) {
    sendInteractive(client, m, 
      "╭─❏ 「 ERROR 」\n│ ❌ An error occurred: " + e.message + "\n╰───────────────\n★ 𝔓𝔬𝔴𝔢𝔯𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔉𝔦𝔁𝔄 ★\n𝔇𝔢𝔳𝔢𝔩𝔬𝔭𝔢𝔡 𝔟𝔶 𝔒𝔫𝔩𝔶 𝔊𝔒𝔄𝔗𝔖"
    );
  }
};