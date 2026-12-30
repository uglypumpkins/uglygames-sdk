/**
 * Ugly Games SDK. Add this before your own scripts:
 *   <script src="/_platform/ugly-games.js"></script>
 * Everything goes through the page around the game. The game itself never holds a login.
 */
(() => {
  "use strict";
  const SITE = "__SITE__";
  const REPORT_MS = 10_000;
  const SAVE_MS = 250;
  const waiting = new Map();
  const listeners = { pause: new Set(), resume: new Set() };
  let port = null;
  let next = 1;
  let connected;
  const ready = new Promise((resolve) => (connected = resolve));

  addEventListener("message", (event) => {
    if (port || event.source !== parent || event.origin !== SITE || event.data?.type !== "ug:connect") return;
    port = event.ports[0];
    port.onmessage = ({ data, ports }) => {
      if (data.event) {
        for (const listener of listeners[data.event] ?? []) listener();
        return;
      }
      const call = waiting.get(data.id);
      waiting.delete(data.id);
      if (!call) return;
      if (data.error) call.reject(Object.assign(new Error(data.error.message), { code: data.error.code }));
      else call.resolve(ports?.[0] ? { ...data.result, port: ports[0] } : data.result);
    };
    connected();
  });

  const call = async (method, args = {}) => {
    await ready;
    return new Promise((resolve, reject) => {
      const id = next++;
      waiting.set(id, { resolve, reject });
      port.postMessage({ id, method, args });
    });
  };

  // What breaks in the game, for its developer: each thing once, and only the first few.

  const broken = new Set();
  const tell = (message) => {
    if (broken.has(message) || broken.size >= 5) return;
    broken.add(message);
    call("error", { message }).catch(() => {});
  };
  addEventListener(
    "error",
    (event) => {
      const file = event.target?.src ?? event.target?.href;
      if (typeof file === "string" && event.target !== window) return tell(`Couldn't load ${file}`);
      // Browsers report this harmless one as an error.
      if (event.message && !event.message.startsWith("ResizeObserver"))
        tell(`${event.message}${event.filename ? ` (${event.filename}:${event.lineno})` : ""}`);
    },
    true, // files that don't load only tell on the way down
  );
  addEventListener("unhandledrejection", ({ reason }) => tell(`Not handled: ${reason}`));

  // HMAC-SHA256. The browser's own version isn't there on every test address, and answers too late to keep things in order.

  const K = [];
  const START = [];
  for (let n = 2; K.length < 64; n++) {
    let prime = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) prime = false;
    if (!prime) continue;
    if (START.length < 8) START.push((Math.sqrt(n) * 2 ** 32) | 0);
    K.push((Math.cbrt(n) * 2 ** 32) | 0);
  }
  function sha256(bytes) {
    const size = ((bytes.length + 72) >> 6) << 6;
    const data = new Uint8Array(size);
    data.set(bytes);
    data[bytes.length] = 128;
    const view = new DataView(data.buffer);
    view.setUint32(size - 4, bytes.length * 8);
    const h = Int32Array.from(START);
    const w = new Int32Array(64);
    const turn = (x, n) => (x >>> n) | (x << (32 - n));
    for (let at = 0; at < size; at += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getInt32(at + i * 4);
      for (let i = 16; i < 64; i++) {
        const a = w[i - 15];
        const b = w[i - 2];
        w[i] = w[i - 16] + w[i - 7] + (turn(a, 7) ^ turn(a, 18) ^ (a >>> 3)) + (turn(b, 17) ^ turn(b, 19) ^ (b >>> 10));
      }
      let [a, b, c, d, e, f, g, last] = h;
      for (let i = 0; i < 64; i++) {
        const one = (last + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        const two = ((turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        [last, g, f, e, d, c, b, a] = [g, f, e, (d + one) | 0, c, b, a, (one + two) | 0];
      }
      [a, b, c, d, e, f, g, last].forEach((value, i) => (h[i] += value));
    }
    const out = new Uint8Array(32);
    h.forEach((value, i) => new DataView(out.buffer).setInt32(i * 4, value));
    return out;
  }
  function hmac(key, text) {
    const pad = (fill, rest) => {
      const all = new Uint8Array(64 + rest.length).fill(fill, 0, 64);
      for (let i = 0; i < key.length; i++) all[i] ^= key.charCodeAt(i);
      all.set(rest, 64);
      return sha256(all);
    };
    return [...pad(0x5c, pad(0x36, new TextEncoder().encode(text)))]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  // Signs of cheating. They go along with the score, and can only get it held for the developer to check.

  const signals = new Set();
  const inputs = { real: 0, fake: 0 };
  for (const type of ["pointerdown", "mousedown", "touchstart", "keydown"])
    addEventListener(
      type,
      (event) => {
        inputs[event.isTrusted ? "real" : "fake"]++;
        // Some libraries send a few events of their own, so a few are fine.
        if (inputs.fake >= 20 && inputs.fake > inputs.real) signals.add("input");
      },
      { capture: true, passive: true },
    );

  /** A number that is stored scrambled, so tools that search memory for your score don't find it. */
  function protect(first = 0) {
    const number = new Float64Array(1);
    const words = new Uint32Array(number.buffer);
    const hidden = new Uint32Array(4);
    const salt = (Math.random() * 2 ** 32) >>> 0;
    let sum = 0;
    const check = () => (Math.imul(words[0] ^ salt, 0x9e3779b1) ^ Math.imul(words[1] + salt, 0x85ebca6b)) >>> 0;
    const set = (value) => {
      number[0] = value;
      sum = check();
      for (let i = 0; i < 2; i++) {
        hidden[i + 2] = Math.random() * 2 ** 32;
        hidden[i] = words[i] ^ hidden[i + 2];
      }
    };
    const get = () => {
      for (let i = 0; i < 2; i++) words[i] = hidden[i] ^ hidden[i + 2];
      if (check() !== sum) signals.add("memory");
      return number[0];
    };
    set(first);
    return Object.freeze({
      get value() {
        return get();
      },
      set value(value) {
        set(value);
      },
      add(amount) {
        set(get() + amount);
        return get();
      },
    });
  }

  // Playing and scoring

  let started;
  let play = null;
  const init = () =>
    (started ??= call("init").then(({ key, ...info }) => {
      play = { key: key ?? "", since: performance.now(), signedIn: info.player.signedIn };
      return info;
    }));

  let sent = 0;
  let line = Promise.resolve();
  /** One at a time, because the server refuses a score that arrives after a later one. */
  function send(kind, board, score) {
    const result = line.then(async () => {
      await init();
      const t = Math.round(performance.now() - play.since);
      const body = JSON.stringify({ n: ++sent, kind, board, score, t, signals: [...signals].slice(0, 8) });
      return call("score", { body, sig: hmac(play.key, body) });
    });
    line = result.catch(() => {});
    return result;
  }

  const latest = new Map();
  let reporting;
  const report = () => {
    if (play && !play.signedIn) return;
    for (const [board, state] of latest) {
      if (state.score === state.sent) continue;
      state.sent = state.score;
      send("progress", board, state.score).catch(() => {});
    }
  };

  // Saves

  /** The page around the game keeps them, and decides when to send one. Here, the first of a quick series goes over
   * at once, and after that only the newest. */
  let nextSave = null;
  let savedAt = -SAVE_MS;
  function saveSoon(value) {
    const data = JSON.stringify(value);
    if (data === undefined) return Promise.reject(new TypeError("A save has to be something JSON can hold."));
    if (!nextSave) {
      const mine = (nextSave = {});
      mine.sent = new Promise((resolve, reject) => {
        mine.send = () => {
          if (nextSave !== mine) return;
          nextSave = null;
          savedAt = performance.now();
          call("save", { data: mine.data }).then(() => resolve(), reject);
        };
      });
      setTimeout(mine.send, Math.max(0, savedAt + SAVE_MS - performance.now()));
    }
    nextSave.data = data;
    const { sent } = nextSave;
    sent.catch(() => {}); // a game that doesn't look at the answer shouldn't see an error for it
    return sent;
  }
  addEventListener("visibilitychange", () => nextSave?.send(), { capture: true });
  addEventListener("pagehide", () => nextSave?.send());

  // Rooms

  const MOST_BYTES = 16 * 1024;
  async function enter(args) {
    const { port: line, ...about } = await call("room", args);
    const heard = { message: new Set(), away: new Set(), back: new Set(), closed: new Set() };
    let ping = 0;
    let open = true;
    const tell = (event, value) => {
      for (const listener of heard[event]) listener(value);
    };
    const receive = ({ data }) => {
      if (typeof data === "string") tell("message", data[0] === "j" ? JSON.parse(data.slice(1)) : data.slice(1));
      else if (data instanceof ArrayBuffer) tell("message", new Uint8Array(data));
      else if (data.event === "ping") ping = data.ms;
      else {
        if (data.event === "closed") open = false;
        tell(data.event, data.why);
      }
    };
    return Object.freeze({
      /** { code, you: { id, name, watching }, maxPlayers, invite }. invite is a link to send to friends. */
      ...about,
      /** Milliseconds to the server and back. */
      get ping() {
        return ping;
      },
      /** Anything JSON can hold, a string, or bytes. Up to 16 KB. */
      send(data) {
        if (!open) return;
        const bytes = data instanceof ArrayBuffer || ArrayBuffer.isView(data);
        const out = bytes
          ? new Uint8Array(data.buffer ?? data, data.byteOffset ?? 0, data.byteLength).slice().buffer
          : typeof data === "string"
            ? `t${data}`
            : `j${JSON.stringify(data) ?? "null"}`;
        const size = bytes ? out.byteLength : out.length * 3 > MOST_BYTES ? new TextEncoder().encode(out).length : 0;
        if (size > MOST_BYTES) throw new Error("A message to a room can be 16 KB at most.");
        if (bytes) line.postMessage(out, [out]);
        else line.postMessage(out);
      },
      /** "message" (data), "away" (the line is lost), "back", or "closed" (why). Returns a function that stops listening. */
      on(event, listener) {
        if (!heard[event]) throw new Error(`There is no "${event}" event`);
        heard[event].add(listener);
        line.onmessage ??= receive; // what came before this was kept for us
        return () => heard[event].delete(listener);
      },
      leave() {
        open = false;
        line.postMessage({ leave: true });
      },
    });
  }

  window.UglyGames = Object.freeze({
    /**
     * { player: { alias, signedIn }, playId, seed, invite, watching }. Call it once, when the game loads. invite is the code of
     * the room the player was invited to, or null. watching is true when they only came to look on in it.
     */
    init,
    /** { status: "best" | "kept" | "held" | "not_signed_in" } */
    submitScore(board, score) {
      if (latest.has(board)) latest.set(board, { score, sent: score });
      return send("final", board, score);
    },
    /** Call it whenever the score changes, as often as you like. It is sent every 10 seconds. */
    reportScore(board, score) {
      const known = latest.get(board);
      latest.set(board, { score, sent: known?.sent });
      if (!known) report();
      reporting ??= setInterval(report, REPORT_MS);
    },
    /** The player's progress in this game: one value, in their account if they're signed in. */
    save: Object.freeze({
      /** What was saved last, or null. */
      get: async () => JSON.parse((await call("load")).data ?? "null"),
      /** Anything JSON can hold, up to 1 MB. Replaces the last one. Call it whenever something changes. */
      set: saveSoon,
    }),
    protect,
    /** Your own check found something wrong. Give a short reason in plain letters, such as "walked through a wall". */
    flag(reason) {
      const text = String(reason)
        .toLowerCase()
        .replace(/[^a-z0-9 _-]/g, "")
        .slice(0, 40);
      if (text && signals.size < 6) signals.add(`game: ${text}`);
    },
    /** Rooms to play in with others. The game needs a room-server.js; see the guide. */
    rooms: Object.freeze({
      /** Opens a new one. options go to your server code. */
      create: (options = null) => enter({ code: null, watching: false, options }),
      join: (code) => enter({ code, watching: false, options: null }),
      watch: (code) => enter({ code, watching: true, options: null }),
    }),
    /** { label, direction, format, unit, entries: [{ alias, score }], mine: { place, alias, score } | null } */
    topScores: (board) => call("topScores", { board }),
    /** "pause" or "resume", when the player leaves the page or comes back. Returns a function that stops listening. */
    on(event, listener) {
      if (!listeners[event]) throw new Error(`There is no "${event}" event`);
      listeners[event].add(listener);
      return () => listeners[event].delete(listener);
    },
  });

  if (parent !== window) parent.postMessage({ type: "ug:hello", v: 1 }, SITE);
})();
