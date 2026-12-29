/** Lets Godot's JavaScriptBridge use the SDK: every call takes a callback that is given one JSON string. */
(() => {
  "use strict";
  const answer = (promise, callback) =>
    promise.then(
      (result) => callback(JSON.stringify({ ok: true, result })),
      (error) => callback(JSON.stringify({ ok: false, code: error.code ?? "failed", message: error.message })),
    );
  window.UglyGamesGodot = {
    init: (callback) => void answer(UglyGames.init(), callback),
    submitScore: (board, score, callback) => void answer(UglyGames.submitScore(board, score), callback),
    reportScore: (board, score) => UglyGames.reportScore(board, score),
    flag: (reason) => UglyGames.flag(reason),
    topScores: (board, callback) => void answer(UglyGames.topScores(board), callback),
    saveGet: (callback) =>
      void answer(
        UglyGames.save.get().then((value) => ({ value })),
        callback,
      ),
    saveSet: (json, callback) => void answer(UglyGames.save.set(JSON.parse(json)), callback),
    on: (event, callback) => void UglyGames.on(event, () => callback(event)),
  };
})();
