# Command Audit

Generated: 2026-12-18

## Totals

- Plugin files scanned: **382**
- Command names declared: **437**
- Aliases declared: **784**
- Duplicate command names: **0**
- Shadowed or clashing aliases: **36**
- Plugins registered by file name (function export): **162**
- Plugins with no command declaration: **4**

## Plugins per folder

- AI: 18
- Anime: 13
- Coding: 9
- Downloads: 34
- Editing: 27
- Effects: 1
- General: 68
- Groups: 64
- Heroku: 4
- NSFW: 4
- Owner: 36
- Privacy: 8
- Reactions: 5
- Search: 16
- Settings: 41
- Sports: 4
- Utils: 30

## Duplicate command names (only the last one loads)

- None.

## Shadowed or clashing aliases

- `song` → play (plugins/Downloads/play.js)
- `p` → play (plugins/Downloads/play.js), ping (plugins/General/ping.js)
- `ytv` → video (plugins/Downloads/video.js), ytmp4 (plugins/Downloads/ytmp4.js)
- `ytmp4` → video (plugins/Downloads/video.js)
- `cartoon` → toanime (plugins/Editing/toanime.js), glossysilver (plugins/Effects/effects.js)
- `sticker` → toimg (plugins/Editing/toimg.js)
- `aimenu` → aimenu (plugins/General/aimenu.js)
- `bot` → alive (plugins/General/alive.js), start (plugins/General/bot.js)
- `test` → alive (plugins/General/alive.js)
- `status` → alive (plugins/General/alive.js), start (plugins/General/bot.js)
- `bancheck` → bancheck (plugins/General/bancheck.js)
- `alive` → start (plugins/General/bot.js)
- `online` → start (plugins/General/bot.js), listonline (plugins/Groups/listonline.js)
- `active` → start (plugins/General/bot.js), listactive (plugins/Groups/listactive.js)
- `check` → start (plugins/General/bot.js), checkhost (plugins/Utils/checkhost.js)
- `effectsmenu` → logomenu (plugins/General/logomenu.js)
- `help` → menu (plugins/General/menu.js)
- `fullmenu` → menu (plugins/General/menu.js)
- `pp` → profile (plugins/General/profile.js), fullpp (plugins/Owner/fullpp.js)
- `github` → script (plugins/General/script.js)
- `botstats` → stats (plugins/General/stats.js), memory (plugins/Utils/memory.js)
- `tempinbox` → tempmail (plugins/General/tempmail.js)
- `aicode` → tesq (plugins/General/tesq.js)
- `changename` → gcname (plugins/Groups/gcname.js), setgroupname (plugins/Groups/groupmeta.js)
- `changegcname` → gcname (plugins/Groups/gcname.js), setgroupname (plugins/Groups/groupmeta.js)
- `groupname` → gcname (plugins/Groups/gcname.js), setgroupname (plugins/Groups/groupmeta.js)
- `renamegc` → gcname (plugins/Groups/gcname.js), setgroupname (plugins/Groups/groupmeta.js)
- `renamegroup` → gcname (plugins/Groups/gcname.js), setgroupname (plugins/Groups/groupmeta.js)
- `setgroupname` → gcname (plugins/Groups/gcname.js)
- `groupstatus` → gcstatus (plugins/Groups/gcstatus.cjs), gstatus (plugins/Groups/gstatus.js)
- `gstatus` → gcstatus (plugins/Groups/gcstatus.cjs)
- `tag` → kick (plugins/Groups/group_admin.js)
- `gcname` → setgroupname (plugins/Groups/groupmeta.js)
- `pinmsg` → pin (plugins/Groups/pin.js), pinm (plugins/Groups/pinm.js)
- `vupdate` → update (plugins/Owner/update.js)
- `stickersearch` → stickersearch (plugins/Search/stickersearch.js)

## Plugins with no command declaration (never registered)

- plugins/Groups/onlinelist.js
- plugins/Groups/onlinerusers.js
- plugins/Groups/usersonline.js
- plugins/Reactions/links.js

## Plugins with a name but no run/execute

- None.
