# Anime-MD Ultimate — Pairing Tutorial (Simple)

Edit only **config.cjs** (same values also in config.js for reference).
No .env needed for Telegram / session for these settings.

---

## A) Session.json se connect (single bot session)

1. Host pe bot pehle se pair ho chuka ho to `Session/` folder + `creds.json` already hota hai — kuch mat karo.
2. Naya session string ho to:
   - `session.json` me paste karo, ya
   - `config.cjs` me:
     ```js
     session: {
       useSessionFile: true,
       sessionFilePath: './session.json',
       sessionString: 'YAHAN_SESSION_STRING'
     }
     ```
3. `npm start`
4. Log me "No session detected" aaye to session string galat / empty hai — dubara pair karo.

---

## B) Telegram Pairing (multi-user)

1. Telegram pe @BotFather se bot banao → token copy.
2. Apna Telegram numeric ID lo (@userinfobot se).
3. `config.cjs` me:

```js
telegram: {
  enabled: true,
  botToken: '123456:AAH....',          // BotFather token
  ownerIds: ['7123456789'],            // sirf numbers, quotes me
  publicMode: true,
  premiumOnly: false,
  ...
}
```

4. `enabled: true` rakho **sirf** jab token + ownerIds dono sahi hon.
5. Galat / placeholder pe bot **crash nahi** karega — log me clear error, WhatsApp side chalti rahegi.
6. `npm start`
7. Telegram pe apne bot ko `/start` bhejo → pairing buttons / number enter (country code ke sath, bina + ke) e.g. `923001234567`
8. Jo code aaye WhatsApp me **Linked devices → Link with phone number** pe daalo.
9. Success ke baad session `Session/telegram-pairings/<telegramId>/<number>/` me save hota hai.

`enabled: false` = Telegram bilkul band, koi error nahi.

---

## C) Multi-user meaning

- `isMultiUser: true` + Telegram pairing = har Telegram owner apne WhatsApp numbers pair kar sakta hai (isolated sessions).
- Ultimate ka **primary** WhatsApp client ab bhi `Session/` + session.json / sessionString se chalta hai.
- Telegram-paired sessions alag folders me rehti hain.

---

## D) Common errors

| Log | Matlab | Fix |
|-----|--------|-----|
| TELEGRAM enabled=true but botToken missing | Placeholder chhod diya | config.cjs me real token |
| ownerIds empty | ID number nahi | numeric ID array me |
| No session detected | Primary WA session nahi | session.json / Telegram pair / QR path |
| sharp-linux-x64.node | Windows node_modules Linux pe | wipe node_modules, Linux pe npm install |
| AutoPatch exit 0 offline | purana restart | is zip me disabled |

---

## E) Fresh host steps

```bash
cd /home/container
# config.cjs edit karo (token / owners / session)
rm -rf node_modules package-lock.json
export npm_config_platform=linux
export npm_config_arch=x64
npm install --os=linux --cpu=x64 --platform=linux --arch=x64 --foreground-scripts --force
npm start
```
