import test from "node:test";
import assert from "node:assert/strict";
import { CHARACTER_LEVELS, characterGameUrl, selectedCharacter } from "../src/character-levels";

test("a requested level never grants a character access to another character's course", () => {
  for (const [character, forbidden] of [["graviton", "ruins"], ["solargon", "graviton"]] as const) {
    const params = new URLSearchParams({ character, level: forbidden });
    const selected = selectedCharacter(params);
    assert.equal(selected, character);
    assert.notEqual(CHARACTER_LEVELS[selected].id, forbidden);
    const url = characterGameUrl(`https://example.com/game/?${params}`, selected, true);
    assert.equal(url.searchParams.get("level"), CHARACTER_LEVELS[selected].id);
  }
});

test("character switching preserves the hosted subpath and settings while replacing level and play state", () => {
  const original = "https://example.com/game/?character=solargon&level=ruins&play=1&v=release&test";
  const select = characterGameUrl(original, "graviton", false);
  assert.equal(select.pathname, "/game/");
  assert.equal(select.searchParams.get("character"), "graviton");
  assert.equal(select.searchParams.get("level"), "graviton");
  assert.equal(select.searchParams.has("play"), false);
  assert.equal(select.searchParams.get("v"), "release");
  assert.equal(select.searchParams.has("test"), true);
  assert.equal(selectedCharacter(new URLSearchParams("character=unknown&level=graviton")), "solargon");
});
