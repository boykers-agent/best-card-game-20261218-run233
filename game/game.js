"use strict";
/* RAMEN RUMBLE — a 60-second card duel.
   Build a tastier bowl than Madame Miso across 3 rounds. Cards cost steam,
   flavour (★) wins rounds, family synergies and trick cards swing the pot. */

// ---------- tiny seeded RNG (deterministic for screenshots) ----------
let seed = 1;
function rng() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- card catalogue ----------
// fam: SPICY / FRESH / RICH / NOODLE / TRICK ; fx: special effect id
const CATALOG = [
  { id:"chili",    name:"Chili Kick",    emoji:"🌶️", fam:"SPICY",  cost:1, stars:3 },
  { id:"pepper",   name:"Pepper Storm",  emoji:"🫑", fam:"SPICY",  cost:2, stars:5 },
  { id:"wasabi",   name:"Wasabi Bomb",   emoji:"💚", fam:"SPICY",  cost:3, stars:8 },
  { id:"scallion", name:"Scallion Rain", emoji:"🌿", fam:"FRESH",  cost:1, stars:3 },
  { id:"lime",     name:"Lime Zest",     emoji:"🍋", fam:"FRESH",  cost:1, stars:2, fx:"draw1", fxText:"Draw a card" },
  { id:"basil",    name:"Basil Crown",   emoji:"👑", fam:"FRESH",  cost:2, stars:5 },
  { id:"egg",      name:"Jammy Egg",     emoji:"🥚", fam:"RICH",   cost:1, stars:3 },
  { id:"pork",     name:"Chashu Pork",   emoji:"🥓", fam:"RICH",   cost:2, stars:6 },
  { id:"butter",   name:"Butter Slab",   emoji:"🧈", fam:"RICH",   cost:2, stars:5 },
  { id:"noodles",  name:"Hand Noodles",  emoji:"🍝", fam:"NOODLE", cost:1, stars:3 },
  { id:"udon",     name:"Thicc Udon",    emoji:"🍥", fam:"NOODLE", cost:2, stars:6 },
  { id:"soba",     name:"Soba Twirl",    emoji:"🌀", fam:"NOODLE", cost:1, stars:2, fx:"steam1", fxText:"+1 steam now" },
  { id:"golden",   name:"Golden Egg",    emoji:"✨", fam:"RICH",   cost:3, stars:9 },
  { id:"bomb",     name:"Chili Bomb",    emoji:"💣", fam:"TRICK",  cost:2, stars:0, fx:"scorch", fxText:"Scorch rival's best card (−its ★)" },
  { id:"ice",      name:"Ice Cube",      emoji:"🧊", fam:"TRICK",  cost:1, stars:1, fx:"freeze", fxText:"Rival gets −1 steam next turn" },
  { id:"splash",   name:"Broth Splash",  emoji:"🍲", fam:"TRICK",  cost:0, stars:0, fx:"steam2", fxText:"+2 steam now" },
  { id:"slurp",    name:"Mega Slurp",    emoji:"😋", fam:"TRICK",  cost:2, stars:0, fx:"draw2", fxText:"Draw 2 cards" },
  { id:"cat",      name:"Lucky Cat",     emoji:"🐱", fam:"TRICK",  cost:2, stars:4, fx:"draw1", fxText:"Draw a card" },
];
const byId = Object.fromEntries(CATALOG.map((c) => [c.id, c]));
function buildDeck() {
  const counts = { chili:3, pepper:2, wasabi:1, scallion:3, lime:2, basil:2, egg:3, pork:2,
    butter:2, noodles:3, udon:2, soba:2, golden:1, bomb:2, ice:2, splash:2, slurp:1, cat:1 };
  const deck = [];
  for (const [id, n] of Object.entries(counts)) for (let i = 0; i < n; i++) deck.push({ ...byId[id], uid: id + "-" + i, scorched: false });
  return shuffle(deck);
}

// ---------- flavour + synergy scoring ----------
function scoreBowl(bowl) {
  let stars = 0; const fam = {};
  for (const c of bowl) { if (!c.scorched) stars += c.stars; if (c.fam !== "TRICK") fam[c.fam] = (fam[c.fam] || 0) + 1; }
  const notes = [];
  for (const [f, n] of Object.entries(fam)) if (n >= 3) { stars += 6; notes.push(f + " TRIO +6★"); }
  if (fam.SPICY && fam.FRESH) { stars += 4; notes.push("SPICE×FRESH BALANCE +4★"); }
  if (fam.NOODLE && fam.RICH) { stars += 3; notes.push("NOODLE×RICH COMFORT +3★"); }
  if (bowl.length >= 5) { stars += 5; notes.push("FULL BOWL +5★"); }
  return { stars, notes };
}

