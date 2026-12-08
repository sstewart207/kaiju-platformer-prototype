import type { CharacterId } from "./graviton";

export type Screen = "title" | "playing" | "paused" | "finished";
function element<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id) as T;
}
export class UI {
  screen: Screen = "title";
  onStart = () => {};
  onResume = () => {};
  onRestart = () => {};
  onPause = () => {};
  onCharacterChange = (_id: CharacterId) => {};
  character: CharacterId = "solargon";
  private source: "keyboard" | "gamepad" = "keyboard";
  private connected = false;
  private unsupported = false;
  private selection = 0;
  private readyToStart = false;
  private health = -1;
  constructor() {
    element("primary-button").onclick = () =>
      this.screen === "paused"
        ? this.onResume()
        : this.screen === "finished"
          ? this.onRestart()
          : this.onStart();
    element("secondary-button").onclick = () => this.onRestart();
    element("pause-button").onclick = () => this.onPause();
    element("primary-button").onfocus = () => {
      this.selection = 0;
    };
    element("secondary-button").onfocus = () => {
      this.selection = 1;
    };
    for (const id of ["solargon", "graviton"] as const) {
      element(`choose-${id}`).onclick = () => {
        if (this.screen === "title" && this.readyToStart) this.setCharacter(id);
      };
    }
    this.setCharacter(new URLSearchParams(location.search).get("character") === "graviton" ? "graviton" : "solargon");
    this.setInput("keyboard", false, false);
  }
  private setCharacter(id: CharacterId) {
    this.character = id;
    for (const choice of ["solargon", "graviton"])
      element(`choose-${choice}`).setAttribute("aria-pressed", String(choice === id));
    element("player-name").textContent = id.toUpperCase();
    element("game").dataset.character = id;
    if (this.screen === "title") element("menu-subtitle").textContent = id === "graviton" ? "GRAVITON" : "RUINS";
    for (const key of ["solar-status", "solar-track"]) element(key).hidden = id !== "solargon";
    document.querySelector<HTMLElement>(".sun-mark")!.textContent = id === "solargon" ? "✦" : "◉";
    this.setInput(this.source, this.connected, this.unsupported);
    this.onCharacterChange(id);
  }
  ready() {
    this.readyToStart = true;
    const button = element<HTMLButtonElement>("primary-button");
    button.disabled = false;
    button.textContent = "START";
    for (const id of ["solargon", "graviton"]) element<HTMLButtonElement>(`choose-${id}`).disabled = false;
  }
  updateGuard(blocking: boolean, broken: boolean) {
    const status = element("guard-status");
    status.hidden = !blocking && !broken;
    status.textContent = broken ? "GUARD BROKEN" : "BLOCKING";
  }
  updateHealth(health: number) {
    if (health === this.health) return;
    this.health = health;
    const display = element("health");
    display.textContent = Array.from({ length: 3 }, (_, i) =>
      i < health ? "♥" : "♡",
    ).join(" ");
    display.setAttribute("aria-label", `Health ${health} of 3`);
  }
  confirm() {
    if (this.screen === "playing" || !this.readyToStart) return;
    element<HTMLButtonElement>(
      this.screen === "paused" && this.selection === 1
        ? "secondary-button"
        : "primary-button",
    ).click();
  }
  moveSelection(direction: number) {
    if (this.screen === "title" && this.readyToStart) {
      this.setCharacter(direction > 0 ? "graviton" : "solargon");
      return;
    }
    if (this.screen !== "paused" || !this.readyToStart) return;
    this.selection = direction > 0 ? 1 : 0;
    element(this.selection ? "secondary-button" : "primary-button").focus();
  }
  setInput(
    source: "keyboard" | "gamepad",
    connected: boolean,
    unsupported: boolean,
  ) {
    this.source = source;
    this.connected = connected;
    this.unsupported = unsupported;
    const controller = source === "gamepad" && connected;
    element("controls").innerHTML = controller
      ? "<span><kbd>LEFT STICK / D-PAD</kbd> MOVE</span><span><kbd>✕</kbd> JUMP</span><span><kbd>□ / R1</kbd> DASH</span><span><kbd>○</kbd> ATTACK</span><span><kbd>L1</kbd> FIREBALL</span><span><kbd>R2</kbd> SOLAR</span><span><kbd>L2</kbd> BLOCK</span>"
      : "<span><kbd>W A S D</kbd> / <kbd>↑ ← ↓ →</kbd> MOVE</span><span><kbd>SPACE</kbd> JUMP</span><span><kbd>SHIFT</kbd> DASH</span><span><kbd>J</kbd> ATTACK</span><span><kbd>L</kbd> FIREBALL</span><span><kbd>K</kbd> SOLAR</span><span><kbd>F</kbd> BLOCK</span>";
    if (this.character === "graviton") {
      for (const span of element("controls").querySelectorAll("span"))
        if (/FIREBALL|SOLAR/.test(span.textContent ?? "")) span.remove();
    }
    this.updateFooter();
  }
  private updateFooter() {
    const controller = this.source === "gamepad" && this.connected;
    element("menu-footer").textContent = this.unsupported
      ? "Controller mapping unavailable. Use the keyboard or try Chrome / Edge."
      : this.source === "gamepad" && !this.connected
        ? "Controller disconnected. Reconnect or use the keyboard."
        : controller
          ? "✕ Select · ○ Back · Options Pause · △ Restart"
          : `WASD / arrows Move · Space Jump · Shift Dash · J Attack${this.character === "solargon" ? " · L Fireball · K Solar" : ""} · Esc Pause`;
    if (this.screen === "title") element("menu-footer").textContent += " · ↑/↓ Character";
  }
  show(screen: Screen, falls = 0, kills = 0, target = 0) {
    this.screen = screen;
    const playing = screen === "playing";
    element("overlay").hidden = playing;
    for (const id of ["hud", "controls"]) element(id).hidden = !playing;
    if (playing) {
      element<HTMLButtonElement>("primary-button").blur();
      return;
    }
    element("secondary-button").hidden = screen !== "paused";
    element("character-select").hidden = screen !== "title";
    element("menu-eyebrow").textContent = "";
    if (screen === "paused") {
      element("menu-title").textContent = "PAUSED";
      element("menu-subtitle").textContent = this.character === "graviton" ? "GRAVITON" : "RUINS";
      element("menu-description").textContent = "";
      element("primary-button").textContent = "RESUME";
      element("secondary-button").textContent = "Restart course";
    } else if (screen === "finished") {
      element("menu-title").textContent = "COMPLETE";
      element("menu-subtitle").textContent = this.character === "graviton" ? "GRAVITON" : "RUINS";
      element("menu-description").textContent =
        `${target ? `${this.character === "graviton" ? "Relays" : "Kills"} ${Math.min(kills, target)}/${target} · ` : ""}Falls ${falls}`;
      element("primary-button").textContent = "PLAY AGAIN";
      element("announcer").textContent = "Course complete.";
    }
    this.selection = 0;
    this.updateFooter();
    element("primary-button").focus();
  }
  update(dashCooldown = 0, dashing = false, rechargeDuration = 0.23) {
    element("dash-status").textContent = dashing
      ? "DASH"
      : dashCooldown > 0.001
        ? "DASH …"
        : "DASH READY";
    element("dash-meter").style.width =
      `${(1 - Math.min(1, dashCooldown / rechargeDuration)) * 100}%`;
  }
  updateSolar(cooldown: number, duration = 1.25, affordable = true) {
    element("solar-status").textContent =
      cooldown > 0.001 || !affordable ? "SOLAR …" : "SOLAR READY";
    element("solar-meter").style.width =
      `${(1 - Math.min(1, cooldown / duration)) * 100}%`;
  }
  updateObjective(kills: number, target: number, label = "KILLS") {
    element("kill-status").textContent =
      `${label} ${Math.min(kills, target)}/${target}`;
  }
  updateStamina(value: number) {
    element("stamina-meter").style.width = `${value}%`;
    element("stamina").setAttribute("aria-valuenow", String(Math.round(value)));
    element("stamina-status").textContent =
      value < 0.01 ? "STAMINA EMPTY" : "STAMINA";
  }
  async respawnFlash() {
    element("fade").style.opacity = ".85";
    setTimeout(() => {
      element("fade").style.opacity = "0";
    }, 180);
    element("announcer").textContent = "Respawned.";
  }
  error(message: string) {
    element("menu-eyebrow").textContent = "";
    element("menu-title").textContent = "LOAD ERROR";
    element("menu-subtitle").textContent = "RELOAD TO TRY AGAIN";
    element("menu-description").textContent = message;
    element("primary-button").hidden = true;
  }
}
