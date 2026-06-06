// Sentinel: distinguishes a failed fetch from a valid "no data" null response.
const FETCH_ERROR = "FETCH_ERROR";

// ── State ──────────────────────────────────────────────────────────────────
const state = {
  team: null, // { id, name, league, leagueId }
  data: {
    nextGame: null,
    lastResult: null,
    standings: null,
  },
};

// ── API ────────────────────────────────────────────────────────────────────
const API = "https://www.thesportsdb.com/api/v1/json/3";

async function searchTeam(query) {
  const res = await fetch(`${API}/searchteams.php?t=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  const json = await res.json();
  return json.teams ?? [];
}

async function fetchNextGame(teamId) {
  const res = await fetch(`${API}/eventsnext.php?id=${teamId}`);
  if (!res.ok) throw new Error(`Next game fetch failed (${res.status})`);
  const json = await res.json();
  return json.events?.[0] ?? null;
}

async function fetchLastResult(teamId) {
  const res = await fetch(`${API}/eventslast.php?id=${teamId}`);
  if (!res.ok) throw new Error(`Last result fetch failed (${res.status})`);
  const json = await res.json();
  return json.results?.[0] ?? null;
}

async function fetchStandings(leagueId, season) {
  const res = await fetch(`${API}/lookuptable.php?l=${leagueId}&s=${season}`);
  if (!res.ok) throw new Error(`Standings fetch failed (${res.status})`);
  const json = await res.json();
  return json.table ?? null;
}

function currentSeason() {
  const now = new Date();
  const year = now.getFullYear();
  // New season starts in July; before that we're still in the prior season
  return now.getMonth() + 1 >= 7
    ? `${year}-${year + 1}`
    : `${year - 1}-${year}`;
}

// ── DOM refs ───────────────────────────────────────────────────────────────
const el = {
  selectorSection:    document.getElementById("selectorSection"),
  selectorForm:       document.getElementById("selectorForm"),
  teamInput:          document.getElementById("teamInput"),
  selectorError:      document.getElementById("selectorError"),
  loading:            document.getElementById("loading"),
  globalError:        document.getElementById("globalError"),
  globalErrorMsg:     document.getElementById("globalErrorMsg"),
  retryBtn:           document.getElementById("retryBtn"),
  errorChangeTeamBtn: document.getElementById("errorChangeTeamBtn"),
  dashboard:          document.getElementById("dashboard"),
  teamName:           document.getElementById("teamName"),
  teamLeague:         document.getElementById("teamLeague"),
  changeTeamBtn:      document.getElementById("changeTeamBtn"),
};

// ── Persistence ────────────────────────────────────────────────────────────
const STORAGE_KEY = "gameday_team";

function saveTeam(team) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(team)); } catch (_) {}
}

function loadTeam() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (_) { return null; }
}

function clearTeam() {
  try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
}

// ── Data helpers ───────────────────────────────────────────────────────────
const safe = (val, fallback = "—") => (val != null && val !== "") ? val : fallback;

function formatDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr + "T00:00:00"); // avoid timezone shift
  return isNaN(d)
    ? dateStr
    : d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

function formatTime(timeStr) {
  if (!timeStr) return "";
  const [h, m] = timeStr.split(":");
  return (h && m) ? `${h}:${m}` : "";
}

// ── Render ─────────────────────────────────────────────────────────────────
function renderNextGame(event) {
  const body  = document.querySelector("#nextGameCard .card-body");
  const empty = document.getElementById("nextGameEmpty");

  if (event === FETCH_ERROR) {
    body.classList.add("hidden");
    empty.classList.remove("hidden");
    empty.innerHTML = `<span class="card-error">Couldn't load next game.</span>`;
    return;
  }

  if (!event) {
    body.classList.add("hidden");
    empty.classList.remove("hidden");
    empty.textContent = "No upcoming games scheduled.";
    return;
  }

  body.classList.remove("hidden");
  empty.classList.add("hidden");

  const isHome    = String(event.idHomeTeam) === String(state.team.id);
  const date      = formatDate(event.dateEvent);
  const time      = formatTime(event.strTime);
  const venue     = safe(event.strVenue, null);
  const badgeCls  = isHome ? "home-badge" : "away-badge";
  const badgeTxt  = isHome ? "Home" : "Away";

  body.innerHTML = `
    <p class="card-match">
      <span class="card-team">${safe(event.strHomeTeam)}</span>
      <span class="card-vs">vs</span>
      <span class="card-team">${safe(event.strAwayTeam)}</span>
    </p>
    <p class="card-meta">${date}${time ? " · " + time : ""}</p>
    ${venue ? `<p class="card-meta venue">${venue}</p>` : ""}
    <span class="card-badge ${badgeCls}">${badgeTxt}</span>
  `;
}