// ---------- audio: tiny WebAudio synth, silent until first interaction ----------
const AudioBox = {
  ctx: null, muted: true,
  ensure() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no audio */ } }
             if (this.ctx && this.ctx.state === "suspended") this.ctx.resume(); },
  tone(freq, t0, dur, type = "triangle", vol = 0.16) {
    if (!this.ctx || this.muted) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, this.ctx.currentTime + t0);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + t0 + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(this.ctx.currentTime + t0); o.stop(this.ctx.currentTime + t0 + dur + 0.02);
  },
  play(name) {
    if (this.muted) return; this.ensure(); if (!this.ctx) return;
    const seq = {
      cook:  [[523,0],[659,.07],[784,.14]],
      draw:  [[392,0],[523,.06]],
      trick: [[880,0],[660,.08],[990,.16]],
      hurt:  [[220,0,.25,"sawtooth",.12],[165,.12,.3,"sawtooth",.12]],
      win:   [[523,0],[659,.12],[784,.24],[1047,.36,.5]],
      lose:  [[392,0],[330,.16],[262,.32,.55]],
      click: [[700,0,.06,"square",.05]],
    }[name] || [];
    for (const [f, t, d, ty, v] of seq) this.tone(f, t, d || 0.18, ty, v);
  },
};

// ---------- game state ----------
const S = {};
function newMatch() {
  S.round = 1; S.myHearts = 12; S.foeHearts = 12; S.bowlsWon = 0; S.bowlsLost = 0;
  S.over = false; S.busy = false; S.cardsPlayed = 0; S.bestBowl = 0;
  newRound();
}
function newRound() {
  S.myDeck = buildDeck(); S.foeDeck = buildDeck();
  S.myHand = S.myDeck.splice(0, 5); S.foeHand = S.foeDeck.splice(0, 5);
  S.myBowl = []; S.foeBowl = [];
  S.turn = 1; S.myFreeze = 0; S.foeFreeze = 0;
  S.mySteam = 3 + S.round - 1; S.foeSteam = 3 + S.round - 1;
  S.phase = "mine";
}

// ---------- rendering ----------
function heartsHTML(n) {
  let h = "";
  for (let i = 0; i < 12; i++) h += `<span class="${i < n ? "" : "lost"}">❤️</span>`;
  return h;
}
function miniHTML(c) {
  return `<div class="mini ${c.scorched ? "scorched" : ""}" title="${c.name}">
    <div class="e">${c.scorched ? "💨" : c.emoji}</div><div class="v">${c.scorched ? "0★" : c.stars + "★"}</div></div>`;
}
function render() {
  $("my-hearts").innerHTML = heartsHTML(S.myHearts);
  $("foe-hearts").innerHTML = heartsHTML(S.foeHearts);
  $("round-pill").textContent = `ROUND ${S.round} / 3 · bowls ${S.bowlsWon}–${S.bowlsLost}`;
  $("turn-pill").textContent = `TURN ${Math.min(S.turn, 3)} / 3`;
  const mine = scoreBowl(S.myBowl), foe = scoreBowl(S.foeBowl);
  $("my-flavor").innerHTML = `${mine.stars}<small> ★</small>`;
  $("foe-flavor").innerHTML = `${foe.stars}<small> ★</small>`;
  $("my-bowl-cards").innerHTML = S.myBowl.length ? S.myBowl.map(miniHTML).join("") : `<div class="bowl-empty">Click a card below to start cooking!</div>`;
  $("foe-bowl-cards").innerHTML = S.foeBowl.length ? S.foeBowl.map(miniHTML).join("") : `<div class="bowl-empty">An empty bowl. Suspicious.</div>`;
  $("my-synergy").textContent = mine.notes.join(" · ");
  $("foe-synergy").textContent = foe.notes.join(" · ");
  const total = mine.stars + foe.stars;
  $("meter-fill").style.width = (total === 0 ? 50 : Math.round((mine.stars / total) * 100)) + "%";
  $("foe-hand").innerHTML = S.foeHand.map(() => `<div class="card-back">🍜</div>`).join("");
  let steam = "";
  for (let i = 0; i < Math.max(S.mySteam, 5); i++) steam += `<span class="${i < S.mySteam ? "" : "off"}">💨</span>`;
  $("steam").innerHTML = steam;
  $("end-turn").disabled = S.phase !== "mine" || S.busy || S.over;
  $("end-turn").textContent = S.phase === "mine" ? "SERVE ➜ END TURN" : "🦊 MISO IS COOKING…";
  const hand = $("hand"); hand.innerHTML = "";
  S.myHand.forEach((c, i) => {
    const el = document.createElement("div");
    el.className = "card" + (c.cost > S.mySteam || S.phase !== "mine" ? " unaffordable" : "");
    el.style.animationDelay = (i * 60) + "ms";
    el.innerHTML = `<div class="top"><div class="cost">${c.cost}</div><div class="stars">${c.stars}★</div></div>
      <div class="art">${c.emoji}</div><div class="name">${c.name}</div>
      <div class="fam fam-${c.fam}">${c.fam}</div>
      <div class="fx">${c.fxText || (c.stars + " flavour, straight in the bowl")}</div>
      <div class="key">${i + 1}</div>`;
    el.title = `${c.name} — cost ${c.cost} steam, ${c.stars}★`;
    el.addEventListener("click", () => playMyCard(i, el));
    hand.appendChild(el);
  });
}
function banner(text) { $("banner").innerHTML = `<span class="pop-in">${text}</span>`; }
function hint(text) { $("hint").textContent = text; }
function floaty(anchorEl, text, color) {
  const app = $("app").getBoundingClientRect(), r = anchorEl.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "floaty"; el.textContent = text; el.style.color = color;
  el.style.left = (r.left - app.left + r.width / 2 - 30) + "px";
  el.style.top = (r.top - app.top - 6) + "px";
  $("app").appendChild(el); setTimeout(() => el.remove(), 1200);
}
function burst(anchorEl, glyphs) {
  const app = $("app").getBoundingClientRect(), r = anchorEl.getBoundingClientRect();
  for (let i = 0; i < 12; i++) {
    const el = document.createElement("div");
    el.className = "particle"; el.textContent = glyphs[i % glyphs.length];
    el.style.left = (r.left - app.left + r.width / 2) + "px";
    el.style.top = (r.top - app.top + r.height / 2) + "px";
    el.style.fontSize = (15 + rng() * 16) + "px";
    el.style.setProperty("--dx", (rng() * 220 - 110) + "px");
    el.style.setProperty("--dy", (rng() * -170 - 20) + "px");
    $("app").appendChild(el); setTimeout(() => el.remove(), 850);
  }
}

