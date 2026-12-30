# Publishing a game

For anyone making a game for the platform. It takes a ZIP of a web game made with three.js, Phaser, Godot or plain
HTML5.

The SDK, the publishing tools and this guide are also [on GitHub](https://github.com/uglypumpkins/uglygames-sdk), with the MIT license.

## Publish

1. Sign in and open **Your games**. The first time, you fill in an
   application there: what you make, how to reach you, and that you agree to the [terms](https://www.uglygames.net/terms). Open the link we
   email you to confirm your address. Once an admin has approved it, set up a passkey.
2. Add the game. Its menu is on the left. Open **Builds** and upload its web export as a ZIP with `index.html` at the top.
3. Checks run, usually in under a minute. Fix anything marked **Must fix** and play the preview.
4. Open **Category and rating**. Copy the questions there for your AI and paste its answers back, or answer them yourself.
   Without them it can't go live or be opened to everyone.
5. Choose **Make live** if you're a publisher, or **Send for approval** if not. It shows the answers and the ages they mean, and you
   confirm that they're right.
6. A new game is private. Under **Who can play**, choose **Open to everyone** when you want the public to have it.

To undo a release, open **Builds** and, under **Releases**, go back to an earlier one. It takes effect in a few seconds.

## Connect your AI

Tell your AI agent to connect to our MCP server before the first upload. It then knows how to publish here, how to rate the game and where
the SDK is. Once you let it in, it can also create the game and upload it.

| Agent | How |
| --- | --- |
| Claude Code | `claude mcp add --transport http ugly-games https://www.uglygames.net/mcp` |
| Codex | `codex mcp add ugly-games --url https://www.uglygames.net/mcp` |
| Gemini CLI | `gemini mcp add --transport http ugly-games https://www.uglygames.net/mcp` |
| VS Code with Copilot | Save as `.mcp.json` in your game's folder: `{ "mcpServers": { "ugly-games": { "type": "http", "url": "https://www.uglygames.net/mcp" } } }` |
| Another agent | Add a remote MCP server (HTTP) with the address `https://www.uglygames.net/mcp` |

Then let it in. In Claude Code, type `/mcp`, choose **ugly-games** and then **Authenticate**. For Codex, run `codex mcp login ugly-games`.
Your browser opens our site: sign in, choose what the agent may do and press **Allow**. The agent never sees your password, and there's no key to copy.

- It can create games and upload builds. Making builds live and choosing who can play are off unless you tick them.
- Press Allow only when you just told your own agent to sign in.
- Your browser and the agent have to be on the same computer. An agent that can't sign in uses an [API key](#let-an-ai-agent-publish-for-you).
- To stop it, open **API keys** and choose **Disconnect**. You sign it in again after 90 days, or after 30 days without using it.

Then send it: "Publish my game to Ugly Games. Use the ugly-games MCP server and call start_here first."

## Test version and real version

Add the game twice, such as **Pumpkin Run** and **Pumpkin Run Test**. They are separate games: each has its own ID,
builds, scores, saves, upload tokens and approved outside addresses.

1. Upload to the test game and make the build live there. It stays private.
2. Choose **Create invite link** and send it to your testers. They sign in and join; you can remove them later.
3. When the build is right, choose **Copy to another game** on it. The real game gets exactly those files.
4. Open the real game and choose **Make live**. Until then its players keep the version they have.

You can also upload to each game directly, from the same branch or different ones.

## Publish from your game's repo

Create an upload token on the game's page. Copy
[`publish.mjs`](https://www.uglygames.net/guide/publish.mjs) into the repo; it needs Node 22.2 or newer and nothing else.

```sh
UGLY_GAME_ID=... UGLY_UPLOAD_TOKEN=... node publish.mjs ./dist
```

It uploads the folder, waits for the checks, and prints what they found and where to play it. It fails if the build does, so it
works in any build system. For GitHub Actions, copy [`github-action.yml`](https://www.uglygames.net/guide/github-action.yml) too: it sends
every push on `main` to your test game and every version tag to the real one. Hidden files are left out.

A token can upload to one game, works for 90 days, and can't make a build live.

## Let an AI agent publish for you

An agent on your own computer can [sign in through your browser](#connect-your-ai), which needs no key. For a build system, or an agent that can't
sign in, use an API key: open **API keys** in the menu, choose **Create API key** and tick what it may do. Leave **Make builds live** off if you want to
look at each build first.

### Hand over the key safely

1. Save it in a file named `.env` in your game's folder, as `UGLY_API_KEY=...`. The page has a button that copies that line.
2. Add `.env` to `.gitignore`, so the key never goes to GitHub.
3. Tell your AI where the key is, not what it is. The page has a message to copy.

**Never paste a key into a chat, an issue or your game's code.** Chats are saved, and anyone who reads the key can use it. If
that happens, remove the key on that page, which stops it at once, and create another. The checks refuse a build that has
a key in it.

The platform keeps a log of what each person and each key did, by the name you gave the key. So give every program its own.

### For the agent

- Don't open, print or log `.env`, and don't put the key in a command. Node reads the file itself with `--env-file`.
- Ask before you use `--public`, unless the person already told you to open the game to everyone.

Describe the game in `game.json`:

```json
{
  "title": "Pumpkin Run",
  "description": "Jump the gaps.",
  "controls": "Space to jump",
  "orientation": "landscape",
  "boards": {
    "main": { "label": "High scores", "direction": "high", "minScore": 0, "maxScore": 100000, "unit": "pts" }
  }
}
```

Save the category and what's in the game as `content-rating.json` in the same folder: see [Category and rating](#category-and-rating).

```sh
curl -sO https://www.uglygames.net/guide/publish.mjs
node --env-file=.env publish.mjs ./dist --game game.json --live
```

- The first run creates the game and writes its `id` into `game.json`. Commit that line. Later runs use it to update the same
  game and add a build, even after you change the title.
- `--live` makes the build live once it passes. A new game stays private unless you add `--public`.
- `orientation` is `landscape`, `portrait`, or `any` for a game that adapts: wide on a computer, tall on a phone.
- If a check says a person has to look, the command stops there and you make it live on the game's page. That also happens the first
  time, and whenever the answers in `content-rating.json` change: a person confirms them. After that a key can release by itself.
- Add `"team": "Your Team"` to `game.json` to create the game as one of your teams. A game that exists stays where it is.
- A key works for 90 days on every game you can work on. It stops on a team's games when you leave the team. In a build system, keep it in the system's secrets.

The command uses the same API you can call yourself, with the header `Authorization: Bearer <key>`:

| Permission | Requests |
| --- | --- |
| any | `GET /v1/teams`, `GET /v1/games`, `GET /v1/games/:id`, `GET /v1/games/:id/builds/:build`, `GET /v1/games/:id/numbers?days=28` (1 to 90) |
| `games` | `POST /v1/games`, `PATCH /v1/games/:id`, `PUT /v1/games/:id/boards/:key`, `PUT` or `DELETE /v1/games/:id/cover` (the picture as `image/png`, `image/jpeg` or `image/webp`) |
| `upload` | `POST /v1/games/:id/builds` (the ZIP as `application/zip`), `PUT /v1/games/:id/rating` (what's in `content-rating.json`), `POST /v1/games/:id/builds/:build/copy` `{to}` |
| `release` | `POST /v1/games/:id/releases` `{buildId}` once a person confirmed the same answers, `/rollback` `{releaseId}`, `/unpublish` |
| `access` | `POST /v1/games/:id/visibility` `{public}`, `/invite`, `DELETE /v1/games/:id/testers/:user` |

## Category and rating

Every release needs a category and answers about what's in the game. Players find games by category, and see an age and the reasons for
it. Both change with the next release.

Let your AI answer, and keep the answers in your repo as `content-rating.json`:

```json
{
  "genre": "platformer",
  "subgenre": "runner",
  "content": { "violence": "fantasy", "blood": "none", "…": "every question, see below" },
  "why": { "violence": "You bop crows with a pumpkin; they fly off." }
}
```

- `publish.mjs` sends the file along from the folder you run it in. If you make the ZIP yourself, put it next to `index.html`.
- **Already uploaded?** Send the answers by themselves: paste them or choose the file under **Category and rating**, or run
  `node --env-file=.env publish.mjs --rating --game game.json`. Later uploads keep them, also when the file isn't in the ZIP.
- `why` is optional: a short reason for an answer, up to 300 letters. The person who confirms the rating sees it. Players don't.
- When a build passes the checks, its file becomes the game's answers. You can correct them on the game's page under **Category and
  rating**. The next upload keeps your correction, unless the file changed too. So correct the file as well.
- **A person confirms the answers** when they make the build live, and answers for them. An AI agent can't do that part, so it should show
  you its answers and tell you where to confirm them.
- Answer for the strongest thing a player can come across, however rare, and answer again when an update changes it. If you aren't sure,
  choose the stronger answer.
- The ages are our own estimates, not official ratings, so don't put the logo of a rating system in your game.
- A game with real-money gambling, sexual scenes, hate, or drugs as a reward can't be published here. Others can, up to ages 17 and up in
  the US.
- Some countries rate the same game higher. Where that's too high for this site, people there don't see it. The page shows which
  countries. Poker or slots with play chips, for example, are hidden in Europe, Brazil, Australia and South Korea. So is gore. We don't
  ask players for their age, so we don't show games where the law wants it checked.
- Play chips have to be free. Players can't trade them or cash them in, and they get more when they run out.

| `genre` | Category | `subgenre`, if you want one |
| --- | --- | --- |
| `action` | Action | `arcade`, `fighting`, `rhythm`, `open` |
| `adventure` | Adventure | `exploration`, `hidden`, `story` |
| `cards` | Cards and board | `solitaire`, `cards`, `board`, `dice`, `casino` |
| `casual` | Party and casual | `drawing`, `minigames`, `playground`, `quiz` |
| `education` | Education |  |
| `platformer` | Platformer | `classic`, `runner`, `climb` |
| `puzzle` | Puzzle | `blocks`, `escape`, `logic`, `match`, `word` |
| `roleplay` | Role-play | `animal`, `dress`, `life`, `pets` |
| `rpg` | RPG | `action`, `open`, `turns` |
| `shooter` | Shooter | `bubbles`, `royale`, `deathmatch`, `pve`, `scroll` |
| `simulation` | Simulation | `clicker`, `idle`, `physics`, `sandbox`, `tycoon`, `vehicles` |
| `social` | Social |  |
| `sports` | Sports and racing | `racing`, `sports` |
| `strategy` | Strategy | `realtime`, `tower`, `turns` |
| `survival` | Survival | `versus`, `escape`, `waves` |
| `media` | Entertainment | `music`, `showcase`, `video` |
| `other` | Something else |  |

`content` has an answer for every question:

| Question | | Answers |
| --- | --- | --- |
| `violence` | Is there violence? | `none`: None<br>`comic`: Slapstick: nobody really gets hurt<br>`fantasy`: Cartoon or fantasy fighting<br>`people`: People or human-like characters are hurt, without details<br>`realistic`: It looks real, or people are killed<br>`cruel`: Torture, mutilation or attacks on the defenseless |
| `blood` | Is there blood? | `none`: None<br>`some`: A little, or it looks unreal<br>`lots`: A lot, or it looks real<br>`gore`: Open wounds, bones or body parts |
| `fear` | Is it scary? | `none`: No<br>`spooky`: A bit spooky or tense<br>`horror`: Monsters or sudden scares<br>`intense`: Real horror, most of the time |
| `sexual` | Is there romance, nudity or sex? | `none`: None<br>`suggestive`: Flirting, suggestive jokes or clothes<br>`nudity`: Nudity that isn't sexual<br>`sexual`: Sexual scenes or nudity, not explicit (not allowed here)<br>`explicit`: Explicit sex (not allowed here) |
| `language` | Is there bad language? | `none`: None<br>`mild`: Mild swearing or insults<br>`strong`: Strong swearing, now and then<br>`often`: Strong or sexual swearing, often |
| `crude` | Are there toilet jokes? | `none`: None<br>`some`: Burps, farts and the like |
| `substances` | Are there alcohol, tobacco or drugs? | `none`: None<br>`shown`: Alcohol or tobacco is shown or mentioned<br>`used`: Characters drink or smoke<br>`drugs`: Illegal drugs are shown or used<br>`praised`: Drugs are shown as something good, or rewarded (not allowed here) |
| `gambling` | Is there gambling? | `none`: None<br>`theme`: It looks like a casino, but nobody bets<br>`chips`: Players bet play chips, as in poker, blackjack or slots<br>`money`: Players can win or lose real money or prizes (not allowed here) |
| `hate` | Are people put down for who they are, such as their race, religion or gender? | `none`: No<br>`shown`: It's shown, and the game doesn't approve of it<br>`approved`: The game joins in (not allowed here) |
| `symbols` | Are there Nazi or other extremist symbols? | `none`: No<br>`some`: Yes |
| `contact` | Can players write, talk or draw something that other players see? | `none`: No<br>`safe`: Yes, and they can block and report each other<br>`open`: Yes, without a way to block and report |
| `online` | Do people play together online? | `no`: No<br>`yes`: Yes |
| `ai` | Can players talk with an AI in the game? | `no`: No<br>`yes`: Yes |
| `return` | Does the game push people to come back every day? | `none`: No<br>`reward`: It gives a daily reward<br>`loss`: People lose something if they stay away |

## What players think of it

Signed-in players can keep your game as a favorite, and give it one thumb up or down once they've played it. Everyone sees the
share of thumbs up. The game's **Overview** shows you the counts, and how many players keep it as a favorite, but not who.

## Numbers

**Numbers** on your game's page shows how many people play, for how long, how many come back the next day, after 7 and after 30 days,
how fast the game loads, where players come from, and what breaks. You don't have to add anything, but errors need our SDK in the game.

- To see how a link of yours does, add `?utm_source=name` to it.
- An error shows once it happened in 3 plays, or in a play of your own team. Your team's plays count for nothing else.
- Plays that end before the game has loaded are under **Left while loading**. If there are many, make the first download smaller.

## Work as a team

Open **Teams** in the menu to create a team, and send each person their own invite link, which works once.
If they use an AI agent, **Copy message for their AI** gives you the link with instructions for that agent. You can be in several teams.

| Role | Can |
| --- | --- |
| Tester | Play the team's private games |
| Developer | Also upload builds, and edit details and leaderboards |
| Publisher | Also make builds live, go back, take down, change the cover, and decide who can play |
| Owner | Also manage the team, move and share its games, and handle upload tokens |

- A new game asks whether to publish it as yourself or as a team. Move a game you have under
  **Publisher and teams** in its menu.
- **Share with a team** lets another team work on the game, up to the role you pick. Your name or your team's stays on it.
- API keys are personal. Everyone makes their own, and it does only what its owner's role allows at that moment.

## What a game can and can't do

| | |
| --- | --- |
| Works | Canvas, WebGL, WebAssembly, sound, mouse capture, gamepads, web workers, `localStorage` |
| Blocked | Other sites, `eval` and `new Function`, popups, forms, frames, service workers, camera, microphone, location |
| Limits | ZIP 95 MB, 400 MB unpacked, 150 MB per file, 2,000 files |

- Put every file in the ZIP, fonts and libraries included. Loading from a CDN won't work.
- Start web workers from a blob, not from a file. With Vite, import them with `?worker&inline`.
- A `<form>` never sends its `submit` event. Use the button's `click` and the Enter key.
- If the game needs another server, ask for its address under **Outside addresses**. An admin decides.
- Saves in `localStorage` belong to your game and survive updates. They stay on one device.
- **Cover art:** upload a picture under **Cover art**, or put `cover.png`, `cover.webp` or `cover.jpg` in the ZIP. Make it 16:9, under
  3 MB, and not animated. An admin looks at each new picture before players see it. Until then the site shows the cover you had,
  or a screenshot. The one from the game's page wins over the one in the ZIP.
- **Shared links and search results** show the game's title, its cover and the first 200 letters of its description. So start the
  description with what you do in the game.
- **Godot:** export with threads off. **three.js and Phaser:** bundle the library.

### The bar beside your game

Every game has a bar of ours with **Full screen** and **Exit**, so yours doesn't need them. On a computer it's under the game, also in
full screen. On a phone your game fills the screen beside it, so it's a little less tall than the screen, or less wide when the phone is
held sideways. Exit ends the game right away and your game isn't told, so [save](#saves) as you go.

## Multiplayer

Players join a room from a link, or from the site once its host opens it to anyone. Your rules run on our servers, so you need
no server of your own. Room codes, invite links, reconnecting and names are done for you. It works for fast games and for turn-based ones.

**1. Your rules.** Put one file named `room-server.js` at the top of the ZIP, next to `index.html`. Players can't download it.

```js
export const config = {
  maxPlayers: 4, // 1 to 32
  maxWatchers: 10, // people who only look on; 0 if left out
  tickRate: 30, // onTick calls a second, up to 60. Leave it out for a turn-based game.
  reconnectSeconds: 45, // how long a dropped player's place is kept, up to 600
};

export function createRoom(room) {
  const scores = new Map();
  return {
    onJoin(player) { scores.set(player.id, 0); }, // { id, name, watching, connected, ping }
    onMessage(player, data) {
      if (player.watching || data?.tap !== true) return; // never trust what a player sends
      scores.set(player.id, scores.get(player.id) + 1);
    },
    onTick(seconds) { room.broadcast({ scores: [...scores] }, { skippable: true }); },
    onAway(player) {}, // lost the connection; the place is kept
    onBack(player) { room.send(player, { scores: [...scores] }); }, // they may have missed messages
    onLeave(player) { scores.delete(player.id); },
    onClose() {},
  };
}
```

- `room` has `players`, `send(player, data)`, `broadcast(data)`, `close(why)`, `seed`, and `options` from whoever opened it.
- `skippable: true` is for messages that the next one replaces, such as positions. A player with a slow line then skips some
  and doesn't fall behind.
- It has to be one file without imports of your own (Node's, such as `node:crypto`, work), 2 MB at most. With Vite or esbuild, bundle it as an ES module.
- It has no network, files or storage. When a room ends, what it knew is gone.

**2. Your game.** After loading the SDK:

```js
const { invite } = await UglyGames.init(); // the code of the room they come for, to play or to watch, or null
const room = invite
  ? await UglyGames.rooms.join(invite) // or .watch(code), to look on
  : await UglyGames.rooms.create({ map: "ice" }); // room.options on the server
showLink(room.invite); // a link for friends. room.code is the five letters, room.you is { id, name, watching }.
room.on("message", (data) => draw(data));
room.on("away", showReconnecting); // we reconnect by ourselves; "back" follows
room.on("closed", (why) => backToMenu(why));
room.send({ tap: true });
```

- Send JSON, a string or bytes (`Uint8Array`), 16 KB at most. Up to 120 messages a second; aim for 30.
- `room.ping` is the time to the server and back, in milliseconds. `room.leave()` gives up the place.
- Players can send each other quick phrases, such as "Good game!", with the **Chat** button we add. Your game does nothing for it, and
  `contact` in your answers stays `none`.
- **Open rooms:** a room is for friends with the link until the player who opened it picks **Open to anyone** in our bar. Then it's
  listed on the site, and strangers join it as friends do. Your game does nothing for it. If your
  answers say `contact: open`, because players can write or talk without a way to block and report, its rooms stay friends only.
- **Watchers:** with `maxWatchers` above 0, an open room also gets a **Watch** button. Whoever presses it comes in with
  `player.watching` true on the server and `room.you.watching` true in the game, even when your game calls `join`. `init()` says it
  too, as `watching`. Show them the game without its controls, and send them only what everyone may see: never a hidden hand. They can't
  chat, and nothing they do counts as a play or a score. Our page takes them out when the room ends.
- The page shows the room's code and a button that copies the link. A reload brings the player back to the same place.
- `join` can throw `missing` or `full`. `create` can throw `busy` when our servers have no room left, or `many`.
- `closed` says why: `over`, or your own reason from `room.close`. Else `crashed` or `stuck` (your code failed), `lost`, `idle`
  (two hours without a message), `replaced` (opened in another tab), `stopped` or `update` (we did it).

**Try it** with the preview link of a build: open it in two browsers. In a preview, mistakes in `room-server.js` show up in the
browser's console. The checks run it for a moment too, so code that doesn't start never goes live. Rooms stay on the
version they started with when you publish an update.

A mistake in `onMessage` is logged and the room goes on. One anywhere else ends the room. An endless loop, or more than about
160 MB of memory, ends all rooms of that game on the same machine.

Not there yet: rooms that outlive a restart, and rooms in the Godot add-on.

## Scores

Scores are optional. Add a leaderboard on the game's page, then load the SDK before your own scripts:

```html
<script src="/_platform/ugly-games.js"></script>
```

```js
const { player, playId, seed } = await UglyGames.init(); // player: { alias, signedIn }
await UglyGames.submitScore("main", 1200); // { status: "best" | "kept" | "held" | "not_signed_in" }
const { entries } = await UglyGames.topScores("main"); // [{ alias, score }]
UglyGames.on("pause", stopTheClock); // also "resume"
```

- Scores are whole numbers. Only a signed-in player's best is kept.
- A play takes scores for 24 hours and needs to be at least 2 seconds old.
- A failed call throws an error with a `code`, such as `out_of_range` or `no_board`.

**Godot:** add [`ugly_games.gd`](https://www.uglygames.net/guide/ugly_games.gd) as an autoload named `UglyGames`; the setup is at the top of that file.

```gdscript
var start = await UglyGames.init()
await UglyGames.submit_score("main", 1200)
UglyGames.report_score("main", 600) # while playing; see "Stop cheating"
```

**What players see:** set `format` and `unit` on the leaderboard, or in `game.json`. `"format": "time"` shows whole seconds as 4:05.
`"unit": "pts"` goes after a number. Every public game's leaderboards are also on [one page](https://www.uglygames.net/leaderboards).

## Saves

The platform keeps each player's progress in your game. Load the SDK as above, then:

```js
const progress = (await UglyGames.save.get()) ?? { level: 1, stars: {} }; // what you saved last, or null
progress.level++;
UglyGames.save.set(progress); // whenever something changes
```

- A signed-in player's save is in their account, so it's there on every device. A guest's is kept in their browser, and moves to
  their account when they sign in, unless the account already has one.
- A save is one value: anything JSON can hold, up to 1 MB. `set` replaces the whole of it. Call it as often as you like: only the
  newest is sent, every few seconds and when the player leaves.
- If someone plays on two devices at once, the one that is behind stops saving, and the page offers to load the newest progress.
- `set` returns a promise. If a save can't be kept, it fails with a `code`: `too_big`, `newer_save` or `signed_out`. The page
  tells the player, so you don't have to.
- Don't keep progress in `localStorage`. Safari erases it, and it stays on one device.
- Players can change their own save, so don't decide anything about other players from it.

## Stop cheating

A browser game runs on the player's device, so a determined cheater can change it. These tools stop casual cheaters and most
scripts, and cost you little. They can't prove a score is honest.

The SDK already signs every score with a key made for that one play, so a score can't be changed on the way, sent twice or
moved to another play. There's no key for you to look after.

**On the leaderboard's settings**, on the game's page:

| Setting | What it does |
| --- | --- |
| Most points in 10 seconds | Refuses a score that came faster. We time each play on our server. Go a little above your best player, big bonuses included. Leave it empty if points can jump by any amount. |
| Shortest possible game | Refuses a score from a play that was shorter |
| The game reports its score while it's played | Refuses sudden jumps, so waiting ten minutes and then sending a high score fails. Needs the setting above and `reportScore`. |
| Hold suspicious scores until I check them | On from the start. Holds a score that is more than twice as good as the best one, once 10 players have scores, or that came with a sign of cheating. |

In `game.json` they are `mostIn10s`, `minSeconds`, `reportsLive` and `hold`. Any you leave out stay as they are.

**In your game:**

```js
const score = UglyGames.protect(0); // stored scrambled, so memory search tools don't find it
score.add(50);
UglyGames.reportScore("main", score.value); // whenever it changes; sent every 10 seconds
if (player.speed > MAX_SPEED) UglyGames.flag("too fast"); // your own check; the score is held for you
await UglyGames.submitScore("main", score.value);
```

- `protect` works for any number: lives, coins, speed. Use `.value` to read or set it.
- Report the score of the round being played, and start again from 0 for a new round.
- The SDK also notices a sped-up clock, and clicks or keys that come from a script. Those only ever hold a score.

**Player scores**, on the game's page, lists what's waiting, with the reasons. An honest player can end up there too, so look
before you refuse. You can also remove a score, or block a player from your leaderboards.

If a score is refused, `submitScore` throws an error with one of these codes: `out_of_range`, `too_soon`, `not_believable`,
`blocked`.