function renderLastResult(event) {
  const body = document.querySelector("#lastResultCard .card-body");

  if (event === FETCH_ERROR) {
    body.innerHTML = `<p class="card-error">Couldn't load last result.</p>`;
    return;
  }

  if (!event) {
    body.innerHTML = `<p class="card-empty">No recent results available.</p>`;
    return;
  }

  const isHome   = String(event.idHomeTeam) === String(state.team.id);
  const homeGoals = parseInt(event.intHomeScore ?? "-1", 10);
  const awayGoals = parseInt(event.intAwayScore ?? "-1", 10);
  const hasScore  = homeGoals >= 0 && awayGoals >= 0;

  let result = "draw";
  if (hasScore && homeGoals !== awayGoals) {
    const weWon = (isHome && homeGoals > awayGoals) || (!isHome && awayGoals > homeGoals);
    result = weWon ? "win" : "loss";
  }

  const scoreStr    = hasScore ? `${homeGoals} – ${awayGoals}` : "— – —";
  const resultLabel = { win: "W", loss: "L", draw: "D" }[result];

  body.innerHTML = `
    <p class="card-match">
      <span class="card-team">${safe(event.strHomeTeam)}</span>
      <span class="card-score">${scoreStr}</span>
      <span class="card-team">${safe(event.strAwayTeam)}</span>
    </p>
    <p class="card-meta">${formatDate(event.dateEvent)}</p>
    <span class="result-badge ${result}">${resultLabel}</span>
  `;
}

function renderStandings(table) {
  const body = document.getElementById("standingsBody");

  if (table === FETCH_ERROR) {
    body.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:1rem"><span class="card-error">Couldn't load standings.</span></td></tr>`;
    return;
  }

  if (!table || table.length === 0) {
    body.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:1rem">Standings unavailable.</td></tr>`;
    return;
  }

  const idx   = table.findIndex(r => String(r.idTeam) === String(state.team.id));
  const start = Math.max(0, idx === -1 ? 0 : idx - 1);
  const end   = Math.min(table.length - 1, idx === -1 ? 2 : idx + 1);
  const slice = table.slice(start, end + 1);

  body.innerHTML = slice.map(row => {
    const isOurs = String(row.idTeam) === String(state.team.id);
    return `
      <tr class="standings-row${isOurs ? " highlight" : ""}">
        <td>${safe(row.intRank)}</td>
        <td>${safe(row.strTeam)}</td>
        <td>${safe(row.intPlayed)}</td>
        <td>${safe(row.intWin)}</td>
        <td>${safe(row.intDraw)}</td>
        <td>${safe(row.intLoss)}</td>
        <td>${safe(row.intPoints)}</td>
      </tr>
    `;
  }).join("");
}

function renderDashboard() {
  renderNextGame(state.data.nextGame);
  renderLastResult(state.data.lastResult);
  renderStandings(state.data.standings);
}

// ── Dashboard fetch ────────────────────────────────────────────────────────
async function fetchDashboard() {
  showLoading();
  const { id: teamId, leagueId } = state.team;
  const season = currentSeason();

  try {
    const [nextGame, lastResult, standings] = await Promise.all([
      fetchNextGame(teamId).catch(() => FETCH_ERROR),
      fetchLastResult(teamId).catch(() => FETCH_ERROR),
      leagueId
        ? fetchStandings(leagueId, season).catch(() => FETCH_ERROR)
        : Promise.resolve(null),
    ]);

    state.data = { nextGame, lastResult, standings };
    saveTeam(state.team);
    renderDashboard();
    showDashboard();
  } catch (err) {
    console.error(err);
    showGlobalError("Failed to load dashboard. Please try again.");
  }
}

