# Ugly Games SDK

Publish browser games on [Ugly Games](https://www.uglygames.net), with scores, saves and multiplayer. It works with three.js, Phaser,
Godot 4 and plain HTML5.

## Let your AI agent do it

Connect your agent to our MCP server. It tells the agent how to rate the game, add the SDK and upload.

```sh
claude mcp add --transport http ugly-games https://www.uglygames.net/mcp
codex mcp add ugly-games --url https://www.uglygames.net/mcp
```

Let it in through your browser, and it can create the game and upload it: type `/mcp` in Claude Code, or run `codex mcp login ugly-games`.

Then ask: "Publish my game to Ugly Games. Use the ugly-games MCP server and call start_here first."

The [guide](guide.md#connect-your-ai) has the steps for other agents.

## Add the SDK to a game

There's nothing to install. Our site adds the file to every game, so load it from there and don't copy it into your build:

```html
<script src="/_platform/ugly-games.js"></script>
```

```js
const { player } = await UglyGames.init();
await UglyGames.submitScore("main", 1200);
const progress = (await UglyGames.save.get()) ?? { level: 1 };
UglyGames.save.set(progress);
```

That address works only on Ugly Games. When the game runs elsewhere, check for `window.UglyGames` before you use it.

## What's here

| File                                                                                       | What it's for                                                                                |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| [`guide.md`](guide.md)                                                                     | Everything about publishing: rating, scores, saves, multiplayer, stopping cheats             |
| [`publish/publish.mjs`](publish/publish.mjs)                                               | Uploads a game from your computer or build system. Needs Node 22.2 or newer and nothing else |
| [`publish/github-action.yml`](publish/github-action.yml)                                   | Uploads from GitHub Actions                                                                  |
| [`godot/ugly_games.gd`](godot/ugly_games.gd)                                               | The add-on for Godot 4                                                                       |
| [`ugly-games.js`](ugly-games.js), [`godot/ugly-games-godot.js`](godot/ugly-games-godot.js) | The SDK our site serves, here for you to read                                                |

You need a developer account to publish: apply at [uglygames.net/dev](https://www.uglygames.net/dev).

Found a mistake or missing something? Open an issue. This repo is a copy of files we keep elsewhere, so we make the change there.

[MIT license](LICENSE)
