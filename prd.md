# Game Day Dashboard — Product Requirements Document

**Version:** 1.0
**Owner:** Roshan
**Status:** Draft
**Type:** Personal learning project (web app)

---

## 1. Overview

Game Day Dashboard is a single-page web app that lets a user pick a sports team and instantly see everything that matters for following them: their next game, their last result, and their current standing — all on one clean, ad-free page worth bookmarking.

The goal is a focused glance, not a sprawling sports portal. Open the page, see the three things you actually care about, close it.

---

## 2. Goals & Non-Goals

### Goals
- Show a team's next fixture, last result, and league position at a glance.
- Work entirely in the browser — no backend, no build step required to start.
- Remember the user's chosen team so the dashboard loads instantly on return visits.
- Teach the full client-side API workflow: fetch, parse JSON, handle loading and error states, shape messy data into clean UI.

### Non-Goals (for v1)
- No user accounts or authentication.
- No live play-by-play or real-time score push.
- No multi-sport support beyond the one API's coverage.
- No betting odds, news feeds, or social features.

---

## 3. Target User

A single person (you) who follows one or two teams and wants a faster, cleaner way to check on them than opening a cluttered sports site. Also serves as a portfolio piece demonstrating API integration skills.

---

## 4. Data Source

**TheSportsDB** API is the recommended starting point — its free tier requires no API key for basic endpoints, removing signup friction.

Key endpoints to explore:
- Team search by name (resolve a team name to a team ID).
- Next events for a team ID.
- Last events for a team ID.
- League table / standings for a league ID and season.

Note: free-tier endpoints can be rate-limited and occasionally lack data for smaller leagues. The app must degrade gracefully when a field is missing.

---

## 5. Features

### 5.1 Core (v1 — build first)

1. **Team selector**
   - A text input or dropdown to choose a team.
   - On submit, resolve the team name to a team ID via the search endpoint.
   - Handle the "no team found" and "multiple matches" cases.

2. **Next game card**
   - Opponent name, date and time, home/away indicator, venue if available.
   - If no upcoming game is scheduled, show a friendly "No games scheduled" state.

3. **Last result card**
   - Opponent, final score, win/loss/draw indicator, date.
   - Color or label the result (e.g., a subtle green/red/grey marker).

4. **Standings card**
   - The team's current position, points, and record within its league table.
   - Optionally show the rows immediately above and below for context.

5. **Loading & error states**
   - A visible loading indicator while fetching.
   - A clear, non-technical error message if a request fails.

6. **Persistence**
   - Save the selected team to `localStorage`.
   - On next visit, auto-load that team's dashboard without re-selecting.

### 5.2 Stretch (v2 — if you have time)

1. **Countdown timer** to the next game (days/hours/minutes), updating live.
2. **Multiple teams** — track two or three, switch between them with tabs.
3. **Recent form** — a small W/L/D string for the last five games.
4. **Refresh button** to re-fetch on demand.
5. **Theme** — team colors applied to the dashboard accent.

---

## 6. User Flow

1. User opens the app.
2. If a saved team exists in `localStorage`, fetch and render its dashboard immediately. Otherwise show the team selector.
3. User enters a team name and submits.
4. App resolves the name to a team ID, then fetches next event, last event, and standings (in parallel).
5. App renders three cards. Errors or missing data show graceful fallbacks.
6. Selected team is saved for next time.

---

## 7. Technical Notes

- **Stack:** Plain HTML, CSS, and JavaScript is enough; no framework required. Use `fetch()` with `async/await`.
- **Parallel fetches:** Use `Promise.all()` for the three data calls once the team ID is known.
- **State:** Keep it simple — a single object holding the current team and its fetched data.
- **Storage:** `localStorage` only; no cookies, no backend.
- **Resilience:** Treat every API field as potentially missing. Default to "—" or a fallback string rather than letting `undefined` reach the DOM.
- **Deployment:** Static host (GitHub Pages, Netlify, Vercel) since there's no server component.

---

## 8. Success Criteria

- A user can go from opening the app to seeing a full dashboard for their team in under five seconds on a return visit.
- The app never shows a raw error or blank screen — every failure has a readable fallback.
- The code clearly separates fetching, data-shaping, and rendering, so it's easy to extend with stretch features.

---

## 9. Build Order (suggested for a ~2-hour first session)

1. Static layout with three placeholder cards and a team input.
2. Wire up team search → team ID.
3. Fetch and render the next game card.
4. Add last result and standings cards.
5. Add loading and error states.
6. Add `localStorage` persistence.
7. Polish styling, then deploy.