// ---------- effects ----------
function drawCards(who, n) {
  const deck = who === "me" ? S.myDeck : S.foeDeck, hand = who === "me" ? S.myHand : S.foeHand;
  for (let i = 0; i < n && deck.length && hand.length < 7; i++) hand.push(deck.pop());
}
function applyFx(who, card) {
  const foeBowl = who === "me" ? S.foeBowl : S.myBowl;
  switch (card.fx) {
    case "draw1": drawCards(who, 1); break;
    case "draw2": drawCards(who, 2); break;
    case "steam1": if (who === "me") S.mySteam += 1; else S.foeSteam += 1; break;
    case "steam2": if (who === "me") S.mySteam += 2; else S.foeSteam += 2; break;
    case "freeze": if (who === "me") S.foeFreeze += 1; else S.myFreeze += 1; break;
    case "scorch": {
      const target = foeBowl.filter((c) => !c.scorched && c.stars > 0).sort((a, b) => b.stars - a.stars)[0];
      if (target) { target.scorched = true; return `💣 ${target.name} got scorched!`; }
      return "💣 The bomb fizzles — nothing to scorch!";
    }
  }
  return null;
}

// ---------- player turn ----------
async function playMyCard(i, el) {
  if (S.phase !== "mine" || S.busy || S.over) return;
  const card = S.myHand[i];
  if (!card || card.cost > S.mySteam) { hint("💨 Not enough steam for that card!"); return; }
  AudioBox.ensure(); S.busy = true;
  const before = scoreBowl(S.myBowl).stars;
  S.mySteam -= card.cost; S.myHand.splice(i, 1); S.myBowl.push(card); S.cardsPlayed++;
  const msg = applyFx("me", card);
  render();
  const gain = scoreBowl(S.myBowl).stars - before;
  floaty($("my-bowl"), (gain >= 0 ? "+" : "") + gain + "★", "#80ffdb");
  burst($("my-bowl"), ["✨", "🍜", "⭐", "💨"]);
  AudioBox.play(card.fam === "TRICK" ? "trick" : "cook");
  if (msg) banner(msg);
  else if (gain > card.stars) banner(`🔥 SYNERGY! ${card.name} lands for +${gain}★`);
  else banner(`${card.emoji} ${card.name} in the bowl! +${gain}★`);
  hint(S.myHand.some((c) => c.cost <= S.mySteam) ? "Keep cooking, or serve to end your turn." : "Out of steam — hit SERVE!");
  S.busy = false; render();
}

