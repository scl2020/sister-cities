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
  // SCL chooses when a round opens or becomes official. A Sleeper bracket
  // rollover alone must not switch to the championship or award a decision.
  const SCL_ROUND = { week: 16, final: true };
  const WEEK15_OUT = ["snorlax", "daddytate"];
  // Final order and both eliminated teams' box scores from data/sleeper/2026/week-15.json.
  // This snapshot stays fixed even if their Sleeper rosters change.
  const WEEK15_FINAL = [
    { roster_id: 2, points: 168.76 },
    { roster_id: 5, points: 136.54 },
    { roster_id: 3, points: 131.16 },
    { roster_id: 1, points: 122.48 },
    {
      roster_id: 10, points: 110.04,
      starters: ["4984","12490","9509","2449","7569","8131","8132","6786","7839","MIN"],
      players: ["11584","12469","12490","12506","13279","2449","4984","6786","7569","7839","8131","8132","9509","9758","MIN"],
      players_points: {"2449":9.9,"4984":40.54,"6786":3.1,"7569":6.2,"7839":10,"8131":4,"8132":5.9,"9509":10,"9758":10.9,"11584":0,"12469":7.2,"12490":13.4,"12506":18.4,"13279":3.6,"MIN":7}
    },
    {
      roster_id: 4, points: 108.02,
      starters: ["12524","4034","13345","8146","9487","7694","8111","3271","11792","SEA"],
      players: ["11792","12512","12517","12524","12718","13281","13345","13414","3271","4034","7523","7694","8111","8146","9487","SEA"],
      players_points: {"3271":1.4,"4034":24.7,"7523":0,"7694":17,"8111":5.2,"8146":15.7,"9487":5.8,"11792":7,"12512":0,"12517":0,"12524":4.02,"12718":13.9,"13281":5.8,"13345":16.2,"13414":9.1,"SEA":11}
    }
  ];
  // Sleeper Week 16 after Monday's final. Show the confirmed result and box
  // scores immediately, including when the request for corrections is offline.
  const WEEK16_FINAL = [
    {
      roster_id: 3, points: 140.60,
      starters: ["3163","9221","7588","13296","12519","1466","7543","9506","11786","HOU"],
      players: ["11655","11786","12502","12519","13296","1466","2216","3163","4046","5947","7543","7588","8112","9221","9506","HOU"],
      players_points: {"1466":12,"2216":0,"3163":14.5,"4046":17.84,"5947":13.6,"7543":6.2,"7588":5.4,"8112":0,"9221":22.4,"9506":22.4,"11655":5.3,"11786":18,"12502":1.7,"12519":3.7,"13296":22,"HOU":14}
    },
    {
      roster_id: 1, points: 126.30,
      starters: ["8183","8138","4147","8167","11635","5844","13670","8137","5119","DET"],
      players: ["11635","13670","4147","5119","5844","6797","7525","8137","8138","8167","8183","9224","9480","9753","DET","SF"],
      players_points: {"4147":32.1,"5119":10,"5844":9.4,"6797":21.42,"7525":5.9,"8137":26.3,"8138":11.6,"8167":8.06,"8183":2.14,"9224":0,"9480":7.5,"9753":0,"11635":7.7,"13670":7,"DET":12,"SF":10}
    },
    {
      roster_id: 2, points: 122.10,
      starters: ["12522","8151","7594","4983","9754","8130","9225","6813","6083","NO"],
      players: ["10213","11579","12499","12522","13269","2133","4983","6083","6813","7594","8130","8151","8154","9225","9754","NO"],
      players_points: {"2133":0,"4983":12.5,"6083":9,"6813":12.5,"7594":18.7,"8130":4.2,"8151":15.6,"8154":4.2,"9225":12.7,"9754":12.4,"10213":1.3,"11579":22.2,"12499":5.7,"12522":7.5,"13269":11.24,"NO":17}
    },
    {
      roster_id: 5, points: 116.08,
      starters: ["3294","12489","12481","12526","7547","10859","12501","11620","11539","PIT"],
      players: ["10859","11539","11620","12481","12489","12501","12526","12533","12535","13298","3214","3294","4866","7547","PIT"],
      players_points: {"3214":3.7,"3294":25.88,"4866":0,"7547":12.9,"10859":5.5,"11539":3,"11620":8.6,"12481":3.3,"12489":10.7,"12501":14.5,"12526":16.7,"12533":22.7,"12535":0,"13298":4,"PIT":15}
    }
  ];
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
  const archive = document.getElementById("scl-week15-archive");
  const archivedTeams = document.getElementById("scl-week15-teams");
  const box = document.getElementById("scl-box-score");
  if (!root || !panel || !title || !feed || !note || !greenTitle || !green || !red ||
      !archive || !archivedTeams || typeof teamPill !== "function") return;

  const rows = new Map();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let lastGood = null, lastGoodAt = null, inFlight = null;

  function confirmedWeek15(ranked) {
    return {
      week: 15, ranked, final: true, waiting: false,
      advancing: ranked.filter(team => !WEEK15_OUT.includes(team.id)),
      eliminated: WEEK15_OUT.map(id => ranked.find(team => team.id === id))
    };
  }

  // SCL confirmed Round 1 independently of Sleeper's bracket and rollover.
  // Rebuild from this result on every refresh so each team gets one decision.
  function recordsAfterWeek15(round) {
    return Object.fromEntries([
      ...round.advancing.map(({ id }) => [id, { wins: 1, losses: 0 }]),
      ...round.eliminated.map(({ id }) => [id, { wins: 0, losses: 1 }])
    ]);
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

  function finalizeRound(round, records) {
    const resolved = resolveFinal(round);
    if (!resolved) return { ...round, final: false, waiting: true };
    resolved.advancing.forEach(team => records[team.id].wins++);
    resolved.eliminated.forEach(team => records[team.id].losses++);
    return { ...resolved, final: true, waiting: false };
  }

  async function snapshot() {
    // One Week 16 request supplies all four totals, starters and benches.
    // Only teams that survived the previous SCL round can enter the scoring loop.
    const records = recordsAfterWeek15(roundOne);
    let eligible = roundOne.advancing;
    let view;
    for (let week = 16; week <= SCL_ROUND.week; week++) {
      const data = await liveJson(ENDPOINT + "/matchups/" + week);
      const round = scoredRound(eligible, data, week);
      if (week === SCL_ROUND.week && !SCL_ROUND.final) {
        view = { ...round, final: false, waiting: false };
        break;
      }
      view = finalizeRound(round, records);
      if (view.waiting) break;
      eligible = view.advancing;
    }
    return { view, records };
  }

  function getRow(team) {
    if (!rows.has(team.id)) {
      const row = document.createElement("li");
      row.className = "scl-ladder-row";
      row.dataset.teamId = team.id;
      const archived = WEEK15_OUT.includes(team.id);
      row.innerHTML = teamPill(team.id, "scl-ladder-team");
      if (!archived) {
        // Keep totals in the right-hand grid column without a counter on finals.
        const middle = SCL_ROUND.final ? '<span aria-hidden="true"></span>' :
          '<span class="scl-ladder-change"><span class="scl-ladder-roll" aria-hidden="true"></span>' +
            '<span aria-live="polite" aria-atomic="true"></span></span>';
        row.insertAdjacentHTML("beforeend", middle +
          '<div class="scl-ladder-score"><span class="scl-ladder-points">—</span><span class="scl-ladder-unit">PTS</span></div>');
        const name = row.querySelector(".team-pill-text");
        const identity = document.createElement("span");
        identity.className = "scl-ladder-identity";
        name.replaceWith(identity);
        const remaining = document.createElement("span");
        remaining.className = "scl-ladder-remaining";
        remaining.title = "Starters yet to play";
        identity.append(name, remaining);
      }
      if (box?.showModal) {
        const logo = row.querySelector(".logo-dot");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "scl-box-open";
        button.title = "View " + TEAMS[team.id].name + (archived ? " final Week 15" : "") + " box score";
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
  const counters = new WeakMap();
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
    counters.set(label, pop);
    function finish() {
      if (counters.get(label) !== pop) return;
      counters.delete(label);
      delete roll.dataset.count;
    }
    pop.oncancel = pop.onfinish = finish;
    function count() {
      if (counters.get(label) !== pop) return;
      const progress = Math.max(0, (pop.currentTime - 100) / 650);
      if (progress >= 1 || pop.playState === "idle" || !ladderVisible() || reducedMotion.matches)
        return finish();
      const cents = Math.trunc(delta * (1 - Math.pow(1 - progress, 1.45)));
      roll.dataset.count = signedPoints(cents);
      requestAnimationFrame(count);
    }
    count();
  }

  // Keep the last nonzero change per franchise and week, in hundredths.
  // Read the old session key too so an open ladder survives the upgrade.
  const changesKey = "scl:playoffs:2026:changes";
  let changes;
  function savedTeams(week) {
    const teams = changes?.week === week ? { ...changes.teams } : {};
    for (const store of ["localStorage", "sessionStorage"]) {
      let saved;
      try { saved = JSON.parse(window[store].getItem(changesKey)); } catch (_) { continue; }
      if (saved?.week !== week) continue;
      for (const { id } of QUALIFIED) {
        const entry = saved.teams?.[id];
        if (!Number.isSafeInteger(entry?.total)) continue;
        const prior = teams[id];
        // A second tab may have seen a newer change while this one was hidden.
        if (!prior || (entry.at || 0) > (prior.at || 0) ||
            (entry.total === prior.total && !prior.delta && entry.delta)) teams[id] = entry;
      }
    }
    return teams;
  }

  function showChange(id, delta, animate) {
    const label = rows.get(id).querySelector(".scl-ladder-change");
    const value = Number.isSafeInteger(delta) && delta !== 0 ? signedPoints(delta) : "";
    if (!animate && label.lastElementChild.textContent === value) return;
    counters.get(label)?.cancel();
    delete label.firstElementChild.dataset.count;
    label.lastElementChild.textContent = value;
    label.classList.toggle("is-long", value.length > 6);
    label.title = value ? "Latest score change for " + TEAMS[id].name : "";
    if (animate && value && ladderVisible() && !reducedMotion.matches && label.animate) {
      // A failed visual effect must not hide the result or skip the other teams.
      try { countChange(label, delta); } catch (_) { delete label.firstElementChild.dataset.count; }
    }
  }

  function paintChanges(round) {
    const previous = savedTeams(round.week);
    const teams = {};
    for (const team of round.ranked) {
      const { id, cents } = team;
      const prior = previous[id];
      // The first total is a baseline. An unchanged poll never clears a change.
      if (!prior) teams[id] = { total: cents };
      else if (cents === prior.total) teams[id] = prior;
      else teams[id] = { total: cents, delta: cents - prior.total, at: Date.now() };
      const shown = changes?.week === round.week ? changes.teams[id] : null;
      showChange(id, teams[id].delta, Boolean(prior) && (shown || prior).total !== cents);
    }
    changes = { week: round.week, teams };
    const json = JSON.stringify(changes);
    for (const store of ["localStorage", "sessionStorage"]) {
      try {
        if (window[store].getItem(changesKey) !== json) window[store].setItem(changesKey, json);
      } catch (_) {} // Storage is optional. The live page still keeps its changes in memory.
    }
  }

  function paintLists(round) {
    const { advancing, eliminated } = round;
    const old = new Map([...rows].filter(([id, r]) => !WEEK15_OUT.includes(id) && r.isConnected)
      .map(([id, r]) => [id, r.getBoundingClientRect()]));
    const active = new Set([...advancing, ...eliminated].map(team => team.id));
    for (const [id, row] of rows) if (!WEEK15_OUT.includes(id) && !active.has(id)) row.remove();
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
      // A queued close event must not take focus back from the next team's logo.
      if (ladderVisible() && (document.activeElement === document.body || box.contains(document.activeElement))) {
        rows.get(boxTeam)?.querySelector(".scl-box-open")?.focus({ preventScroll: true });
      }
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
    if (WEEK15_OUT.includes(boxTeam)) {
      line.dataset.state = "final";
      setText(line, "Week 15 · Final");
      return;
    }
    line.dataset.state = feed.dataset.state;
    setText(line, feed.textContent);
  }

  function updateBox() {
    if (!box?.open) return;
    const round = WEEK15_OUT.includes(boxTeam) ? roundOne : lastGood?.view;
    const team = round?.ranked.find(item => item.id === boxTeam);
    if (round && !team) return box.close();
    updateBoxFeed();
    // Use cached names immediately. Never wait on either metadata feed to
    // show a score, and ignore late resolutions for a previous selection.
    const lookup = playerLookup();
    paintBox(round, team, players?.index);
    if (!pendingPlayers) return;
    lookup.then(index => {
      if (box.open && team?.id === boxTeam && (lastGood?.view === round || round === roundOne))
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
    title.textContent = "Week " + round.week + " · " + (round.final || round.waiting ? "Final" : "Live");
    greenTitle.textContent = round.final && round.week === 17 ? "Champion" : "Advancing";
    paintLists(round);
    if (!round.final && !round.waiting) paintChanges(round);
    feed.dataset.state = round.final ? "final" : "live";
    feed.textContent = (round.waiting ? "Awaiting tiebreak" : round.final ? "Final" : "Live from Sleeper") +
      (lastGoodAt ? " · Updated " + timeLabel(lastGoodAt) : "");
    note.textContent = round.waiting ? "Tie at the cutoff. Waiting for the commissioner to confirm advancement." :
      round.tied && !round.final && !round.allZero ? "Tie at the cutoff. Advancement is not yet determined." : "";
    updateFranchiseRecords(result.records);
    if (ladderVisible()) updateRemaining(round);
    if (!WEEK15_OUT.includes(boxTeam)) updateBox();
  }
  function markStale() {
    feed.dataset.state = "stale";
    feed.textContent = lastGoodAt ?
      "Sleeper update unavailable · Last successful update " + timeLabel(lastGoodAt) :
      lastGood?.view.final ? "Final · Showing saved scores" :
      "Unable to reach Sleeper · Retrying automatically";
    if (!lastGood) note.textContent = "Scores have not been received yet.";
    if (!WEEK15_OUT.includes(boxTeam)) updateBoxFeed();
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
  // Keep the Week 15 archive separate from the four Week 16 teams.
  const roundOne = confirmedWeek15(scoredRound(QUALIFIED, WEEK15_FINAL, 15).ranked);
  archive.hidden = SCL_ROUND.week !== 16;
  if (!archive.hidden) archivedTeams.append(...roundOne.eliminated.map(getRow));
  const initialRecords = recordsAfterWeek15(roundOne);
  if (SCL_ROUND.week === 16 && SCL_ROUND.final) {
    const round = scoredRound(roundOne.advancing, WEEK16_FINAL, 16);
    lastGood = { view: finalizeRound(round, initialRecords), records: initialRecords };
    render(lastGood);
  } else {
    updateFranchiseRecords(initialRecords);
  }
  if (!archive.hidden && !SCL_ROUND.final) {
    paintLists({ advancing: roundOne.advancing.map(({ id }) => ({ id })), eliminated: [] });
    // Restore immediately, even if the first live request is slow or retries.
    const saved = savedTeams(SCL_ROUND.week);
    for (const { id } of roundOne.advancing) showChange(id, saved[id]?.delta, false);
  }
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