// ── UI helpers ─────────────────────────────────────────────────────────────
function showSelector(errorMsg = null) {
  el.selectorSection.classList.remove("hidden");
  el.loading.classList.add("hidden");
  el.dashboard.classList.add("hidden");
  el.globalError.classList.add("hidden");

  if (errorMsg) {
    el.selectorError.textContent = errorMsg;
    el.selectorError.classList.remove("hidden");
  } else {
    el.selectorError.classList.add("hidden");
  }
}

function showLoading() {
  el.selectorSection.classList.add("hidden");
  el.loading.classList.remove("hidden");
  el.dashboard.classList.add("hidden");
  el.globalError.classList.add("hidden");
}

function showDashboard() {
  el.selectorSection.classList.add("hidden");
  el.loading.classList.add("hidden");
  el.dashboard.classList.remove("hidden");
  el.globalError.classList.add("hidden");
  el.teamName.textContent = state.team.name;
  el.teamLeague.textContent = state.team.league ?? "";

  // Staggered card entrance
  document.querySelectorAll(".card").forEach((card, i) => {
    card.style.animation = "none";
    card.offsetHeight; // force reflow so the animation restarts
    card.style.animation = `fadeUp 0.4s ease ${i * 0.08}s both`;
  });
}

function showGlobalError(msg) {
  el.selectorSection.classList.add("hidden");
  el.loading.classList.add("hidden");
  el.dashboard.classList.add("hidden");
  el.globalError.classList.remove("hidden");
  el.globalErrorMsg.textContent = msg;
}

// ── Multi-match picker ─────────────────────────────────────────────────────
function showTeamPicker(teams) {
  document.getElementById("teamPicker")?.remove();

  const picker = document.createElement("div");
  picker.id = "teamPicker";
  picker.className = "team-picker";
  picker.innerHTML = `<p class="picker-label">Multiple matches — pick one:</p>`;

  teams.slice(0, 6).forEach((t) => {
    const btn = document.createElement("button");
    btn.className = "picker-option";
    btn.textContent = `${t.strTeam}${t.strLeague ? " · " + t.strLeague : ""}`;
    btn.addEventListener("click", () => {
      picker.remove();
      resolveTeam(t);
    });
    picker.appendChild(btn);
  });

  el.selectorSection.appendChild(picker);
}

// ── Core flow ──────────────────────────────────────────────────────────────
function resolveTeam(apiTeam) {
  state.team = {
    id:       apiTeam.idTeam,
    name:     apiTeam.strTeam,
    league:   apiTeam.strLeague ?? null,
    leagueId: apiTeam.idLeague ?? null,
  };
  fetchDashboard();
}

async function handleTeamSubmit(e) {
  e.preventDefault();
  const query = el.teamInput.value.trim();
  if (!query) return;

  document.getElementById("teamPicker")?.remove();
  el.selectorError.classList.add("hidden");
  showLoading();

  try {
    const teams = await searchTeam(query);

    if (teams.length === 0) {
      showSelector("No team found. Try a different name.");
      return;
    }

    if (teams.length === 1) {
      resolveTeam(teams[0]);
      return;
    }

    showSelector();
    showTeamPicker(teams);
  } catch (err) {
    console.error(err);
    showGlobalError("Couldn't reach the server. Check your connection and try again.");
  }
}

// ── Init ───────────────────────────────────────────────────────────────────
function init() {
  el.selectorForm.addEventListener("submit", handleTeamSubmit);

  const resetToSelector = () => {
    clearTeam();
    state.team = null;
    state.data = { nextGame: null, lastResult: null, standings: null };
    el.teamInput.value = "";
    showSelector();
  };

  el.changeTeamBtn.addEventListener("click", resetToSelector);
  el.errorChangeTeamBtn.addEventListener("click", resetToSelector);

  el.retryBtn.addEventListener("click", () => {
    if (state.team) fetchDashboard();
  });

  // Boot: skip the selector if a team was saved last time
  const saved = loadTeam();
  if (saved?.id) {
    state.team = saved;
    fetchDashboard();
  } else {
    showSelector();
  }
}

init();
