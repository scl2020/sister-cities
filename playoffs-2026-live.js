/* 2026 SCL Chopped ladder — Sleeper weekly roster scores, NOT H2H results.
 * Advancing = a round win; eliminated = a round loss, after finalization only.
 * No playoff points/results enter regular-season records or H2H.
 */
(function () {
  "use strict";
  const LEAGUE = "1388938049026535424";
  const ENDPOINT = "https://api.sleeper.app/v1/league/" + LEAGUE;
  const INTERVAL = 10000;
  // This is the final Week 14 qualifying field, with verified Sleeper roster IDs.
  const QUALIFIED = [
    { id: "maleksexcornflex", roster: 3 }, // Invincibles
    { id: "sixowls", roster: 2 },
    { id: "snorlax", roster: 10 },
    { id: "angolarookie", roster: 5 },
    { id: "drhtown", roster: 1 },
    { id: "daddytate", roster: 4 } // Team Spidey
  ];
  const ADVANCE = { 15: 4, 16: 2, 17: 1 };
  // Only populate following commissioner confirmation, if a cutoff tie needs
  // resolving. Values are the complete list of advancing franchise IDs.
  const COMMISSIONER_ADVANCERS = {};
  const root = document.getElementById("tab-playoffs");
  const panel = document.getElementById("playoffs-panel-2026");
  const title = document.getElementById("scl-ladder-title");
  const feed = document.getElementById("scl-ladder-feed");
  const note = document.getElementById("scl-ladder-note");
  const greenTitle = document.getElementById("scl-ladder-safe-title");
  const green = document.getElementById("scl-ladder-safe-teams");
  const red = document.getElementById("scl-ladder-out-teams");
  if (!root || !panel || !title || !feed || !note || !greenTitle || !green || !red ||
      typeof teamPill !== "function") return;

  const rows = new Map();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let lastGood = null, lastGoodAt = null, inFlight = null;

  function scoredRound(eligible, data, week) {
    if (!Array.isArray(data)) throw new Error("Invalid score response");
    const ranked = eligible.map(team => {
      const matches = data.filter(row => row && row.roster_id === team.roster);
      if (matches.length !== 1) throw new Error("Missing or duplicate roster " + team.roster);
      const m = matches[0];
      const points = m.custom_points == null ? m.points : m.custom_points;
      if (typeof points !== "number" || !Number.isFinite(points)) throw new Error("Missing score");
      // Sleeper displays two decimals; keep the ranking consistent with that display.
      return { ...team, points, cents: Math.round(points * 100) };
    }).sort((a, b) => b.cents - a.cents);
    const count = ADVANCE[week];
    const cutoff = ranked[count - 1].cents;
    const tied = cutoff === ranked[count].cents;
    const above = ranked.filter(team => team.cents > cutoff);
    const atCut = ranked.filter(team => team.cents === cutoff);
    const below = ranked.filter(team => team.cents < cutoff);
    return {
      week, ranked, tied, above, atCut, below,
      allZero: ranked.every(team => team.cents === 0),
      advancing: tied ? [...above, ...atCut] : ranked.slice(0, count),
      eliminated: tied ? below : ranked.slice(count)
    };
  }

  function resolveFinal(round) {
    if (!round.tied) return round;
    const override = COMMISSIONER_ADVANCERS[round.week];
    if (!Array.isArray(override) || override.length !== ADVANCE[round.week]) return null;
    const ids = new Set(override);
    if (ids.size !== override.length || !round.above.every(team => ids.has(team.id)) ||
        round.below.some(team => ids.has(team.id)) ||
        !override.every(id => round.ranked.some(team => team.id === id))) return null;
    return {
      ...round, tied: false,
      advancing: round.ranked.filter(team => ids.has(team.id)),
      eliminated: round.ranked.filter(team => !ids.has(team.id))
    };
  }

  async function getJson(url) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 7000);
    try {
      // Unique cache key plus no-store: avoid reusing the provider's normal 60s
      // CDN/browser response. The provider may still publish scores with delay.
      const res = await fetch(url + "?scl_live=" + Date.now(), {
        cache: "no-store", signal: controller.signal, credentials: "omit"
      });
      if (!res.ok) throw new Error("Sleeper HTTP " + res.status);
      return await res.json();
    } finally {
      window.clearTimeout(timeout);
    }
  }

  async function snapshot() {
    const league = await getJson(ENDPOINT);
    if (String(league?.season) !== "2026" || String(league?.league_id) !== LEAGUE) {
      throw new Error("Unexpected league response");
    }
    const leg = league.settings?.leg;
    const lastScored = league.settings?.last_scored_leg;
    if (!Number.isInteger(leg) || leg < 15 || !Number.isInteger(lastScored)) {
      throw new Error("Playoff week not confirmed");
    }
    const maxWeek = league.status === "complete" ? 17 : Math.min(leg, 17);
    const data = await Promise.all(Array.from({ length: maxWeek - 14 }, (_, i) =>
      getJson(ENDPOINT + "/matchups/" + (i + 15))
    ));
    const records = Object.fromEntries(QUALIFIED.map(team => [team.id, { wins: 0, losses: 0 }]));
    let eligible = QUALIFIED;
    let view = null;
    for (let week = 15; week <= maxWeek; week++) {
      let round = scoredRound(eligible, data[week - 15], week);
      // Do not use matchup_id, winners_bracket, NFL kickoff times, or the
      // provider's H2H results. A leg must be fully scored and rolled over
      // before SCL awards a round win/loss.
      const final = lastScored >= week && (leg > week || league.status === "complete");
      if (!final) {
        view = { ...round, final: false, waiting: false };
        break;
      }
      const resolved = resolveFinal(round);
      if (!resolved) {
        view = { ...round, final: false, waiting: true };
        break;
      }
      round = resolved;
      round.advancing.forEach(team => records[team.id].wins++);
      round.eliminated.forEach(team => records[team.id].losses++);
      view = { ...round, final: true, waiting: false };
      eligible = round.advancing;
    }
    return { view, records };
  }

  function getRow(team) {
    if (!rows.has(team.id)) {
      const row = document.createElement("li");
      row.className = "scl-ladder-row";
      row.dataset.teamId = team.id;
      row.innerHTML = teamPill(team.id, "scl-ladder-team") +
        '<div class="scl-ladder-score"><span class="scl-ladder-points">—</span><span class="scl-ladder-unit">PTS</span></div>';
      rows.set(team.id, row);
    }
    return rows.get(team.id);
  }

  function paintLists(advancing, eliminated) {
    const old = new Map([...rows].filter(([, r]) => r.isConnected)
      .map(([id, r]) => [id, r.getBoundingClientRect()]));
    const active = new Set([...advancing, ...eliminated].map(team => team.id));
    for (const [id, row] of rows) if (!active.has(id)) row.remove();
    function paint(list, teams) {
      teams.forEach((team, index) => {
        const row = getRow(team);
        const score = Number.isFinite(team.cents) ? (team.cents / 100).toFixed(2) : "—";
        if (row.querySelector(".scl-ladder-points").textContent !== score)
          row.querySelector(".scl-ladder-points").textContent = score;
        if (list.children[index] !== row) list.insertBefore(row, list.children[index] || null);
      });
    }
    // A row moved between groups retains its identity and animates from its old position.
    paint(green, advancing);
    paint(red, eliminated);
    if (!reducedMotion.matches && root.classList.contains("active") && !panel.hidden) {
      for (const [id, row] of rows) {
        const before = old.get(id);
        if (!before || !row.isConnected || typeof row.animate !== "function") continue;
        const after = row.getBoundingClientRect();
        const dy = before.top - after.top;
        if (Math.abs(dy) > 1)
          row.animate([{ transform: "translateY(" + dy + "px)" }, { transform: "translateY(0)" }],
            { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" });
      }
    }
  }

  function updateFranchiseRecords(records) {
    window.SCL_2026_PLAYOFF_RECORDS = records;
    document.querySelectorAll("[data-scl-playoff-record]").forEach(el => {
      const team = el.dataset.sclPlayoffRecord;
      if (typeof franchisePlayoffRecord2026 === "function") {
        const r = franchisePlayoffRecord2026(team);
        el.textContent = "(" + r.wins + "-" + r.losses + ")";
      }
    });
  }

  function timeLabel(time) {
    return new Intl.DateTimeFormat(undefined, {
      hour: "numeric", minute: "2-digit", second: "2-digit"
    }).format(time);
  }
  function render(result) {
    const round = result.view;
    title.textContent = "Week " + round.week + (round.final ? " · Final Results" : " · Live Ladder");
    greenTitle.textContent = round.final && round.week === 17 ? "Champion" : "Advancing";
    paintLists(round.advancing, round.eliminated);
    feed.dataset.state = round.final ? "final" : "live";
    feed.textContent = (round.waiting ? "Awaiting tiebreak" : round.final ? "Final" : "Live from Sleeper") +
      " · Updated " + timeLabel(lastGoodAt);
    note.textContent = round.waiting ? "Tie at the cutoff. Waiting for the commissioner to confirm advancement." :
      round.final ? "" :
      round.allZero ? "All teams are tied at 0.00; elimination positions are not yet determined." :
      round.tied ? "Tie at the cutoff. Advancement is not yet determined." :
      "Positions are provisional until the round is final.";
    updateFranchiseRecords(result.records);
  }
  function markStale() {
    feed.dataset.state = "stale";
    feed.textContent = lastGood ?
      "Sleeper update unavailable · Last successful update " + timeLabel(lastGoodAt) :
      "Unable to reach Sleeper · Retrying automatically";
    if (!lastGood) note.textContent = "Scores have not been received yet.";
  }
  function refresh() {
    if (inFlight) return inFlight;
    inFlight = (async () => {
      try {
        const next = await snapshot();
        lastGood = next;
        lastGoodAt = new Date();
        render(next);
      } catch (error) {
        markStale();
        console.warn("SCL playoff score refresh:", error);
      } finally {
        inFlight = null;
      }
    })();
    return inFlight;
  }
  function ladderVisible() {
    return !document.hidden && root.classList.contains("active") && !panel.hidden;
  }
  function hubVisible() {
    return !document.hidden && document.getElementById("tab-franchise")?.classList.contains("active");
  }
  paintLists(QUALIFIED, []);
  const tab = document.querySelector('.site-tab-nav [data-tab="playoffs"]');
  tab?.addEventListener("click", () => { if (ladderVisible()) refresh(); });
  document.querySelectorAll("[data-playoffs-year]").forEach(button => {
    button.addEventListener("click", () => { if (ladderVisible()) refresh(); });
  });
  document.querySelector('.site-tab-nav [data-tab="franchise"]')?.addEventListener("click", refresh);
  document.addEventListener("visibilitychange", () => {
    if (ladderVisible() || hubVisible()) refresh();
  });
  window.addEventListener("online", () => { if (ladderVisible() || hubVisible()) refresh(); });
  window.setInterval(() => { if (ladderVisible()) refresh(); }, INTERVAL);
  // Opening the Hub directly also loads completed round results, no ladder visit required.
  if (typeof openFranchiseModal === "function") {
    const original = openFranchiseModal;
    openFranchiseModal = function(teamId) {
      original(teamId);
      if (!lastGoodAt || Date.now() - lastGoodAt.getTime() > INTERVAL) refresh();
    };
  }
  if (ladderVisible() || hubVisible()) refresh();
})();
