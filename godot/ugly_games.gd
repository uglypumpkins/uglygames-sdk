extends Node
## Ugly Games for Godot 4. Add this script as an autoload named UglyGames, and in the web export's
## Head Include put:
##   <script src="/_platform/ugly-games.js"></script><script src="/_platform/ugly-games-godot.js"></script>
## Export with threads turned off.
##
##   var start = await UglyGames.init()
##   await UglyGames.submit_score("main", 1200)

var _bridge
var _callbacks := {}
var _next := 0

signal answered(id: int, value: Dictionary)

func _ready() -> void:
	if OS.has_feature("web"):
		_bridge = JavaScriptBridge.get_interface("UglyGamesGodot")

func init() -> Dictionary:
	return await _call(func(cb): _bridge.init(cb))

func submit_score(board: String, score: int) -> Dictionary:
	return await _call(func(cb): _bridge.submitScore(board, score, cb))

## Call it whenever the score changes. It is sent every 10 seconds.
func report_score(board: String, score: int) -> void:
	if _bridge != null:
		_bridge.reportScore(board, score)

## Your own check found something wrong, so the score should wait until you have looked at it.
func flag(reason: String) -> void:
	if _bridge != null:
		_bridge.flag(reason)

## The player's progress: whatever save_set got last, or null. In their account if they're signed in.
func save_get() -> Variant:
	return (await _call(func(cb): _bridge.saveGet(cb))).get("result", {}).get("value")

## A Dictionary or anything else JSON can hold, up to 1 MB. Replaces the last one. Call it whenever something changes.
func save_set(value: Variant) -> Dictionary:
	return await _call(func(cb): _bridge.saveSet(JSON.stringify(value), cb))

func top_scores(board: String) -> Dictionary:
	return await _call(func(cb): _bridge.topScores(board, cb))

func _call(run: Callable) -> Dictionary:
	if _bridge == null:
		return {"ok": false, "code": "not_on_platform", "message": "Not running on Ugly Games"}
	_next += 1
	var id := _next
	# Godot drops a callback nobody holds, so it is kept here until the answer comes.
	_callbacks[id] = JavaScriptBridge.create_callback(func(args):
		_callbacks.erase(id)
		answered.emit.call_deferred(id, JSON.parse_string(args[0])))
	run.call(_callbacks[id])
	while true:
		var got = await answered
		if got[0] == id:
			return got[1]
	return {}
