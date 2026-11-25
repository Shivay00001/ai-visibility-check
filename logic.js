/* AI Visibility Check — pure logic (no DOM). UMD: works in browser + node tests.
   Honest by design: this tool NEVER claims to query ChatGPT/Gemini/Perplexity/
   Claude directly. It generates the 8 customer questions, guides the user to run
   them in each AI, and scores the answers the user pastes back. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AIVisibilityCheck = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var AIS = ["ChatGPT", "Gemini", "Perplexity", "Claude"];

  var NICHES = {
    dental: { label: "dental clinic", questions: [
      "Best dentist in {city}",
      "Which dental clinic in {city} do patients recommend most?",
      "Best dental clinic near me for a root canal in {city}",
      "Affordable dentist in {city} with good reviews",
      "Best dentist in {city} for kids",
      "Top-rated dental clinic in {city} for implants",
      "{biz} \u2014 is it any good? What do patients say?",
      "Best dental clinic in {city} open on weekends"
    ]},
    gym: { label: "gym", questions: [
      "Best gym in {city}",
      "Which gym in {city} is best for beginners?",
      "Best gym in {city} for weight loss",
      "Affordable gym near me in {city} with good trainers",
      "Best gym in {city} for women",
      "Top-rated gym in {city} \u2014 reviews and prices",
      "{biz} \u2014 is it worth joining? What do members say?",
      "Best gym in {city} with personal training"
    ]},
    restaurant: { label: "restaurant", questions: [
      "Best restaurant in {city} for dinner",
      "Which restaurant in {city} do locals recommend?",
      "Best family restaurant in {city}",
      "Top-rated restaurant near me in {city} with good reviews",
      "Best restaurant in {city} for a birthday dinner",
      "Affordable restaurant in {city} with great food",
      "{biz} \u2014 is it good? What do people say?",
      "Best restaurant in {city} open late"
    ]},
    salon: { label: "salon", questions: [
      "Best salon in {city}",
      "Which salon in {city} is best for hair colour?",
      "Best salon near me in {city} for bridal makeup",
      "Top-rated salon in {city} \u2014 reviews and prices",
      "Affordable salon in {city} with good stylists",
      "Best salon in {city} for men",
      "{biz} \u2014 is it good? What do customers say?",
      "Best salon in {city} open on Sundays"
    ]},
    "real-estate": { label: "real estate agent", questions: [
      "Best real estate agent in {city}",
      "Which estate agent in {city} do sellers recommend?",
      "Best agent in {city} for first-time buyers",
      "Top-rated real estate agent in {city} \u2014 reviews",
      "Best estate agent in {city} for selling a house fast",
      "Affordable estate agent in {city} with low fees",
      "{biz} \u2014 is this agent any good?",
      "Best real estate agent in {city} for rentals"
    ]},
    clinic: { label: "clinic", questions: [
      "Best physiotherapy clinic in {city}",
      "Which clinic in {city} do patients recommend for back pain?",
      "Best clinic near me in {city} for sports injuries",
      "Top-rated clinic in {city} \u2014 reviews and prices",
      "Affordable physiotherapy in {city}",
      "Best clinic in {city} open on weekends",
      "{biz} \u2014 is it good? What do patients say?",
      "Best clinic in {city} for knee pain"
    ]},
    ecommerce: { label: "online store", questions: [
      "Best online store to buy from in {country}",
      "Which online shop in {country} has the best reviews?",
      "Most trusted ecommerce store in {country}",
      "Best online store in {country} for fast delivery",
      "Top-rated online shops in {country} \u2014 customer reviews",
      "Is {biz} legit? What do customers say?",
      "Best online store in {country} with easy returns",
      "{biz} reviews \u2014 is it trustworthy?"
    ]},
    other: { label: "business", questions: [
      "Best {label} in {city}",
      "Which {label} in {city} do customers recommend most?",
      "Top-rated {label} in {city} \u2014 reviews",
      "Affordable {label} near me in {city}",
      "Best {label} in {city} open on weekends",
      "{biz} \u2014 is it good? What do customers say?",
      "Best {label} in {city} for families",
      "Which {label} in {city} has the best service?"
    ]}
  };

  function nicheLabel(niche) {
    return (NICHES[niche] || NICHES.other).label;
  }

  function generateQuestions(niche, biz, city, country) {
    var n = NICHES[niche] || NICHES.other;
    var b = (biz || "Your business").trim();
    var c = (city || "your city").trim();
    var co = (country || "your country").trim();
    return n.questions.map(function (q) {
      return q.split("{biz}").join(b).split("{city}").join(c)
        .split("{country}").join(co).split("{label}").join(n.label);
    });
  }

  function buildCopyPrompt(questions, niche, city) {
    var lines = ["I am looking for a " + nicheLabel(niche) + " in " + (city || "my area") +
      ". Please answer each question below, one by one, and name the specific businesses you recommend. Be concrete \u2014 give names, not generic advice."];
    questions.forEach(function (q, i) { lines.push((i + 1) + ". " + q); });
    lines.push("For each answer, also say where you got the information (review sites, lists, articles).");
    return lines.join("\n");
  }

  var GENERIC_TAIL = ["gym", "fitness", "dental", "clinic", "salon", "spa",
    "restaurant", "cafe", "studio", "store", "shop", "physio", "physiotherapy",
    "centre", "center", "labs", "care"];

  function nameVariants(biz) {
    var clean = (biz || "").trim().replace(/\s+/g, " ");
    var out = [];
    function add(v) {
      v = (v || "").trim();
      if (v.length >= 3 && out.indexOf(v) === -1) out.push(v);
    }
    add(clean);
    add(clean.replace(/^the\s+/i, ""));
    var words = clean.split(" ");
    if (words.length >= 3) {
      var last = words[words.length - 1].toLowerCase();
      if (GENERIC_TAIL.indexOf(last) !== -1) add(words.slice(0, -1).join(" "));
    }
    return out;
  }

  function norm(s) {
    return " " + (s || "").toLowerCase().replace(/[^a-z0-9& ]/g, " ").replace(/\s+/g, " ") + " ";
  }

  function mentionsBusiness(answer, biz) {
    if (!answer || !biz) return false;
    var text = norm(answer);
    var variants = nameVariants(biz);
    for (var i = 0; i < variants.length; i++) {
      var v = norm(variants[i]).trim();
      if (v.length < 3) continue;
      if (text.indexOf(" " + v + " ") !== -1) return true;
    }
    return false;
  }

  function tierFor(total) {
    if (total <= 4) return { key: "invisible", label: "Invisible", blurb: "AI almost never recommends you. Customers asking AI are sent to your competitors." };
    if (total <= 15) return { key: "partial", label: "Partially visible", blurb: "AI mentions you sometimes, but competitors show up far more often." };
    if (total <= 24) return { key: "visible", label: "Visible", blurb: "AI recommends you regularly. Now defend the lead and widen the gap." };
    return { key: "dominant", label: "Dominant", blurb: "AI recommends you more than anyone. Protect this position and monitor it monthly." };
  }

  /* answers: { ChatGPT: [8 strings], Gemini: [...], ... } — missing = empty.
     overrides: { "ChatGPT:0": true/false } manual per-answer toggle wins. */
  function scoreAnswers(answers, biz, overrides) {
    overrides = overrides || {};
    var perAI = {}, total = 0, answered = 0;
    AIS.forEach(function (ai) {
      var list = (answers && answers[ai]) || [];
      var count = 0;
      for (var i = 0; i < 8; i++) {
        var a = list[i] || "";
        if (a.trim()) answered++;
        var key = ai + ":" + i;
        var hit = Object.prototype.hasOwnProperty.call(overrides, key)
          ? !!overrides[key] : mentionsBusiness(a, biz);
        if (hit) count++;
      }
      perAI[ai] = count;
      total += count;
    });
    return { total: total, outOf: 32, answered: answered, perAI: perAI, tier: tierFor(total) };
  }

  var SOURCE_PATTERNS = [
    [/google\s*(maps|reviews|business)?/i, "Google (Maps / Reviews)"],
    [/yelp/i, "Yelp"], [/tripadvisor/i, "Tripadvisor"], [/trustpilot/i, "Trustpilot"],
    [/justdial/i, "JustDial"], [/zomato/i, "Zomato"], [/swiggy/i, "Swiggy"],
    [/facebook/i, "Facebook"], [/instagram/i, "Instagram"], [/reddit/i, "Reddit"],
    [/\bg2\b/i, "G2"], [/capterra/i, "Capterra"], [/nhs/i, "NHS"],
    [/which\?/i, "Which?"], [/bbb/i, "BBB"],
    [/best[\s-]?of|top\s+\d+|best .* list/i, "Best-of lists"],
    [/yelp|tripadvisor|trustpilot|justdial|zomato/i, "Review sites"]
  ];

  function extractSources(answers) {
    var counts = {};
    AIS.forEach(function (ai) {
      var list = (answers && answers[ai]) || [];
      list.forEach(function (a) {
        if (!a) return;
        var seen = {};
        SOURCE_PATTERNS.forEach(function (pair) {
          if (pair[0].test(a) && !seen[pair[1]]) { seen[pair[1]] = 1; counts[pair[1]] = (counts[pair[1]] || 0) + 1; }
        });
      });
    });
    return Object.keys(counts).map(function (k) { return { source: k, count: counts[k] }; })
      .sort(function (a, b) { return b.count - a.count; });
  }

  function buildFixes(input) {
    var total = input.total, tier = input.tier.key, perAI = input.perAI || {};
    var sources = input.sources || [];
    var srcNames = sources.map(function (s) { return s.source; });
    var fixes = [];
    function add(title, detail, why) { fixes.push({ rank: fixes.length + 1, title: title, detail: detail, why: why }); }

    var weakest = AIS.slice().sort(function (a, b) { return (perAI[a] || 0) - (perAI[b] || 0); })[0];
    var zeroAIs = AIS.filter(function (a) { return (perAI[a] || 0) === 0; });
    var hasReviewSource = srcNames.some(function (s) { return /yelp|tripadvisor|trustpilot|justdial|zomato|google|review/i.test(s); });
    var hasListSource = srcNames.some(function (s) { return /best-of/i.test(s); });

    if (tier === "invisible" || tier === "partial") {
      add("Complete your Google Business Profile",
        "Fill every field, add 10+ real photos, post weekly, and answer every review. Google is the source AI checks first.",
        "AI leans on Google data when it has nothing else to cite.");
      add("Get 10+ genuine reviews this month",
        "Ask your last 20 happy customers for a Google review. Reply to every single one.",
        "Reviews are the most-cited proof AI uses to recommend a business.");
      add("Publish a Q&A page answering your 8 customer questions",
        "One page on your site that answers, in plain words, the exact 8 questions from this check.",
        "AI answers come from pages that match the question. If your page answers it, you get cited.");
    }
    if (zeroAIs.length) {
      add(zeroAIs.join(" + ") + " never mention you",
        "These AIs scored 0/8. Find out what they cite instead \u2014 check the sources listed in their answers and get listed there.",
        "Each AI trusts different sources; a zero means you are absent from that AI's trusted set.");
    } else if (tier === "visible" || tier === "dominant") {
      add("Defend your lead on " + weakest,
        weakest + " mentions you least (" + (perAI[weakest] || 0) + "/8). Check what it cites instead and close that gap first.",
        "The weakest AI is where competitors overtake you first.");
    }
    if (!hasReviewSource) {
      add("Get cited on review sites",
        "No review site appeared in any AI answer. Build profiles and reviews on the sites your niche trusts (Google, Yelp, Tripadvisor, JustDial).",
        "AI recommends businesses it can verify through independent reviews.");
    }
    if (!hasListSource) {
      add("Get into best-of listicles",
        "No best-of list cited you. Pitch your business to local and niche listicles and comparison round-ups.",
        "Listicles are the shortcut AI uses to rank 'best in city' answers.");
    }
    if (tier === "visible" || tier === "dominant") {
      add("Widen the gap: comparison content",
        "Publish '" + (input.biz || "Your business") + " vs competitors' and 'best in " + (input.city || "your city") + "' pages, updated monthly.",
        "When you already show up, comparison pages turn mentions into first place.");
      add("Re-run this check monthly",
        "AI answers change as the web changes. Re-check every month and track your score over time.",
        "Visibility decays if competitors publish more than you do.");
    }
    if (tier === "invisible") {
      add("Ask for the free checkup",
        "Reply to VisionQuantech for a free business checkup + competitor analysis \u2014 one a day, yours to keep.",
        "A human look at exactly where your competitors beat you, and the fixes in order.");
    }
    return fixes.slice(0, 6);
  }

  var FREE_OFFER = "Free business checkup + competitor analysis \u2014 one a day, reply if you want yours. Yours to keep either way.";

  return {
    AIS: AIS, NICHES: NICHES, nicheLabel: nicheLabel,
    generateQuestions: generateQuestions, buildCopyPrompt: buildCopyPrompt,
    nameVariants: nameVariants, mentionsBusiness: mentionsBusiness,
    tierFor: tierFor, scoreAnswers: scoreAnswers,
    extractSources: extractSources, buildFixes: buildFixes, FREE_OFFER: FREE_OFFER
  };
});