// ---------- AI: greedy on real score delta, with a little mischief ----------
function aiPick() {
  let best = null, bestValue = 0.55; // she holds back marginal cards — beatable, not dumb
  S.foeHand.forEach((c, i) => {
    if (c.cost > S.foeSteam) return;
    const before = scoreBowl(S.foeBowl).stars;
    let value;
    if (c.fx === "scorch") {
      const t = S.myBowl.filter((x) => !x.scorched && x.stars > 0).sort((a, b) => b.stars - a.stars)[0];
      value = t ? t.stars * 0.9 : 0;
    } else {
      S.foeBowl.push(c); value = scoreBowl(S.foeBowl).stars - before; S.foeBowl.pop();
      if (c.fx === "draw2" || c.fx === "draw1") value += 1.6;
      if (c.fx === "freeze") value += 1.2;
      if (c.fx === "steam2" || c.fx === "steam1") value += 1.4;
    }
    value = value / (c.cost + 0.6) + rng() * 0.8; // efficiency + a chef's whims
    if (value > bestValue) { bestValue = value; best = i; }
  });
  return best;
}
async function foeTurn() {
  S.phase = "foe"; render();
  banner("🦊 Madame Miso is cooking…");
  await wait(650);
  let guard = 0;
  while (guard++ < 8) {
    const i = aiPick();
    if (i === null) break;
    const card = S.foeHand[i];
    const before = scoreBowl(S.foeBowl).stars;
    S.foeSteam -= card.cost; S.foeHand.splice(i, 1); S.foeBowl.push(card);
    const msg = applyFx("foe", card);
    render();
    const gain = scoreBowl(S.foeBowl).stars - before;
    floaty($("foe-bowl"), (gain >= 0 ? "+" : "") + gain + "★", "#ff8fab");
    burst($("foe-bowl"), ["🌶️", "✨", "🍥"]);
    AudioBox.play(card.fam === "TRICK" ? "trick" : "cook");
    banner(msg || `🦊 Miso plays ${card.emoji} ${card.name} (+${gain}★)`);
    await wait(720);
  }
  banner("🦊 Miso serves with a smirk.");
  await wait(550);
}

// ---------- turn / round flow ----------
async function endMyTurn() {
  if (S.phase !== "mine" || S.busy || S.over) return;
  AudioBox.ensure(); AudioBox.play("click"); S.busy = true; render();
  await foeTurn();
  S.busy = false;
  if (S.turn >= 3) return tasteOff();
  S.turn++;
  // new turn: steam refresh grows each turn, draw a card
  S.mySteam = 3 + S.round - 1 + (S.turn - 1) - S.myFreeze; S.myFreeze = 0;
  S.foeSteam = 3 + S.round - 1 + (S.turn - 1) - S.foeFreeze; S.foeFreeze = 0;
  drawCards("me", 1); drawCards("foe", 1);
  S.phase = "mine"; render();
  banner(`🔔 Turn ${S.turn} — fresh steam, fresh card!`);
  hint("Click cards to cook them into your bowl — match families for synergy bonuses!");
  AudioBox.play("draw");
}
async function tasteOff() {
  S.phase = "taste"; render();
  const mine = scoreBowl(S.myBowl).stars, foe = scoreBowl(S.foeBowl).stars;
  S.bestBowl = Math.max(S.bestBowl, mine);
  banner(`👅 TASTE-OFF! Your ${mine}★ vs Miso's ${foe}★…`);
  await wait(1100);
  const diff = mine - foe;
  const dmg = Math.min(5, Math.max(1, Math.ceil(Math.abs(diff) / 2)));
  if (diff > 0) {
    S.foeHearts -= dmg; S.bowlsWon++;
    banner(`🏆 YOU WIN THE BOWL ${mine}★–${foe}★! Miso burns −${dmg}❤️`);
    $("foe-row").classList.add("shake"); burst($("foe-bowl"), ["🏆", "✨", "🔥", "⭐"]);
    AudioBox.play("win");
  } else if (diff < 0) {
    S.myHearts -= dmg; S.bowlsLost++;
    banner(`🦊 MISO WINS THE BOWL ${foe}★–${mine}★! You burn −${dmg}❤️`);
    $("hand-zone").classList.add("shake"); burst($("my-bowl"), ["💨", "🌶️", "💦"]);
    AudioBox.play("hurt");
  } else {
    banner(`🤝 DEAD HEAT ${mine}★–${foe}★! Both chefs bow.`);
    AudioBox.play("draw");
  }
  render();
  await wait(1700);
  document.querySelectorAll(".shake").forEach((e) => e.classList.remove("shake"));
  if (S.foeHearts <= 0 || S.myHearts <= 0 || S.round >= 3) return endMatch();
  S.round++; newRound(); render();
  banner(`🍜 ROUND ${S.round} — new bowls, hotter steam!`);
  hint("First to burn all 12 hearts, or lead after 3 bowls, takes the crown.");
}
function endMatch() {
  S.over = true; S.phase = "over"; render();
  let win;
  if (S.foeHearts <= 0) win = true;
  else if (S.myHearts <= 0) win = false;
  else if (S.bowlsWon !== S.bowlsLost) win = S.bowlsWon > S.bowlsLost;
  else win = S.myHearts >= S.foeHearts;
  $("end-emoji").textContent = win ? "🏆🍜" : "🦊🍜";
  $("end-title").textContent = win ? "YOU WIN THE RUMBLE!" : "MISO KEEPS THE CROWN";
  $("end-stats").innerHTML =
    (win ? "Madame Miso bows to the new noodle champion. 🎉" : "So close — her broth was just a splash better. Rematch?") +
    `<br>Bowls won ${S.bowlsWon}–${S.bowlsLost} · Hearts ❤️ ${Math.max(S.myHearts, 0)} vs ${Math.max(S.foeHearts, 0)}` +
    `<br>Best bowl ${S.bestBowl}★ · Cards cooked ${S.cardsPlayed}`;
  $("end-screen").classList.remove("hidden");
  AudioBox.play(win ? "win" : "lose");
  if (win) burst($("end-title"), ["🏆", "✨", "🍜", "⭐", "🎉"]);
}

