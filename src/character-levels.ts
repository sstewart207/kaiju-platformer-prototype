import type { CharacterId } from "./graviton";

/** Levels belong to characters; there is no independent level selection. */
export const CHARACTER_LEVELS = {
  solargon: { id: "ruins", label: "RUINS" },
  graviton: { id: "graviton", label: "GRAVITON'S LEVEL" },
} as const;

export function selectedCharacter(params: URLSearchParams): CharacterId {
  return params.get("character") === "graviton" ? "graviton" : "solargon";
}

export function characterGameUrl(current: string, character: CharacterId, play: boolean) {
  const url = new URL(current);
  url.searchParams.set("character", character);
  url.searchParams.set("level", CHARACTER_LEVELS[character].id);
  if (play) url.searchParams.set("play", "1");
  else url.searchParams.delete("play");
  return url;
}
