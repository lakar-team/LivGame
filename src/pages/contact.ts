// /contact/: a message to the owner. It lands on /stats/.
const f = document.getElementById("f") as HTMLFormElement, say = document.getElementById("say")!, send = f.querySelector<HTMLButtonElement>(".go")!;
const about = new URLSearchParams(location.search).get("game");      // from "Is this your game?" on a game's page
if (about) { f.querySelector<HTMLInputElement>("[value=remove]")!.checked = true; f.querySelector("textarea")!.value = `About the game: ${about.slice(0, 80)}\n\n`; }
f.addEventListener("submit", async e => {
  e.preventDefault(); const d = new FormData(f), text = String(d.get("text")).trim(); if (text.length < 5) { say.textContent = "Write a few words first."; return; } send.disabled = true;
  const r: { ok?: boolean; error?: string } = await window.LG!.post("/api/contact", { vid: window.LG!.vid, kind: d.get("kind"), text, contact: d.get("contact") }).then(r => r.json()).catch(() => ({ error: "offline" })); send.disabled = false;
  if (r.ok) { const p = document.createElement("p"); p.className = "lead2"; p.tabIndex = -1; p.textContent = d.get("contact") ? "Thanks, we got your message." : "Thanks, we got your message. You didn't leave a way to reach you, so we can't write back."; f.replaceWith(p); p.focus(); }
  else say.textContent = r.error === "off" ? "Messages only work on the live site, not on this preview." : r.error === "enough" ? "That's all for today. Please try again tomorrow." : "That didn't send. Check your connection and try again.";
});
export {};
