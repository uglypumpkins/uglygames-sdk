#!/usr/bin/env node
/**
 * Uploads a finished web game to Ugly Games and waits for the checks. Copy this one file into your game's repo.
 * It needs Node 22.2 or newer. Set UGLY_SITE only for a test site.
 *
 * With an upload token, which can only upload to one game:
 *   UGLY_GAME_ID=... UGLY_UPLOAD_TOKEN=... node publish.mjs ./dist
 *
 * With an API key, which can also create the game and publish it, as far as its permissions allow:
 *   node --env-file=.env publish.mjs ./dist --game game.json --live --public
 *
 *   --game     describes the game. The first time creates it and writes its "id" into the file. Keep that: with it, the
 *              next time updates the same game, whatever its title is by then.
 *              { "title": "Pumpkin Run", "description": "...", "controls": "...",
 *                "orientation": "landscape", "boards": { "main": { "label": "High scores", "direction": "high",
 *                "minScore": 0, "maxScore": 100000, "mostIn10s": 2000, "minSeconds": 20 } } }
 *              Add "team": "Your Team" to create it as one of your teams.
 *   --live     makes the build live once it passes, or sends it for approval if you aren't a publisher
 *   --public   opens the game to everyone. Without it, a new game stays private.
 *
 * A release also needs content-rating.json, with the category and what's in the game. It's taken from the uploaded folder, or else
 * from the folder you run this in: see "Category and rating" in https://www.uglygames.net/guide/developers.md
 * --rating sends only that file, without a build:
 *   node --env-file=.env publish.mjs --rating --game game.json
 *
 * .env has one line, UGLY_API_KEY=... Treat a token or key like a password: never commit it, print it or paste it in a chat.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { crc32, deflateRawSync } from "node:zlib";

const MAX_ZIP = 95 * 1024 * 1024;
const RATING = "content-rating.json";

/** Every file under a folder, sorted, without hidden files. */
function listFiles(folder, inside = "") {
  return readdirSync(join(folder, inside), { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith(".") && !["Thumbs.db", "desktop.ini"].includes(entry.name))
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .flatMap((entry) => {
      const path = inside ? `${inside}/${entry.name}` : entry.name;
      if (entry.isSymbolicLink()) throw new Error(`${path} is a link. Put the real file there.`);
      return entry.isDirectory() ? listFiles(folder, path) : [path];
    });
}

/** The same files always give the same ZIP, so nothing depends on when or where it was made. "more" is files from elsewhere. */
export function zipFolder(folder, more = {}) {
  const parts = [];
  const index = [];
  let offset = 0;
  const paths = listFiles(folder);
  if (!paths.includes("index.html")) throw new Error(`There is no index.html in ${folder}.`);
  for (const path of [...new Set([...paths, ...Object.keys(more)])].sort()) {
    const data = readFileSync(paths.includes(path) ? join(folder, path) : more[path]);
    const packed = deflateRawSync(data, { level: 9 });
    const name = Buffer.from(path);
    const about = Buffer.alloc(26);
    about.writeUInt16LE(20, 0); // version needed
    about.writeUInt16LE(0x0800, 2); // names are UTF-8
    about.writeUInt16LE(8, 4); // deflate
    about.writeUInt16LE(0, 6); // time
    about.writeUInt16LE(0x21, 8); // January 1, 1980
    about.writeUInt32LE(crc32(data), 10);
    about.writeUInt32LE(packed.length, 14);
    about.writeUInt32LE(data.length, 18);
    about.writeUInt16LE(name.length, 22);
    parts.push(Buffer.from("PK\x03\x04", "latin1"), about, name, packed);
    const rest = Buffer.alloc(14);
    rest.writeUInt32LE(offset, 10);
    index.push(Buffer.from("PK\x01\x02\x14\x00", "latin1"), about, rest, name);
    offset += 30 + name.length + packed.length;
  }
  const directory = Buffer.concat(index);
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06", "latin1");
  const files = index.length / 4;
  end.writeUInt16LE(files, 8);
  end.writeUInt16LE(files, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return { zip: Buffer.concat([...parts, directory, end]), files };
}

async function main() {
  const { values: options, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      game: { type: "string" },
      live: { type: "boolean" },
      public: { type: "boolean" },
      rating: { type: "boolean" },
    },
  });
  const folder = positionals[0];
  const env = process.env;
  const site = env.UGLY_SITE || "https://www.uglygames.net";
  const token = env.UGLY_API_KEY || env.UGLY_UPLOAD_TOKEN;
  if ((!folder && !options.rating) || !token || !(env.UGLY_GAME_ID || options.game))
    throw new Error(
      "Use: UGLY_GAME_ID=... UGLY_UPLOAD_TOKEN=... node publish.mjs <folder>\n" +
        " or: node --env-file=.env publish.mjs <folder> --game game.json --live --public   (UGLY_API_KEY is in .env)\n" +
        " or, for only the category and rating: --rating instead of <folder>",
    );
  // Checked here because the error for a badly pasted one would print it.
  if (!/^gp[uk]_[A-Za-z0-9_-]{43}$/.test(token))
    throw new Error("That isn't a whole upload token or API key. Look for a missing part, a space or a line break.");
  if (token.startsWith("gpu_") && ((options.game && !options.rating) || options.live || options.public))
    throw new Error("An upload token can only upload. Use an API key in UGLY_API_KEY for --game, --live and --public.");
  if (options.rating && (folder || options.live || options.public))
    throw new Error(`--rating sends only ${RATING}. Leave out the folder, --live and --public.`);
  if (!options.rating && !statSync(folder, { throwIfNoEntry: false })?.isDirectory())
    throw new Error(`${folder} is not a folder.`);
  const { protocol, hostname } = new URL(site);
  if (protocol !== "https:" && !/^(localhost|127\.0\.0\.1|.+\.localhost)$/.test(hostname))
    throw new Error("UGLY_SITE has to start with https://, or the token could be read on the way.");

  const call = async (path, method = "GET", body = undefined) => {
    const zipped = Buffer.isBuffer(body);
    const response = await fetch(new URL(path.startsWith("/v1/") ? path : `/v1/games${path}`, site), {
      method,
      redirect: "error",
      headers: {
        authorization: `Bearer ${token}`,
        ...(body && { "content-type": zipped ? "application/zip" : "application/json" }),
      },
      body: body && (zipped ? body : JSON.stringify(body)),
    });
    const answer = await response.json().catch(() => null);
    if (response.ok && answer) return answer;
    const error = new Error(answer?.message ?? `The site answered ${response.status}.`);
    throw Object.assign(error, { status: response.status });
  };

  if (options.rating) {
    const id = env.UGLY_GAME_ID ?? JSON.parse(readFileSync(options.game, "utf8")).id;
    if (!id)
      throw new Error(`${options.game} has no "id" yet. The first upload creates the game and sends ${RATING} along.`);
    if (!existsSync(RATING)) throw new Error(`There is no ${RATING} in this folder.`);
    const { ages } = await call(`/${id}/rating`, "PUT", JSON.parse(readFileSync(RATING, "utf8")));
    for (const { where, age, shown } of ages)
      console.log(`${where}: ${age ? `ages ${age} and up` : "all ages"}${shown ? "" : ", not shown there"}`);
    console.log(`Sent. A person confirms it when they make a build live: ${new URL(`/dev/games/${id}/rating`, site)}`);
    return;
  }

  const { zip, files } = zipFolder(folder, existsSync(RATING) ? { [RATING]: RATING } : {});
  const size = `${(zip.length / 1048576).toFixed(1)} MB`;
  if (zip.length > MAX_ZIP) throw new Error(`The ZIP is ${size}. The most is 95 MB.`);
  let game = env.UGLY_GAME_ID;
  if (options.game) {
    const text = readFileSync(options.game, "utf8");
    // "slug" is from before games had IDs.
    const { id, slug: _, boards = {}, team, ...about } = JSON.parse(text);
    game ??= id;
    const { games } = await call("");
    const mine = games.find((one) => one.id === game);
    if (game && !mine) throw new Error(`${game} isn't the ID of one of your games.`);
    const same = games.find((one) => one.title === about.title);
    if (!mine && same)
      throw new Error(
        `You already have a game named ${same.title}. To update it, add "id": "${same.id}" to ${options.game}.\n` +
          "To have two with that name, add the new one on the site and use its ID.",
      );
    if (mine) {
      await call(`/${mine.id}`, "PATCH", about);
      if (team && team.toLowerCase() !== mine.publisher?.toLowerCase())
        console.log(`It isn't published by ${team}. A person can move it on the game's page.`);
    } else {
      if (team) {
        const { teams } = await call("/v1/teams");
        about.team = teams.find(({ name }) => name.toLowerCase() === team.toLowerCase())?.id;
        if (!about.team) throw new Error(`You aren't in a team named ${team}.`);
      }
      console.log(`Creating ${about.title}${team ? ` for ${team}` : ""}`);
    }
    if (!mine) {
      game = (await call("", "POST", about)).id;
      writeFileSync(options.game, text.replace("{", `{\n  "id": "${game}",`));
      console.log(`Its ID is ${game}, now in ${options.game}. Keep it there.`);
    }
    for (const [key, board] of Object.entries(boards))
      await call(`/${game}/boards/${encodeURIComponent(key)}`, "PUT", board);
  }

  console.log(`Uploading ${files} files, ${size}`);
  const build = await call(`/${game}/builds`, "POST", zip);
  console.log(`Build ${build.number} is being checked`);
  let result;
  for (const end = Date.now() + 15 * 60_000; Date.now() < end;) {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    // The upload is safe by now, so a dropped connection while waiting is no reason to give up.
    result = await call(`/${game}/builds/${build.id}`).catch((error) => {
      if (error.status && error.status < 500 && error.status !== 429) throw error;
    });
    if (result && ["passed", "failed"].includes(result.status)) break;
  }
  if (!result || !["passed", "failed"].includes(result.status))
    throw new Error("The checks are taking too long. Look at the game's page later.");
  const labels = { block: "Must fix", review: "Look at this", info: "Good to know" };
  for (const { level, message, file } of result.report ?? [])
    console.log(`${labels[level] ?? level}: ${message}${file ? ` (${file})` : ""}`);
  if (result.status === "failed") throw new Error(`Build ${result.number} didn't pass.`);
  // Not the preview link: it opens the build for anyone who has it, and a public repo's build logs are public.
  const page = new URL(`/dev/games/${game}`, site);
  if (!options.live) console.log(`Build ${result.number} passed.\nPlay it and make it live: ${page}`);
  else {
    const { status } = await call(`/${game}/releases`, "POST", { buildId: build.id }).catch((error) => {
      throw new Error(`Build ${result.number} passed but isn't live. ${error.message}\n${page}`);
    });
    console.log(`Build ${result.number} passed and ${status === "approved" ? "is live" : "is waiting for approval"}.`);
  }
  if (options.public) await call(`/${game}/visibility`, "POST", { public: true });
  if (options.live || options.public) {
    const about = (await call(`/${game}`)).game;
    console.log(`${about.public ? "Everyone can play it" : "It's private"}: ${new URL(about.path, site)}`);
  }
}

if (import.meta.main ?? process.argv[1]?.endsWith("publish.mjs"))
  main().catch((error) => {
    console.error(error.cause ? `${error.message}: ${error.cause.message ?? error.cause}` : error.message);
    process.exitCode = 1;
  });
