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
  // Commissioner-confirmed Week 15 exits, in ladder order. Scores and
  // lineup cards still come from the corresponding Sleeper matchup.
  const WEEK15_OUT = ["snorlax", "daddytate"];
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
  const outBand = document.getElementById("scl-ladder-out-title")?.parentElement;
  const outLabel = document.getElementById("scl-week15-label");
  const archive = document.getElementById("scl-week15-archive");
  const archivedTeams = document.getElementById("scl-week15-teams");
  const box = document.getElementById("scl-box-score");
  if (!root || !panel || !title || !feed || !note || !greenTitle || !green || !red ||
      !outBand || !outLabel || !archive || !archivedTeams || typeof teamPill !== "function") return;

  const rows = new Map();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let lastGood = null, lastGoodAt = null, inFlight = null;
  let week16Started = false;

  function confirmedWeek15(ranked) {
    return {
      week: 15, ranked, final: true, waiting: false,
      advancing: ranked.filter(team => !WEEK15_OUT.includes(team.id)),
      eliminated: WEEK15_OUT.map(id => ranked.find(team => team.id === id))
    };
  }

  function scoredRound(eligible, data, week) {
    if (!Array.isArray(data)) throw new Error("Invalid score response");
    const ranked = eligible.map(team => {
      const matches = data.filter(row => row && row.roster_id === team.roster);
      if (matches.length !== 1) throw new Error("Missing or duplicate roster " + team.roster);
      const m = matches[0];
      const points = m.custom_points == null ? m.points : m.custom_points;
      if (typeof points !== "number" || !Number.isFinite(points)) throw new Error("Missing score");
      // Sleeper displays two decimals; keep the ranking consistent with that display.
      return {
        id: team.id, roster: team.roster, cents: Math.round(points * 100),
        starters: Array.isArray(m.starters) ? m.starters : null, matchup: m
      };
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

  async function getJson(url, timeoutMs = 7000) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        cache: "no-store", signal: controller.signal, credentials: "omit"
      });
      if (!res.ok) throw new Error("HTTP " + res.status + " from " + new URL(url).hostname);
      return await res.json();
    } finally {
      window.clearTimeout(timeout);
    }
  }

  // Give every score poll its own cache key, independent of lineup metadata.
  const liveJson = url => getJson(url + "?scl_live=" + Date.now());

  async function snapshot() {
    const league = await liveJson(ENDPOINT);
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
      liveJson(ENDPOINT + "/matchups/" + (i + 15))
    ));
    const records = Object.fromEntries(QUALIFIED.map(team => [team.id, { wins: 0, losses: 0 }]));
    let eligible = QUALIFIED;
    let view = null, week15;
    for (let week = 15; week <= maxWeek; week++) {
      let round = scoredRound(eligible, data[week - 15], week);
      if (week === 15) {
        week15 = confirmedWeek15(round.ranked);
        round = week15;
      }
      // Do not use matchup_id, winners_bracket, NFL kickoff times, or the
      // provider's H2H results. A leg must be fully scored and rolled over
      // before SCL awards a round win/loss.
      const final = lastScored >= week && (leg > week || league.status === "complete");
      if (!final) {
        view = week === 15 ? week15 : { ...round, final: false, waiting: false };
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
    // Sleeper can roll over several days before kickoff. Keep the completed
    // ladder visible until kickoff or the first Week 16 score, whichever
    // arrives first. The schedule check never blocks a score refresh.
    if (view.week === 16 && lastScored < 16 && !week16Started) {
      if (!view.allZero) week16Started = true;
      else {
        view = week15;
        if (ladderVisible()) gameStates(16).catch(error => console.warn("SCL kickoff tracking:", error));
      }
    }
    return { view, records, lastScored, week15 };
  }

  function getRow(team) {
    if (!rows.has(team.id)) {
      const row = document.createElement("li");
      row.className = "scl-ladder-row";
      row.dataset.teamId = team.id;
      row.innerHTML = teamPill(team.id, "scl-ladder-team") +
        '<span class="scl-ladder-change"><span class="scl-ladder-roll" aria-hidden="true"></span>' +
          '<span aria-live="polite" aria-atomic="true"></span></span>' +
        '<div class="scl-ladder-score"><span class="scl-ladder-points">—</span><span class="scl-ladder-unit">PTS</span></div>';
      const name = row.querySelector(".team-pill-text");
      const identity = document.createElement("span");
      identity.className = "scl-ladder-identity";
      name.replaceWith(identity);
      const remaining = document.createElement("span");
      remaining.className = "scl-ladder-remaining";
      remaining.title = "Starters yet to play";
      identity.append(name, remaining);
      if (box?.showModal) {
        const logo = row.querySelector(".logo-dot");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "scl-box-open";
        button.title = "View " + TEAMS[team.id].name + " box score";
        button.setAttribute("aria-label", button.title);
        button.setAttribute("aria-haspopup", "dialog");
        button.setAttribute("aria-controls", box.id);
        button.addEventListener("click", () => openBox(team.id));
        logo.replaceWith(button);
        button.append(logo);
      }
      rows.set(team.id, row);
    }
    return rows.get(team.id);
  }

  function signedPoints(cents) {
    return (cents > 0 ? "+" : cents < 0 ? "−" : "") + (Math.abs(cents) / 100).toFixed(2);
  }

  // Animate only the visual overlay. The accessible value and team total
  // already contain the official change, even while the digits are rolling.
  function countChange(label, delta) {
    const roll = label.firstElementChild;
    const peak = Math.abs(delta) >= 1000 ? "scale(1.09)" : "scale(1.16)";
    const pop = label.animate([
      { transform: "translateY(3px) scale(.46)", opacity: .5, easing: "ease-out" },
      { transform: "scale(.98)", opacity: 1, offset: .14 },
      { transform: "scale(1.03)", offset: .66, easing: "ease-out" },
      { transform: peak, offset: .79, easing: "ease-in-out" },
      { transform: "scale(.98)", offset: .93 },
      { transform: "scale(1)" }
    ], { duration: 960 });
    function count() {
      if (pop.playState === "idle") return; // Superseded by a newer score.
      const progress = Math.max(0, (pop.currentTime - 100) / 650);
      if (progress >= 1 || !ladderVisible() || reducedMotion.matches) {
        delete roll.dataset.count;
        return;
      }
      const cents = Math.trunc(delta * (1 - Math.pow(1 - progress, 1.45)));
      roll.dataset.count = signedPoints(cents);
      requestAnimationFrame(count);
    }
    count();
  }

  // Store integer hundredths by franchise, so a team keeps its own change
  // through a reorder or a refresh. An initial total is only a baseline.
  const changesKey = "scl:playoffs:2026:changes";
  let changes;
  try { changes = JSON.parse(sessionStorage.getItem(changesKey)); } catch (_) {}
  function paintChanges(round) {
    const previous = changes?.week === round.week ? changes.teams : null;
    const teams = {};
    for (const team of round.ranked) {
      const prior = previous?.[team.id];
      const changed = Number.isSafeInteger(prior?.total) && team.cents !== prior.total;
      const delta = changed ? team.cents - prior.total : prior?.delta;
      teams[team.id] = { total: team.cents, delta };
      const label = rows.get(team.id).querySelector(".scl-ladder-change");
      const value = Number.isSafeInteger(delta) && delta !== 0 ? signedPoints(delta) : "";
      if (changed || label.lastElementChild.textContent !== value) {
        label.getAnimations?.().forEach(animation => animation.cancel());
        delete label.firstElementChild.dataset.count;
        label.lastElementChild.textContent = value;
        label.classList.toggle("is-long", value.length > 6);
        label.title = value ? "Latest score change for " + TEAMS[team.id].name : "";
        if (changed && ladderVisible() && !reducedMotion.matches && label.animate)
          countChange(label, delta);
      }
    }
    changes = { week: round.week, teams };
    try { sessionStorage.setItem(changesKey, JSON.stringify(changes)); } catch (_) {}
  }

  function paintLists(round, week15) {
    const { advancing, eliminated, week } = round;
    const archived = week === 16 ? week15.eliminated : [];
    const labelParent = week === 15 ? outBand : archive;
    if (outLabel.parentElement !== labelParent) {
      if (week === 15) outBand.append(outLabel);
      else archive.prepend(outLabel);
    }
    archive.hidden = week !== 16;
    red.classList.toggle("scl-week15-out", week === 15);
    const old = new Map([...rows].filter(([, r]) => r.isConnected)
      .map(([id, r]) => [id, r.getBoundingClientRect()]));
    const active = new Set([...advancing, ...eliminated, ...archived].map(team => team.id));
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
    paint(archivedTeams, archived);
    if (!reducedMotion.matches && root.classList.contains("active") && !panel.hidden) {
      for (const [id, row] of rows) {
        const before = old.get(id);
        if (WEEK15_OUT.includes(id) || !before || !row.isConnected || typeof row.animate !== "function") continue;
        const after = row.getBoundingClientRect();
        const dy = before.top - after.top;
        if (Math.abs(dy) > 1)
          row.animate([{ transform: "translateY(" + dy + "px)" }, { transform: "translateY(0)" }],
            { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" });
      }
    }
  }

  // One daily player index for both the ladder and the open box score.
  // Version 1's [club, position] entries still work while we refresh names.
  const playersKey = "scl:playoffs:2026:players";
  const day = 86400000;
  let players, pendingPlayers, retryPlayersAt = 0;
  async function playerLookup() {
    if (!players) {
      try { players = JSON.parse(localStorage.getItem(playersKey)); } catch (_) {}
    }
    if (players?.version === 2 && players.index && Date.now() - players.updated < day) return players.index;
    if (pendingPlayers) return pendingPlayers;
    if (Date.now() < retryPlayersAt) return players?.index;
    pendingPlayers = (async () => {
      const data = await getJson("https://api.sleeper.app/v1/players/nfl?active=true", 25000);
      const index = {};
      for (const [id, player] of Object.entries(data)) {
        if (["QB","RB","WR","TE","K","DEF","FB"].includes(player?.position)) {
          const name = player.full_name || [player.first_name, player.last_name].filter(Boolean).join(" ");
          index[id] = [player.team, player.position, name];
        }
      }
      if (!Object.keys(index).length) throw new Error("Empty player index");
      players = { version: 2, updated: Date.now(), index };
      try { localStorage.setItem(playersKey, JSON.stringify(players)); } catch (_) {}
      return index;
    })().catch(error => {
      retryPlayersAt = Date.now() + 60000;
      console.warn("SCL player lookup:", error);
      return players?.index;
    }).finally(() => { pendingPlayers = null; });
    return pendingPlayers;
  }

  // Keep the dialog outside the moving rows. Only its selected franchise
  // is painted, using the same weekly snapshot as the official ladder total.
  let boxTeam, boxWeek;
  if (box?.showModal) {
    box.querySelector("button").addEventListener("click", () => box.close());
    box.addEventListener("click", event => { if (event.target === box) box.close(); });
    box.addEventListener("close", () => {
      if (box.open) return;
      root.style.removeProperty("min-height");
      if (ladderVisible()) rows.get(boxTeam)?.querySelector(".scl-box-open")?.focus({ preventScroll: true });
      boxTeam = boxWeek = null;
    });
    window.addEventListener("hashchange", () => {
      if (box.open && (!root.classList.contains("active") || panel.hidden)) box.close();
    });
  }

  function openBox(id) {
    boxTeam = id;
    boxWeek = null;
    box.querySelector("img").src = TEAMS[id].logo;
    box.querySelector("#scl-box-name").textContent = TEAMS[id].name;
    // A tie can temporarily empty the eliminated group and shorten the page.
    root.style.minHeight = root.getBoundingClientRect().height + "px";
    box.showModal();
    updateBox();
    box.querySelector(".scl-box-scroll").scrollTop = 0;
  }

  function setText(node, text) {
    if (node.textContent !== text) node.textContent = text;
  }

  function paintPlayers(body, ids, matchup, index, starting) {
    // Retain table rows and the scroll container between score ticks.
    while (body.rows.length > ids.length) body.deleteRow(-1);
    ids.forEach((id, slot) => {
      let row = body.rows[slot];
      if (!row) {
        row = body.insertRow();
        row.insertCell();
        row.insertCell();
        row.insertCell();
      }
      const empty = !id || id === "0";
      const entry = index?.[id];
      const defense = /^[A-Z]{2,3}$/.test(id);
      const name = entry?.[2] || (defense ? id + " Defense" :
        pendingPlayers ? "Loading…" : "Player #" + id);
      const byId = matchup.players_points?.[id];
      const score = Number.isFinite(byId) ? byId : starting ? matchup.starters_points?.[slot] : null;
      const points = !empty && Number.isFinite(score) ? score.toFixed(2) : "—";
      const cell = row.cells[2];
      const changed = row.dataset.player === id && cell.textContent !== points &&
        points !== "—" && cell.textContent !== "—";
      if (row.dataset.player !== id) {
        cell.getAnimations?.().forEach(animation => animation.cancel());
        row.dataset.player = id;
      }
      setText(row.cells[0], empty ? "—" : entry?.[1] || (defense ? "DEF" : "—"));
      setText(row.cells[1], empty ? "Empty slot" : name);
      setText(cell, points);
      cell.classList.toggle("scl-box-muted", points === "0.00" || points === "—");
      if (changed && !reducedMotion.matches && cell.animate) {
        cell.animate([{ backgroundColor: "#b6f5d0" }, { backgroundColor: "transparent" }],
          { duration: 1100, easing: "ease-out" });
      }
    });
  }

  function paintBox(round, team, index) {
    const scroll = box.querySelector(".scl-box-scroll");
    const bench = box.querySelector("details");
    const message = box.querySelector(".scl-box-message");
    const [starters, reserves] = box.querySelectorAll("tbody");
    if (boxWeek !== round?.week) {
      boxWeek = round?.week;
      starters.replaceChildren();
      reserves.replaceChildren();
      bench.open = false;
      scroll.scrollTop = 0;
    }
    setText(box.querySelector("#scl-box-week"), round ? "Week " + round.week + " · Box score" : "Box score");
    setText(box.querySelector(".scl-box-total strong"), team ? (team.cents / 100).toFixed(2) : "—");
    const lineup = team?.starters;
    const roster = team?.matchup.players;
    const ready = Boolean(lineup?.length);
    const status = !ready ? (team ? "Starting lineup unavailable" : "Waiting for lineup…") :
      !Array.isArray(roster) ? "Bench unavailable" : "";
    setText(message, status);
    message.hidden = !status;
    starters.closest("table").hidden = !ready;
    bench.hidden = !ready || !Array.isArray(roster);
    if (!ready) return;
    const starterIds = lineup.map(id => String(id || "0"));
    const benchIds = Array.isArray(roster) ? [...new Set(roster.filter(Boolean).map(String))]
      .filter(id => id !== "0" && !starterIds.includes(id)) : [];
    const top = scroll.scrollTop;
    paintPlayers(starters, starterIds, team.matchup, index, true);
    paintPlayers(reserves, benchIds, team.matchup, index, false);
    setText(bench.querySelector(".scl-box-count"), "(" + benchIds.length + ")");
    bench.hidden = !benchIds.length;
    if (scroll.scrollTop !== top) scroll.scrollTop = top;
  }

  function updateBoxFeed() {
    if (!box?.open) return;
    const line = box.querySelector(".scl-box-feed");
    if (lastGood?.view.week === 16 && WEEK15_OUT.includes(boxTeam)) {
      line.dataset.state = "final";
      setText(line, "Week 15 · Final");
      return;
    }
    line.dataset.state = feed.dataset.state;
    setText(line, feed.textContent);
  }

  function updateBox() {
    if (!box?.open) return;
    const round = lastGood?.view.week === 16 && WEEK15_OUT.includes(boxTeam)
      ? lastGood.week15 : lastGood?.view;
    const team = round?.ranked.find(item => item.id === boxTeam);
    if (round && !team) return box.close();
    updateBoxFeed();
    // Use cached names immediately. Never wait on either metadata feed to
    // show a score, and ignore late resolutions for a previous selection.
    const lookup = playerLookup();
    paintBox(round, team, players?.index);
    if (!pendingPlayers) return;
    lookup.then(index => {
      if (box.open && team?.id === boxTeam && (lastGood?.view === round || lastGood?.week15 === round))
        paintBox(round, team, index);
    });
  }

  // Only game status comes from ESPN. A zero-point starter is already playing
  // once the NFL game is live. A delayed kickoff stays pending until play starts.
  const clubCode = code => ({ WSH: "WAS", JAC: "JAX", LA: "LAR" })[code] || code;
  let games;
  async function gameStates(week) {
    if (games?.week === week && Date.now() < games.nextCheck) return games.pending;
    const board = await getJson("https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard" +
      "?dates=2026&seasontype=2&week=" + week);
    const pending = new Map();
    let nextCheck = Date.now() + 300000;
    for (const event of board.events || []) {
      if ((event.season?.year ?? board.season?.year) !== 2026 ||
          (event.week?.number ?? board.week?.number) !== week) continue;
      const game = event.competitions?.[0];
      const status = event.status?.type || game?.status?.type;
      if (!["pre","in","post"].includes(status?.state)) continue;
      if (week === 16 && (status.state === "in" || status.state === "post")) week16Started = true;
      const upcoming = status.state === "pre" && !/CANCELED|CANCELLED/.test(status.name);
      if (upcoming) {
        // Stay on the 10s cadence around kickoff. Between games revisit the
        // schedule periodically for changes without polling it all afternoon.
        const kickoff = Date.parse(event.date);
        nextCheck = Math.min(nextCheck, Number.isFinite(kickoff) ? kickoff - 60000 : 0);
      }
      for (const side of game?.competitors || []) {
        const club = side.team?.abbreviation;
        if (club) pending.set(clubCode(club), upcoming);
      }
    }
    if (!pending.size) throw new Error("Missing Week " + week + " NFL game statuses");
    games = { week, pending, nextCheck };
    return pending;
  }

  function showRemaining(round, index, pending) {
    for (const team of round.ranked) {
      const line = rows.get(team.id).querySelector(".scl-ladder-remaining");
      const positions = [];
      let complete = Boolean(team.starters && index && pending);
      for (const id of team.starters || []) {
        if (!id || id === "0") continue;
        const entry = index?.[id];
        const club = clubCode(entry?.[0]);
        if (!entry || !pending?.has(club)) { complete = false; break; }
        if (pending.get(club)) positions.push(entry[1]);
      }
      const label = round.final || round.waiting ? "" :
        complete ? positions.join(" ") : "Positions unavailable";
      if (line.textContent !== label) {
        line.textContent = label;
        line.setAttribute("aria-label", complete ? "Yet to play: " + positions.join(", ") : label);
      }
    }
  }
  async function updateRemaining(round) {
    if (round.final || round.waiting) return showRemaining(round);
    try {
      // Never hold up the score, timestamp, or ranking for a secondary feed.
      const [index, pending] = await Promise.all([playerLookup(), gameStates(round.week)]);
      if (lastGood?.view === round) showRemaining(round, index, pending);
    } catch (error) {
      if (lastGood?.view === round) showRemaining(round);
      console.warn("SCL kickoff tracking:", error);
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
    title.textContent = "Week " + round.week + " · " + (round.final || result.lastScored >= round.week ? "Final" : "Live");
    greenTitle.textContent = round.final && round.week === 17 ? "Champion" : "Advancing";
    paintLists(round, result.week15);
    if (round.week !== 15) paintChanges(round);
    feed.dataset.state = round.final ? "final" : "live";
    feed.textContent = (round.waiting ? "Awaiting tiebreak" : round.final ? "Final" : "Live from Sleeper") +
      " · Updated " + timeLabel(lastGoodAt);
    note.textContent = round.waiting ? "Tie at the cutoff. Waiting for the commissioner to confirm advancement." :
      round.tied && !round.final && !round.allZero ? "Tie at the cutoff. Advancement is not yet determined." : "";
    updateFranchiseRecords(result.records);
    if (ladderVisible()) updateRemaining(round);
    updateBox();
  }
  function markStale() {
    feed.dataset.state = "stale";
    feed.textContent = lastGood ?
      "Sleeper update unavailable · Last successful update " + timeLabel(lastGoodAt) :
      "Unable to reach Sleeper · Retrying automatically";
    if (!lastGood) note.textContent = "Scores have not been received yet.";
    updateBoxFeed();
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
  paintLists(confirmedWeek15(QUALIFIED));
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
