#!/usr/bin/env node
/* Sim tests for AI Visibility Check — pure logic suite (no DOM). */
"use strict";
const L = require("./logic.js");
let pass = 0, fail = 0;
function t(name, cond) {
  if (cond) { pass++; }
  else { fail++; console.log("FAIL " + name); }
}
function eq(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

// --- 1. Question generation: every niche -> 8, no placeholders left ---
const NICHES = ["dental", "gym", "restaurant", "salon", "real-estate", "clinic", "ecommerce", "other"];
NICHES.forEach((n) => {
  const qs = L.generateQuestions(n, "Sweet Smile Dental", "Coventry", "UK");
  t("gen:" + n + " has 8", qs.length === 8);
  t("gen:" + n + " no placeholders", qs.every((q) => !q.includes("{") && !q.includes("}")));
  t("gen:" + n + " non-empty", qs.every((q) => q.trim().length > 10));
});
t("gen: unknown niche falls back to other", L.generateQuestions("nope", "Acme", "Leeds", "UK").length === 8);
t("gen: biz appears in a direct question", L.generateQuestions("gym", "Iron Works", "Coventry", "UK").some((q) => q.includes("Iron Works")));
t("gen: city appears in discovery questions", L.generateQuestions("dental", "Acme", "Coventry", "UK").filter((q) => q.includes("Coventry")).length >= 5);
t("gen: ecommerce uses country", L.generateQuestions("ecommerce", "ShopX", "", "India").filter((q) => q.includes("India")).length >= 5);
t("gen: other uses label", L.generateQuestions("other", "Acme", "Coventry", "UK")[0].includes("business"));

// --- 2. Copy prompt ---
const cp = L.buildCopyPrompt(L.generateQuestions("gym", "Iron Works", "Coventry", "UK"), "gym", "Coventry");
t("prompt: contains all 8 questions", [1,2,3,4,5,6,7,8].every((i) => cp.includes(i + ". ")));
t("prompt: asks for sources", /where you got the information/i.test(cp));

// --- 3. Mention detection ---
t("mention: exact", L.mentionsBusiness("I recommend Sweet Smile Dental Clinic, it is great.", "Sweet Smile Dental Clinic"));
t("mention: case-insensitive", L.mentionsBusiness("sweet smile dental is the best.", "Sweet Smile Dental Clinic"));
t("mention: short name variant", L.mentionsBusiness("Try Sweet Smile Dental for implants.", "Sweet Smile Dental Clinic"));
t("mention: The-prefix", L.mentionsBusiness("The Boxing Lab Coventry is top rated.", "The Boxing Lab Coventry"));
t("mention: generic tail dropped", L.mentionsBusiness("Iron Works is the best gym here.", "Iron Works Gym"));
t("mention: possessive", L.mentionsBusiness("Sweet Smile's reviews are excellent.", "Sweet Smile"));
t("mention: no substring false positive", !L.mentionsBusiness("Smiles Dental and Happy Smiles are good.", "Sweet Smile"));
t("mention: no match on different business", !L.mentionsBusiness("Try Apollo Gym and Capitol Gym instead.", "Iron Works Gym"));
t("mention: empty answer false", !L.mentionsBusiness("", "Iron Works"));
t("mention: empty biz false", !L.mentionsBusiness("Iron Works is great.", ""));
t("mention: ampersand name", L.mentionsBusiness("Pro Physio & Sport Medicine Centres are recommended.", "Pro Physio & Sport Medicine Centres"));

// --- 4. Scoring + tiers (boundary values) ---
function answersWith(k, biz) {
  const per = { ChatGPT: [], Gemini: [], Perplexity: [], Claude: [] };
  let left = k;
  for (const ai of L.AIS) {
    for (let i = 0; i < 8; i++) {
      per[ai].push(left > 0 ? "I recommend " + biz + " here." : "Try some other place.");
      if (left > 0) left--;
    }
  }
  return per;
}
[[0, "invisible"], [4, "invisible"], [5, "partial"], [15, "partial"], [16, "visible"], [24, "visible"], [25, "dominant"], [32, "dominant"]].forEach(([k, key]) => {
  const r = L.scoreAnswers(answersWith(k, "Iron Works Gym"), "Iron Works Gym");
  t("tier: " + k + " -> " + key, r.total === k && r.tier.key === key);
});
const r0 = L.scoreAnswers(answersWith(0, "Iron Works Gym"), "Iron Works Gym");
t("score: 0/32 answered count", r0.answered === 32 && r0.outOf === 32);
const rPart = L.scoreAnswers({ ChatGPT: ["Iron Works Gym is great.", "", "", "", "", "", "", ""] }, "Iron Works Gym");
t("score: partial answers counted", rPart.total === 1 && rPart.answered === 1 && rPart.perAI.Gemini === 0);
// overrides win over auto-detect
const rOv = L.scoreAnswers({ ChatGPT: ["Iron Works Gym is great."].concat(["", "", "", "", "", "", ""]) }, "Iron Works Gym", { "ChatGPT:0": false });
t("override: manual false beats auto true", rOv.total === 0);
const rOv2 = L.scoreAnswers({ ChatGPT: ["Try somewhere else."].concat(["", "", "", "", "", "", ""]) }, "Iron Works Gym", { "ChatGPT:0": true });
t("override: manual true beats auto false", rOv2.total === 1);

// --- 5. Source extraction ---
const srcAns = {
  ChatGPT: ["Best is X per Google Maps reviews and Yelp.", "See Tripadvisor for ratings."],
  Gemini: ["According to a top 10 best gyms list, ..."],
  Perplexity: [""],
  Claude: ["Reddit users say ... and Google reviews agree."]
};
const srcs = L.extractSources(srcAns);
t("sources: google found", srcs.some((s) => s.source.includes("Google")));
t("sources: yelp found", srcs.some((s) => s.source === "Yelp"));
t("sources: best-of list found", srcs.some((s) => s.source === "Best-of lists"));
t("sources: sorted desc", srcs.every((s, i) => i === 0 || srcs[i - 1].count >= s.count));
t("sources: empty answers -> none", L.extractSources({}).length === 0);

// --- 6. Fixes ---
const fixInv = L.buildFixes({ total: 2, tier: L.tierFor(2), perAI: { ChatGPT: 0, Gemini: 1, Perplexity: 0, Claude: 1 }, sources: [], biz: "Iron Works", city: "Coventry" });
t("fixes: invisible has GBP fix", fixInv.some((f) => /Google Business Profile/i.test(f.title)));
t("fixes: invisible has reviews fix", fixInv.some((f) => /reviews/i.test(f.title)));
t("fixes: invisible has Q&A fix", fixInv.some((f) => /Q&A/i.test(f.title)));
t("fixes: zero-AI fix names the AI", fixInv.some((f) => /ChatGPT/.test(f.title) && /Perplexity/.test(f.title)));
t("fixes: max 6", fixInv.length <= 6 && fixInv.every((f, i) => f.rank === i + 1));
const fixDom = L.buildFixes({ total: 28, tier: L.tierFor(28), perAI: { ChatGPT: 7, Gemini: 7, Perplexity: 7, Claude: 7 }, sources: [{ source: "Google (Maps / Reviews)", count: 5 }, { source: "Best-of lists", count: 3 }], biz: "Iron Works", city: "Coventry" });
t("fixes: dominant has defend fix", fixDom.some((f) => /Defend|comparison/i.test(f.title)));
t("fixes: dominant has monthly re-run", fixDom.some((f) => /monthly/i.test(f.title)));
t("fixes: all have title+detail+why", fixDom.every((f) => f.title && f.detail && f.why));

console.log(`PURE: ${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