// ---------- wiring ----------
function startMatch() {
  AudioBox.ensure();
  if (AudioBox.muted) { AudioBox.muted = false; $("mute-btn").textContent = "🔊"; }
  $("title-screen").classList.add("hidden");
  $("end-screen").classList.add("hidden");
  newMatch(); render();
  banner("🍜 ROUND 1 — build the tastiest bowl!");
  hint("Click cards to cook them into your bowl — match families for synergy bonuses!");
  AudioBox.play("cook");
}
$("play-btn").addEventListener("click", startMatch);
$("again-btn").addEventListener("click", startMatch);
$("end-turn").addEventListener("click", endMyTurn);
$("mute-btn").addEventListener("click", () => {
  AudioBox.ensure(); AudioBox.muted = !AudioBox.muted;
  $("mute-btn").textContent = AudioBox.muted ? "🔇" : "🔊";
  if (!AudioBox.muted) AudioBox.play("click");
});
document.addEventListener("keydown", (e) => {
  if (e.key === "m" || e.key === "M") { $("mute-btn").click(); return; }
  if (e.key === "Enter" && (!$("title-screen").classList.contains("hidden") || !$("end-screen").classList.contains("hidden"))) { startMatch(); return; }
  if (e.key === " ") { e.preventDefault(); endMyTurn(); return; }
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= 7) { const el = $("hand").children[n - 1]; if (el) playMyCard(n - 1, el); }
});

// ---------- boot / screenshot staging (?shot=title|play|end&seed=N) ----------
const params = new URLSearchParams(location.search);
seed = parseInt(params.get("seed") || "7", 10) || 7;
newMatch(); render();
const shot = params.get("shot");
if (shot === "play" || shot === "end") {
  $("title-screen").classList.add("hidden");
  // stage a lively mid-game table from the real decks
  S.round = 2; S.myHearts = 9; S.foeHearts = 7; S.bowlsWon = 1; S.bowlsLost = 0; S.turn = 2;
  S.myBowl = ["chili", "scallion", "noodles", "egg"].map((id) => ({ ...byId[id], scorched: false }));
  S.foeBowl = ["pork", "udon", "pepper"].map((id) => ({ ...byId[id], scorched: false }));
  S.myHand = ["wasabi", "basil", "bomb", "cat", "soba"].map((id) => ({ ...byId[id], scorched: false }));
  S.foeHand = S.foeDeck.splice(0, 4);
  S.mySteam = 4; S.phase = "mine";
  banner("🔥 SPICE×FRESH BALANCE! Your bowl is singing — one more card?");
  render();
  if (shot === "end") {
    S.myHearts = 8; S.foeHearts = 0; S.bowlsWon = 2; S.bowlsLost = 0; S.bestBowl = 31; S.cardsPlayed = 17;
    endMatch();
  }
}
