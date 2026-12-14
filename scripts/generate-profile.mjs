#!/usr/bin/env node
/**
 * Real-Time GitHub Profile SVG Generator (Deep Ocean Engineering Theme)
 *
 * Fetches live data for @gungzzlee directly from GitHub's GraphQL API (when GITHUB_TOKEN
 * is present, e.g. in GitHub Actions) with an automatic REST API + public contributions
 * fallback for local runs.
 *
 * Generates dark & light theme SVG cards in assets/generated/:
 *  - hero-dark.svg / hero-light.svg
 *  - stats-dashboard-dark.svg / stats-dashboard-light.svg
 *  - repos-spotlight-dark.svg / repos-spotlight-light.svg
 *  - footer-dark.svg / footer-light.svg
 */

import fs from 'node:fs/promises';
import path from 'node:path';

const USERNAME = process.env.GITHUB_USERNAME || 'gungzzlee';
const TOKEN = process.env.GITHUB_TOKEN || '';
const OUT_DIR = path.resolve(process.cwd(), 'assets', 'generated');

const LANG_COLORS = {
  Dart: '#00B4AB',
  Python: '#3572A5',
  TypeScript: '#3178C6',
  JavaScript: '#F1E05A',
  Go: '#00ADD8',
  Java: '#B07219',
  PHP: '#4F5D95',
  Rust: '#DEA584',
  'C++': '#F34B7D',
  C: '#555555',
  'C#': '#178600',
  Kotlin: '#A97BFF',
  Swift: '#F05138',
  HTML: '#E34C26',
  CSS: '#563D7C',
  SCSS: '#C6538C',
  Vue: '#41B883',
  Blade: '#F7523F',
  Shell: '#89E051',
  'Jupyter Notebook': '#DA5B0B',
  Dockerfile: '#384D54',
  R: '#198CE7',
  MATLAB: '#E16737',
  Ruby: '#701516',
  SQL: '#E38C00',
  CMake: '#DA3434',
  Other: '#64748B',
};

const THEMES = {
  dark: {
    bgTop: '#0E1B27',
    bgBottom: '#0A121A',
    cardBg: '#0E1924',
    subCardBg: '#122230',
    subCardHover: '#16293B',
    dockBg: 'rgba(10, 18, 26, 0.72)',
    pillBg: '#102434',
    pillBorder: '#1E3C54',
    border: '#1C3144',
    divider: '#172A3B',
    gridDot: '#26445E',
    gridLine: '#1A3044',
    textPrimary: '#F0F6FC',
    textSecondary: '#94AEC4',
    textMuted: '#648199',
    accent: '#38BDF8',
    accentSoft: '#0EA5E9',
    accentGlow: '#38BDF8',
    live: '#34D399',
    streak: '#FB7185',
    star: '#FBBF24',
    wave1: '#152C3F',
    wave2: '#1C3B52',
    barTrack: '#182C3E',
    badgeText: '#7DD3FC',
  },
  light: {
    bgTop: '#F8FBFE',
    bgBottom: '#EEF5FB',
    cardBg: '#FFFFFF',
    subCardBg: '#F4F9FD',
    subCardHover: '#EAF3FA',
    dockBg: 'rgba(255, 255, 255, 0.85)',
    pillBg: '#E8F4FD',
    pillBorder: '#BFE0F7',
    border: '#D0E2F0',
    divider: '#E1EDF6',
    gridDot: '#BDD6E8',
    gridLine: '#DCEAF4',
    textPrimary: '#0F2027',
    textSecondary: '#3B596E',
    textMuted: '#68859A',
    accent: '#0284C7',
    accentSoft: '#0EA5E9',
    accentGlow: '#38BDF8',
    live: '#059669',
    streak: '#E11D48',
    star: '#D97706',
    wave1: '#DCEEFB',
    wave2: '#CBE4F7',
    barTrack: '#E2EFF8',
    badgeText: '#0369A1',
  },
};

const FONT_SANS = `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif`;
const FONT_MONO = `'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace`;

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncate(str = '', max = 50) {
  const clean = String(str || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, max - 1);
  const lastSpace = slice.lastIndexOf(' ');
  return (lastSpace > max * 0.6 ? slice.slice(0, lastSpace) : slice).trimEnd() + '…';
}

function formatNumber(n) {
  const num = Number(n) || 0;
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 10000) return `${(num / 1000).toFixed(1)}k`;
  return num.toLocaleString('en-US');
}

function formatRelativeTime(isoDate) {
  if (!isoDate) return 'Active';
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (diffMs < 0) return 'Today';
  const days = Math.floor(diffMs / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return '1d ago';
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  const years = Math.floor(months / 12);
  return `${years}y ago`;
}

function formatLocation(loc = '') {
  const clean = String(loc || '').trim();
  if (!clean) return 'Banyuwangi, ID';
  if (clean.length <= 22) return clean;
  const parts = clean.split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 3) {
    const compact = `${parts[0]}, ${parts[parts.length - 1]}`;
    if (compact.length <= 24) return compact;
  }
  return truncate(clean, 22);
}

function formatLangDisplay(name = '') {
  if (name === 'Jupyter Notebook') return 'Jupyter';
  return truncate(name, 13);
}

function getWibTimestamp(now = new Date()) {
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dd = String(wib.getUTCDate()).padStart(2, '0');
  const mmm = months[wib.getUTCMonth()];
  const yyyy = wib.getUTCFullYear();
  const hh = String(wib.getUTCHours()).padStart(2, '0');
  const mm = String(wib.getUTCMinutes()).padStart(2, '0');
  return {
    full: `${dd} ${mmm} ${yyyy} · ${hh}:${mm} WIB`,
    short: `${dd} ${mmm} · ${hh}:${mm} WIB`,
    year: yyyy,
  };
}

function computeStreaks(days) {
  if (!Array.isArray(days) || days.length === 0) {
    return { currentStreak: 0, longestStreak: 0, last30Days: 0, activeDays: 0 };
  }

  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  let longest = 0;
  let running = 0;
  let activeDays = 0;

  for (const d of sorted) {
    if (d.count > 0) {
      running++;
      activeDays++;
      if (running > longest) longest = running;
    } else {
      running = 0;
    }
  }

  // Current streak: allow today to be 0 if user hasn't committed yet today
  let current = 0;
  let idx = sorted.length - 1;
  if (idx >= 0 && sorted[idx].count === 0) {
    idx -= 1;
  }
  while (idx >= 0 && sorted[idx].count > 0) {
    current++;
    idx--;
  }

  const last30 = sorted.slice(-30).reduce((acc, d) => acc + d.count, 0);

  return {
    currentStreak: current,
    longestStreak: longest,
    last30Days: last30,
    activeDays,
  };
}

function buildWeeklySeries(days, numWeeks = 16) {
  if (!Array.isArray(days) || days.length === 0) {
    return Array.from({ length: numWeeks }, (_, i) => ({
      label: '',
      total: 0,
      index: i,
    }));
  }

  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const slice = sorted.slice(-(numWeeks * 7));
  const weeks = [];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  for (let i = 0; i < slice.length; i += 7) {
    const chunk = slice.slice(i, i + 7);
    const total = chunk.reduce((sum, d) => sum + d.count, 0);
    const firstDate = chunk[0]?.date || '';
    const mIdx = firstDate ? parseInt(firstDate.slice(5, 7), 10) - 1 : -1;
    const label = mIdx >= 0 ? months[mIdx] : '';
    weeks.push({ label, total, date: firstDate });
  }

  return weeks;
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': `gungzzlee-profile-telemetry-generator`,
      ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status} on ${url}: ${body.slice(0, 200)}`);
  }
  return res.json();
}

async function fetchViaGraphQL(username) {
  const query = `
    query($login: String!) {
      user(login: $login) {
        login
        name
        bio
        location
        createdAt
        followers { totalCount }
        following { totalCount }
        contributionsCollection {
          totalCommitContributions
          restrictedContributionsCount
          totalPullRequestContributions
          totalIssueContributions
          totalPullRequestReviewContributions
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }
        pinnedItems(first: 4, types: REPOSITORY) {
          nodes {
            ... on Repository {
              name
              description
              url
              stargazerCount
              forkCount
              pushedAt
              isArchived
              primaryLanguage { name color }
            }
          }
        }
        repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, orderBy: { field: PUSHED_AT, direction: DESC }) {
          totalCount
          nodes {
            name
            description
            url
            stargazerCount
            forkCount
            pushedAt
            isArchived
            primaryLanguage { name color }
            languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
              edges {
                size
                node { name color }
              }
            }
          }
        }
      }
    }
  `;

  const json = await fetchJson('https://api.github.com/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { login: username } }),
  });

  if (json.errors?.length) {
    throw new Error(`GraphQL error: ${json.errors.map((e) => e.message).join('; ')}`);
  }

  const u = json.data.user;
  const repos = (u.repositories.nodes || []).filter(Boolean);
  const totalStars = repos.reduce((s, r) => s + (r.stargazerCount || 0), 0);
  const totalForks = repos.reduce((s, r) => s + (r.forkCount || 0), 0);

  // Aggregate language bytes across owned non-fork repos
  const langBytes = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node?.name;
      if (!name) continue;
      const prev = langBytes.get(name) || { name, size: 0, color: edge.node.color || LANG_COLORS[name] || LANG_COLORS.Other };
      prev.size += edge.size || 0;
      langBytes.set(name, prev);
    }
  }

  const days = [];
  for (const w of u.contributionsCollection.contributionCalendar.weeks || []) {
    for (const d of w.contributionDays || []) {
      days.push({ date: d.date, count: d.contributionCount });
    }
  }

  const pinned = (u.pinnedItems?.nodes || []).filter((r) => r && r.name && r.name.toLowerCase() !== username.toLowerCase());
  const featuredRepos = pickFeaturedRepos(pinned, repos, username);

  const streaks = computeStreaks(days);
  const weeklySeries = buildWeeklySeries(days, 16);
  const cc = u.contributionsCollection;

  return {
    source: 'graphql',
    login: u.login,
    name: u.name || 'Agung Kurniawan',
    location: u.location || 'Banyuwangi, ID',
    createdYear: new Date(u.createdAt).getUTCFullYear(),
    followers: u.followers.totalCount,
    following: u.following.totalCount,
    publicRepos: u.repositories.totalCount,
    totalStars,
    totalForks,
    totalContributions: cc.contributionCalendar.totalContributions,
    commits: (cc.totalCommitContributions || 0) + (cc.restrictedContributionsCount || 0),
    prs: cc.totalPullRequestContributions || 0,
    issues: cc.totalIssueContributions || 0,
    reviews: cc.totalPullRequestReviewContributions || 0,
    ...streaks,
    weeklySeries,
    languages: finalizeLanguages(langBytes),
    featuredRepos,
  };
}

async function fetchViaREST(username) {
  const user = await fetchJson(`https://api.github.com/users/${encodeURIComponent(username)}`);
  const allRepos = await fetchJson(
    `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=pushed&type=owner`
  );

  const ownedRepos = allRepos.filter((r) => !r.fork);
  const totalStars = ownedRepos.reduce((s, r) => s + (r.stargazers_count || 0), 0);
  const totalForks = ownedRepos.reduce((s, r) => s + (r.forks_count || 0), 0);

  // Fetch exact language bytes for top 15 active repos (falls back to primary language counts)
  const langBytes = new Map();
  const topForLangs = ownedRepos.slice(0, 15);
  await Promise.all(
    topForLangs.map(async (repo) => {
      try {
        const data = await fetchJson(repo.languages_url);
        for (const [name, size] of Object.entries(data)) {
          const prev = langBytes.get(name) || { name, size: 0, color: LANG_COLORS[name] || LANG_COLORS.Other };
          prev.size += Number(size) || 0;
          langBytes.set(name, prev);
        }
      } catch {
        if (repo.language) {
          const prev = langBytes.get(repo.language) || {
            name: repo.language,
            size: 0,
            color: LANG_COLORS[repo.language] || LANG_COLORS.Other,
          };
          prev.size += 10000;
          langBytes.set(repo.language, prev);
        }
      }
    })
  );

  // Best-effort public GitHub contribution calendar for local runs without GITHUB_TOKEN
  let days = [];
  let totalContributions = 0;
  try {
    const contribRes = await fetch(`https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(username)}?y=last`, {
      headers: { 'User-Agent': 'gungzzlee-profile-telemetry-generator' },
    });
    if (contribRes.ok) {
      const contribJson = await contribRes.json();
      days = (contribJson.contributions || []).map((c) => ({
        date: c.date,
        count: Number(c.count) || 0,
      }));
      totalContributions =
        typeof contribJson.total?.lastYear === 'number'
          ? contribJson.total.lastYear
          : days.reduce((s, d) => s + d.count, 0);
    }
  } catch {
    // Fallback to recent public events if external calendar endpoint is unavailable
  }

  if (days.length === 0) {
    try {
      const events = await fetchJson(`https://api.github.com/users/${encodeURIComponent(username)}/events/public?per_page=100`);
      const byDay = new Map();
      const today = new Date();
      for (let i = 111; i >= 0; i--) {
        const d = new Date(today.getTime() - i * 86400000).toISOString().slice(0, 10);
        byDay.set(d, 0);
      }
      for (const ev of events) {
        const d = (ev.created_at || '').slice(0, 10);
        if (byDay.has(d)) {
          const inc = ev.type === 'PushEvent' ? Math.max(1, ev.payload?.size || ev.payload?.commits?.length || 1) : 1;
          byDay.set(d, byDay.get(d) + inc);
        }
      }
      days = [...byDay.entries()].map(([date, count]) => ({ date, count }));
      totalContributions = days.reduce((s, d) => s + d.count, 0);
    } catch {
      days = [];
    }
  }

  const normalizedRepos = ownedRepos.map((r) => ({
    name: r.name,
    description: r.description,
    url: r.html_url,
    stargazerCount: r.stargazers_count || 0,
    forkCount: r.forks_count || 0,
    pushedAt: r.pushed_at,
    isArchived: Boolean(r.archived),
    primaryLanguage: r.language ? { name: r.language, color: LANG_COLORS[r.language] || LANG_COLORS.Other } : null,
  }));

  const featuredRepos = pickFeaturedRepos([], normalizedRepos, username);
  const streaks = computeStreaks(days);
  const weeklySeries = buildWeeklySeries(days, 16);

  return {
    source: 'rest',
    login: user.login,
    name: user.name || 'Agung Kurniawan',
    location: user.location || 'Banyuwangi, ID',
    createdYear: new Date(user.created_at).getUTCFullYear(),
    followers: user.followers || 0,
    following: user.following || 0,
    publicRepos: user.public_repos || ownedRepos.length,
    totalStars,
    totalForks,
    totalContributions,
    commits: totalContributions,
    prs: 0,
    issues: 0,
    reviews: 0,
    ...streaks,
    weeklySeries,
    languages: finalizeLanguages(langBytes),
    featuredRepos,
  };
}

function finalizeLanguages(langBytes) {
  const entries = [...langBytes.values()].filter((l) => l.size > 0).sort((a, b) => b.size - a.size);
  const totalBytes = entries.reduce((sum, l) => sum + l.size, 0);
  if (totalBytes === 0) {
    return {
      totalCount: 0,
      items: [{ name: 'No data yet', pct: 100, color: LANG_COLORS.Other }],
    };
  }

  const top = entries.slice(0, 5);
  const restSize = entries.slice(5).reduce((sum, l) => sum + l.size, 0);
  if (restSize > 0) {
    top.push({ name: 'Other', size: restSize, color: LANG_COLORS.Other });
  }

  const items = top.map((l) => ({
    name: l.name,
    color: l.color || LANG_COLORS[l.name] || LANG_COLORS.Other,
    pct: Math.max(0.1, (l.size / totalBytes) * 100),
  }));

  return {
    totalCount: entries.length,
    items,
  };
}

function pickFeaturedRepos(pinned, allRepos, username) {
  const seen = new Set();
  const result = [];

  for (const r of pinned) {
    if (!r || !r.name || seen.has(r.name)) continue;
    seen.add(r.name);
    result.push({ ...r, isPinned: true });
  }

  const candidates = allRepos
    .filter((r) => r && r.name && !seen.has(r.name) && r.name.toLowerCase() !== username.toLowerCase() && !r.isArchived)
    .sort((a, b) => {
      // Score blends stars, having a description, and recency
      const score = (repo) => {
        const starScore = (repo.stargazerCount || 0) * 15 + (repo.forkCount || 0) * 8;
        const descScore = repo.description ? 12 : 0;
        const ageDays = Math.max(1, (Date.now() - new Date(repo.pushedAt || 0).getTime()) / 86400000);
        const recencyScore = Math.max(0, 30 - Math.log2(ageDays) * 4);
        return starScore + descScore + recencyScore;
      };
      return score(b) - score(a);
    });

  for (const r of candidates) {
    if (result.length >= 4) break;
    seen.add(r.name);
    result.push({ ...r, isPinned: false });
  }

  return result.slice(0, 4);
}

/* =========================== SVG RENDERERS =========================== */

function renderHeroSvg(data, mode, ts) {
  const t = THEMES[mode];
  const uid = `hero-${mode}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="236" viewBox="0 0 900 236" fill="none" role="img" aria-label="Agung Kurniawan — Backend Engineer and AI Systems">
  <title>Agung Kurniawan — Deep Ocean Engineering Profile</title>
  <defs>
    <linearGradient id="${uid}-bg" x1="0" y1="0" x2="900" y2="236" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.bgTop}"/>
      <stop offset="100%" stop-color="${t.bgBottom}"/>
    </linearGradient>
    <radialGradient id="${uid}-glow" cx="0.82" cy="0.18" r="0.55">
      <stop offset="0%" stop-color="${t.accentGlow}" stop-opacity="${mode === 'dark' ? '0.18' : '0.14'}"/>
      <stop offset="100%" stop-color="${t.accentGlow}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${uid}-topline" x1="0" y1="0" x2="900" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.accent}" stop-opacity="0.1"/>
      <stop offset="35%" stop-color="${t.accent}" stop-opacity="0.9"/>
      <stop offset="70%" stop-color="${t.live}" stop-opacity="0.7"/>
      <stop offset="100%" stop-color="${t.accent}" stop-opacity="0.1"/>
    </linearGradient>
    <pattern id="${uid}-dots" x="0" y="0" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1" fill="${t.gridDot}" opacity="${mode === 'dark' ? '0.32' : '0.42'}"/>
    </pattern>
    <clipPath id="${uid}-clip">
      <rect x="1" y="1" width="898" height="234" rx="15"/>
    </clipPath>
    <style>
      .sans { font-family: ${FONT_SANS}; }
      .mono { font-family: ${FONT_MONO}; }
      @keyframes pulseDot {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.45; }
      }
      @keyframes pulseRing {
        0% { r: 4; opacity: 0.7; }
        100% { r: 10; opacity: 0; }
      }
      .live-dot { animation: pulseDot 2.4s ease-in-out infinite; }
      .live-ring { animation: pulseRing 2.4s ease-out infinite; }
    </style>
  </defs>

  <g clip-path="url(#${uid}-clip)">
    <!-- Base Surface -->
    <rect x="0" y="0" width="900" height="236" fill="url(#${uid}-bg)"/>
    <rect x="0" y="0" width="900" height="236" fill="url(#${uid}-dots)"/>
    <rect x="0" y="0" width="900" height="236" fill="url(#${uid}-glow)"/>

    <!-- Layered Deep Ocean Contour Waves -->
    <path d="M0 176 C160 144, 300 206, 480 174 C640 146, 760 192, 900 164 L900 236 L0 236 Z" fill="${t.wave1}" opacity="${mode === 'dark' ? '0.45' : '0.55'}"/>
    <path d="M0 198 C190 174, 340 222, 540 194 C710 170, 810 206, 900 188 L900 236 L0 236 Z" fill="${t.wave2}" opacity="${mode === 'dark' ? '0.52' : '0.62'}"/>
    <path d="M0 176 C160 144, 300 206, 480 174 C640 146, 760 192, 900 164" stroke="${t.accent}" stroke-width="1" stroke-opacity="${mode === 'dark' ? '0.28' : '0.32'}" fill="none"/>

    <!-- Top Accent Highlight -->
    <rect x="0" y="0" width="900" height="2.5" fill="url(#${uid}-topline)"/>

    <!-- Top Row: Domain Tag + Live Telemetry Pill -->
    <text x="38" y="42" class="mono" font-size="11" font-weight="600" letter-spacing="1.8" fill="${t.accent}">BACKEND ARCHITECTURE  ·  AI &amp; ML  ·  IOT SYSTEMS</text>

    <g transform="translate(636, 22)">
      <rect x="0" y="0" width="226" height="28" rx="14" fill="${t.pillBg}" stroke="${t.pillBorder}" stroke-width="1"/>
      <circle cx="18" cy="14" r="4" fill="${t.live}" class="live-ring"/>
      <circle cx="18" cy="14" r="3.8" fill="${t.live}" class="live-dot"/>
      <text x="30" y="18" class="mono" font-size="10.5" font-weight="600" fill="${t.textPrimary}">LIVE TELEMETRY · @${esc(data.login)}</text>
    </g>

    <!-- Primary Identity -->
    <text x="38" y="95" class="sans" font-size="38" font-weight="800" letter-spacing="-0.8" fill="${t.textPrimary}">Agung Kurniawan</text>
    <rect x="38" y="106" width="56" height="3" rx="1.5" fill="${t.accent}"/>

    <text x="38" y="132" class="sans" font-size="15" font-weight="600" fill="${t.textSecondary}">Backend Engineer  ·  AI Learner  ·  Mechanical Engineering Enthusiast</text>
    <text x="38" y="155" class="sans" font-size="13" font-weight="400" fill="${t.textMuted}">Bridging scalable backend architectures, computer vision, mobile apps, and IoT into unified ecosystems.</text>

    <!-- Bottom Live Telemetry Dock -->
    <g transform="translate(38, 178)">
      <rect x="0" y="0" width="824" height="36" rx="9" fill="${t.dockBg}" stroke="${t.border}" stroke-width="1"/>

      <!-- Item 1: Location -->
      <g transform="translate(16, 11)">
        <path d="M7 1.5C4.51 1.5 2.5 3.51 2.5 6c0 3.38 4.5 7.5 4.5 7.5s4.5-4.12 4.5-7.5c0-2.49-2.01-4.5-4.5-4.5zm0 6.1a1.6 1.6 0 1 1 0-3.2 1.6 1.6 0 0 1 0 3.2z" fill="${t.accent}"/>
        <text x="20" y="11" class="sans" font-size="12" font-weight="500" fill="${t.textSecondary}">${esc(formatLocation(data.location))}</text>
      </g>

      <line x1="198" y1="8" x2="198" y2="28" stroke="${t.divider}" stroke-width="1"/>

      <!-- Item 2: Repos -->
      <g transform="translate(214, 11)">
        <path d="M2 2.5A1.5 1.5 0 0 1 3.5 1h7A1.5 1.5 0 0 1 12 2.5v10a.5.5 0 0 1-.8.4L7 9.75 2.8 12.9a.5.5 0 0 1-.8-.4v-10z" fill="${t.accent}"/>
        <text x="20" y="11" class="mono" font-size="12" font-weight="700" fill="${t.textPrimary}">${esc(formatNumber(data.publicRepos))}</text>
        <text x="${24 + String(formatNumber(data.publicRepos)).length * 7.5}" y="11" class="sans" font-size="12" fill="${t.textMuted}">Repos</text>
      </g>

      <line x1="334" y1="8" x2="334" y2="28" stroke="${t.divider}" stroke-width="1"/>

      <!-- Item 3: Stars -->
      <g transform="translate(350, 11)">
        <path d="M7 1l1.85 3.75 4.15.6-3 2.92.71 4.13L7 10.45 3.29 12.4 4 8.27 1 5.35l4.15-.6L7 1z" fill="${t.star}"/>
        <text x="20" y="11" class="mono" font-size="12" font-weight="700" fill="${t.textPrimary}">${esc(formatNumber(data.totalStars))}</text>
        <text x="${24 + String(formatNumber(data.totalStars)).length * 7.5}" y="11" class="sans" font-size="12" fill="${t.textMuted}">Stars</text>
      </g>

      <line x1="464" y1="8" x2="464" y2="28" stroke="${t.divider}" stroke-width="1"/>

      <!-- Item 4: Yearly Contributions -->
      <g transform="translate(480, 11)">
        <path d="M1 8h2.5l1.8-5 2.7 8 1.8-4.5H13" stroke="${t.live}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <text x="20" y="11" class="mono" font-size="12" font-weight="700" fill="${t.textPrimary}">${esc(formatNumber(data.totalContributions))}</text>
        <text x="${24 + String(formatNumber(data.totalContributions)).length * 7.5}" y="11" class="sans" font-size="12" fill="${t.textMuted}">Contributions (1Y)</text>
      </g>

      <!-- Right: Sync Timestamp -->
      <text x="808" y="22" text-anchor="end" class="mono" font-size="10.5" fill="${t.textMuted}">SYNC · ${esc(ts.short)}</text>
    </g>
  </g>

  <!-- Crisp Outer Border -->
  <rect x="0.75" y="0.75" width="898.5" height="234.5" rx="15.25" stroke="${t.border}" stroke-width="1.5"/>
</svg>`;
}

function buildSmoothAreaPath(series, x0, y0, width, height) {
  const n = series.length;
  if (n < 2) {
    return { linePath: '', areaPath: '', points: [], maxVal: 1, peakIndex: 0 };
  }

  const maxVal = Math.max(4, ...series.map((s) => s.total));
  // Round ceiling nicely for grid labels
  const niceMax = Math.ceil(maxVal / 4) * 4;
  const stepX = width / (n - 1);

  let peakIndex = 0;
  const points = series.map((s, i) => {
    if (s.total >= series[peakIndex].total) peakIndex = i;
    const x = x0 + i * stepX;
    const ratio = s.total / niceMax;
    const y = y0 + height - ratio * height;
    return { x, y, total: s.total, label: s.label };
  });

  // Catmull-Rom / smooth cubic Bezier segments clamped vertically inside chart bounds
  let linePath = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const clampY = (val) => Math.max(y0, Math.min(y0 + height, val));
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);

    linePath += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }

  const baseY = (y0 + height).toFixed(1);
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baseY} L ${points[0].x.toFixed(1)} ${baseY} Z`;

  return { linePath, areaPath, points, maxVal: niceMax, peakIndex };
}

function renderStatsDashboardSvg(data, mode, ts) {
  const t = THEMES[mode];
  const uid = `stats-${mode}`;

  // Build weekly activity graph geometry
  const chartX = 64;
  const chartY = 200;
  const chartW = 428;
  const chartH = 82;
  const chart = buildSmoothAreaPath(data.weeklySeries, chartX, chartY, chartW, chartH);
  const peakPoint = chart.points[chart.peakIndex] || { x: chartX, y: chartY + chartH, total: 0 };
  const lastPoint = chart.points[chart.points.length - 1] || peakPoint;

  // X-axis sparse month labels (only when month changes, spaced nicely)
  const xLabels = [];
  let prevLabel = '';
  let lastLabelX = -100;
  for (const pt of chart.points) {
    if (pt.label && pt.label !== prevLabel && pt.x - lastLabelX >= 48) {
      xLabels.push({ x: pt.x, text: pt.label });
      prevLabel = pt.label;
      lastLabelX = pt.x;
    }
  }

  // Build language stacked bar segments
  const barW = 310;
  let cursorX = 0;
  const langBars = data.languages.items.map((item, idx) => {
    const isLast = idx === data.languages.items.length - 1;
    const segW = isLast ? Math.max(0, barW - cursorX) : Math.max(4, (item.pct / 100) * barW);
    const x = cursorX;
    cursorX += segW;
    return { ...item, x, w: segW };
  });

  // KPI definitions
  const kpis = [
    {
      label: 'CONTRIBUTIONS (1Y)',
      value: formatNumber(data.totalContributions),
      sub: `${formatNumber(data.last30Days)} in last 30 days`,
      color: t.accent,
      icon: `<path d="M1 8h2.6l1.7-5 2.7 8 1.8-4.5H13" stroke="${t.accent}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
    },
    {
      label: 'CURRENT STREAK',
      value: `${data.currentStreak}d`,
      sub: `Best streak: ${data.longestStreak} days`,
      color: t.streak,
      icon: `<path d="M7.5 1.2c.4 2.1-1.3 3.2-1.3 5 0 1 .7 1.7 1.6 1.7 1.1 0 1.8-1 1.6-2.3 1.7 1.2 2.6 2.8 2.6 4.7a5 5 0 1 1-10 0c0-2.6 1.7-4.8 3.6-6.2.1 1 .5 1.5 1 1.5-.3-1.4-.1-3 .9-4.4z" fill="${t.streak}"/>`,
    },
    {
      label: 'STARS & COMMUNITY',
      value: formatNumber(data.totalStars),
      sub: `${formatNumber(data.totalForks)} forks · ${formatNumber(data.followers)} followers`,
      color: t.star,
      icon: `<path d="M7 1l1.85 3.75 4.15.6-3 2.92.71 4.13L7 10.45 3.29 12.4 4 8.27 1 5.35l4.15-.6L7 1z" fill="${t.star}"/>`,
    },
    {
      label: 'PUBLIC REPOSITORIES',
      value: formatNumber(data.publicRepos),
      sub: `${data.activeDays} active days · Since ${data.createdYear}`,
      color: t.live,
      icon: `<path d="M2.5 2A1.5 1.5 0 0 1 4 .5h6A1.5 1.5 0 0 1 11.5 2v10.5a.5.5 0 0 1-.8.4L7 10.1 3.3 12.9a.5.5 0 0 1-.8-.4V2z" fill="${t.live}"/>`,
    },
  ];

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="338" viewBox="0 0 900 338" fill="none" role="img" aria-label="Real-time GitHub Telemetry Dashboard for ${esc(data.login)}">
  <title>GitHub Real-Time Telemetry — @${esc(data.login)}</title>
  <defs>
    <linearGradient id="${uid}-bg" x1="0" y1="0" x2="900" y2="338" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.bgTop}"/>
      <stop offset="100%" stop-color="${t.bgBottom}"/>
    </linearGradient>
    <linearGradient id="${uid}-area" x1="0" y1="${chartY}" x2="0" y2="${chartY + chartH}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.accent}" stop-opacity="${mode === 'dark' ? '0.34' : '0.26'}"/>
      <stop offset="100%" stop-color="${t.accent}" stop-opacity="0.01"/>
    </linearGradient>
    <clipPath id="${uid}-langbar">
      <rect x="0" y="0" width="${barW}" height="10" rx="5"/>
    </clipPath>
    <style>
      .sans { font-family: ${FONT_SANS}; }
      .mono { font-family: ${FONT_MONO}; }
      @keyframes livePulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.4; }
      }
      .pulse { animation: livePulse 2.4s ease-in-out infinite; }
    </style>
  </defs>

  <!-- Outer Card -->
  <rect x="0.75" y="0.75" width="898.5" height="336.5" rx="15.25" fill="url(#${uid}-bg)" stroke="${t.border}" stroke-width="1.5"/>

  <!-- Header Bar -->
  <g transform="translate(28, 22)">
    <rect x="0" y="1" width="10" height="10" rx="2.5" fill="${t.accent}"/>
    <text x="18" y="10" class="mono" font-size="11.5" font-weight="700" letter-spacing="1.4" fill="${t.textPrimary}">GITHUB TELEMETRY DASHBOARD</text>
  </g>
  <g transform="translate(872, 32)">
    <circle cx="${-(('SYNCED · ' + ts.full).length * 6.5 + 12).toFixed(0)}" cy="-4" r="3.5" fill="${t.live}" class="pulse"/>
    <text x="0" y="0" text-anchor="end" class="mono" font-size="10.5" fill="${t.textMuted}">SYNCED · ${esc(ts.full)}</text>
  </g>
  <line x1="28" y1="46" x2="872" y2="46" stroke="${t.divider}" stroke-width="1"/>

  <!-- Row 1: 4 KPI Tiles -->
  ${kpis
    .map((kpi, idx) => {
      const tileW = 200.5;
      const gap = 14;
      const x = 28 + idx * (tileW + gap);
      return `
  <g transform="translate(${x.toFixed(1)}, 60)">
    <rect x="0" y="0" width="${tileW}" height="78" rx="11" fill="${t.subCardBg}" stroke="${t.border}" stroke-width="1"/>
    <g transform="translate(14, 13)">${kpi.icon}</g>
    <text x="34" y="24" class="mono" font-size="9.5" font-weight="600" letter-spacing="0.8" fill="${t.textMuted}">${esc(kpi.label)}</text>
    <text x="14" y="52" class="mono" font-size="23" font-weight="700" fill="${t.textPrimary}">${esc(kpi.value)}</text>
    <text x="14" y="68" class="sans" font-size="11" fill="${t.textSecondary}">${esc(kpi.sub)}</text>
  </g>`;
    })
    .join('')}

  <!-- Row 2 Left: Contribution Velocity Chart (16 Weeks) -->
  <g>
    <rect x="28" y="152" width="484" height="162" rx="11" fill="${t.subCardBg}" stroke="${t.border}" stroke-width="1"/>
    <text x="44" y="176" class="mono" font-size="10.5" font-weight="700" letter-spacing="1.1" fill="${t.textPrimary}">CONTRIBUTION VELOCITY (16 WEEKS)</text>
    <text x="496" y="176" text-anchor="end" class="mono" font-size="10.5" fill="${t.accent}">Peak: ${esc(formatNumber(peakPoint.total))}/wk</text>

    <!-- Horizontal Gridlines & Y Labels -->
    ${[0, 0.5, 1]
      .map((ratio) => {
        const y = chartY + chartH - ratio * chartH;
        const val = Math.round(chart.maxVal * ratio);
        return `
    <line x1="${chartX}" y1="${y.toFixed(1)}" x2="${chartX + chartW}" y2="${y.toFixed(1)}" stroke="${t.gridLine}" stroke-width="1" stroke-dasharray="${ratio === 0 ? 'none' : '3 3'}"/>
    <text x="${chartX - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" class="mono" font-size="9.5" fill="${t.textMuted}">${val}</text>`;
      })
      .join('')}

    <!-- Smooth Area & Line -->
    <path d="${chart.areaPath}" fill="url(#${uid}-area)"/>
    <path d="${chart.linePath}" stroke="${t.accent}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>

    <!-- Peak Highlight & Latest Point -->
    <circle cx="${peakPoint.x.toFixed(1)}" cy="${peakPoint.y.toFixed(1)}" r="4.5" fill="${t.subCardBg}" stroke="${t.accent}" stroke-width="2"/>
    <circle cx="${lastPoint.x.toFixed(1)}" cy="${lastPoint.y.toFixed(1)}" r="3.5" fill="${t.live}"/>

    <!-- X Axis Month Labels -->
    ${xLabels
      .map(
        (lbl) =>
          `<text x="${lbl.x.toFixed(1)}" y="${chartY + chartH + 18}" text-anchor="middle" class="mono" font-size="9.5" fill="${t.textMuted}">${esc(lbl.text)}</text>`
      )
      .join('')}
  </g>

  <!-- Row 2 Right: Language Telemetry -->
  <g transform="translate(526, 152)">
    <rect x="0" y="0" width="346" height="162" rx="11" fill="${t.subCardBg}" stroke="${t.border}" stroke-width="1"/>
    <text x="18" y="24" class="mono" font-size="10.5" font-weight="700" letter-spacing="1.1" fill="${t.textPrimary}">LANGUAGE TELEMETRY</text>
    <text x="328" y="24" text-anchor="end" class="mono" font-size="10.5" fill="${t.textMuted}">${data.languages.totalCount} detected</text>

    <!-- Stacked Segmented Bar -->
    <g transform="translate(18, 40)">
      <rect x="0" y="0" width="${barW}" height="10" rx="5" fill="${t.barTrack}"/>
      <g clip-path="url(#${uid}-langbar)">
        ${langBars
          .map(
            (seg) =>
              `<rect x="${seg.x.toFixed(2)}" y="0" width="${(seg.w + 0.6).toFixed(2)}" height="10" fill="${esc(seg.color)}"/>`
          )
          .join('')}
      </g>
    </g>

    <!-- 2-Column Legend -->
    <g transform="translate(18, 72)">
      ${data.languages.items
        .slice(0, 6)
        .map((item, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const lx = col * 162;
          const ly = row * 28;
          return `
      <g transform="translate(${lx}, ${ly})">
        <circle cx="5" cy="5" r="4.5" fill="${esc(item.color)}"/>
        <text x="16" y="9" class="sans" font-size="12" font-weight="600" fill="${t.textPrimary}">${esc(formatLangDisplay(item.name))}</text>
        <text x="148" y="9" text-anchor="end" class="mono" font-size="11" fill="${t.textSecondary}">${item.pct.toFixed(1)}%</text>
      </g>`;
        })
        .join('')}
    </g>
  </g>
</svg>`;
}

function renderReposSpotlightSvg(data, mode) {
  const t = THEMES[mode];
  const uid = `repos-${mode}`;
  const repos = data.featuredRepos.slice(0, 4);

  const cards = repos
    .map((repo, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cardW = 415;
      const cardH = 96;
      const x = 28 + col * (cardW + 14);
      const y = 60 + row * (cardH + 12);
      const langName = repo.primaryLanguage?.name || 'Repository';
      const langColor = repo.primaryLanguage?.color || LANG_COLORS[langName] || LANG_COLORS.Other;
      const badgeText = repo.isPinned ? 'PINNED' : formatRelativeTime(repo.pushedAt);
      const desc = repo.description
        ? truncate(repo.description, 60)
        : `Active ${langName} engineering repository on GitHub.`;

      return `
  <g transform="translate(${x}, ${y})">
    <rect x="0" y="0" width="${cardW}" height="${cardH}" rx="11" fill="${t.subCardBg}" stroke="${t.border}" stroke-width="1"/>
    <!-- Repo Icon + Name -->
    <g transform="translate(16, 15)">
      <path d="M2 2.5A1.5 1.5 0 0 1 3.5 1h7A1.5 1.5 0 0 1 12 2.5v10a.5.5 0 0 1-.8.4L7 9.75 2.8 12.9a.5.5 0 0 1-.8-.4v-10z" fill="${t.accent}"/>
      <text x="19" y="11" class="sans" font-size="13.5" font-weight="700" fill="${t.textPrimary}">${esc(truncate(repo.name, 30))}</text>
    </g>

    <!-- Status / Recency Pill -->
    <g transform="translate(${cardW - 86}, 13)">
      <rect x="0" y="0" width="70" height="20" rx="10" fill="${t.pillBg}" stroke="${t.pillBorder}" stroke-width="1"/>
      <text x="35" y="13.5" text-anchor="middle" class="mono" font-size="9.5" font-weight="600" fill="${t.badgeText}">${esc(badgeText)}</text>
    </g>

    <!-- Description -->
    <text x="16" y="51" class="sans" font-size="12" fill="${t.textSecondary}">${esc(desc)}</text>

    <!-- Meta Footer -->
    <g transform="translate(16, 73)">
      <circle cx="5" cy="4" r="4.5" fill="${esc(langColor)}"/>
      <text x="16" y="8" class="sans" font-size="11.5" font-weight="500" fill="${t.textPrimary}">${esc(truncate(langName, 16))}</text>

      <!-- Stars -->
      <g transform="translate(150, -3)">
        <path d="M6 1l1.55 3.14 3.45.5-2.5 2.44.59 3.44L6 8.88 2.91 10.52l.59-3.44L1 4.64l3.45-.5L6 1z" fill="${t.star}"/>
        <text x="16" y="10.5" class="mono" font-size="11" fill="${t.textSecondary}">${esc(formatNumber(repo.stargazerCount))}</text>
      </g>

      <!-- Forks -->
      <g transform="translate(214, -3)">
        <path d="M3.5 2.5a1.5 1.5 0 1 1 2 1.41V5.5c0 .55.45 1 1 1h2c.55 0 1-.45 1-1V3.91a1.5 1.5 0 1 1 1 0V5.5a2 2 0 0 1-2 2H8v1.59a1.5 1.5 0 1 1-1 0V7.5h-.5a2 2 0 0 1-2-2V3.91A1.5 1.5 0 0 1 3.5 2.5z" fill="${t.textMuted}"/>
        <text x="16" y="10.5" class="mono" font-size="11" fill="${t.textSecondary}">${esc(formatNumber(repo.forkCount))}</text>
      </g>
    </g>
  </g>`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="280" viewBox="0 0 900 280" fill="none" role="img" aria-label="Featured and Active Repositories for ${esc(data.login)}">
  <title>Active Repositories — @${esc(data.login)}</title>
  <defs>
    <linearGradient id="${uid}-bg" x1="0" y1="0" x2="900" y2="280" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.bgTop}"/>
      <stop offset="100%" stop-color="${t.bgBottom}"/>
    </linearGradient>
    <style>
      .sans { font-family: ${FONT_SANS}; }
      .mono { font-family: ${FONT_MONO}; }
    </style>
  </defs>

  <rect x="0.75" y="0.75" width="898.5" height="278.5" rx="15.25" fill="url(#${uid}-bg)" stroke="${t.border}" stroke-width="1.5"/>

  <!-- Header -->
  <g transform="translate(28, 22)">
    <rect x="0" y="1" width="10" height="10" rx="2.5" fill="${t.live}"/>
    <text x="18" y="10" class="mono" font-size="11.5" font-weight="700" letter-spacing="1.4" fill="${t.textPrimary}">FEATURED &amp; ACTIVE REPOSITORIES</text>
  </g>
  <text x="872" y="32" text-anchor="end" class="mono" font-size="10.5" fill="${t.textMuted}">LIVE REPO INDEX · github.com/${esc(data.login)}</text>
  <line x1="28" y1="46" x2="872" y2="46" stroke="${t.divider}" stroke-width="1"/>

  ${cards}
</svg>`;
}

function renderFooterSvg(mode, ts) {
  const t = THEMES[mode];
  const uid = `footer-${mode}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="74" viewBox="0 0 900 74" fill="none" role="img" aria-label="Deep Ocean Engineering Footer">
  <defs>
    <linearGradient id="${uid}-bg" x1="0" y1="0" x2="900" y2="74" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${t.bgTop}"/>
      <stop offset="100%" stop-color="${t.bgBottom}"/>
    </linearGradient>
    <clipPath id="${uid}-clip">
      <rect x="1" y="1" width="898" height="72" rx="13"/>
    </clipPath>
    <style>
      .mono { font-family: ${FONT_MONO}; }
    </style>
  </defs>

  <g clip-path="url(#${uid}-clip)">
    <rect x="0" y="0" width="900" height="74" fill="url(#${uid}-bg)"/>
    <path d="M0 44 C180 20, 360 64, 540 38 C700 18, 810 52, 900 32 L900 74 L0 74 Z" fill="${t.wave1}" opacity="${mode === 'dark' ? '0.45' : '0.55'}"/>
    <path d="M0 54 C210 38, 390 68, 600 48 C750 34, 830 58, 900 46 L900 74 L0 74 Z" fill="${t.wave2}" opacity="${mode === 'dark' ? '0.52' : '0.62'}"/>
    <path d="M0 44 C180 20, 360 64, 540 38 C700 18, 810 52, 900 32" stroke="${t.accent}" stroke-width="1" stroke-opacity="0.28" fill="none"/>

    <text x="450" y="41" text-anchor="middle" class="mono" font-size="11" font-weight="600" letter-spacing="1.6" fill="${t.textSecondary}">BUILT FOR SCALE  ·  REAL-TIME TELEMETRY  ·  © ${ts.year} AGUNG KURNIAWAN</text>
  </g>
  <rect x="0.75" y="0.75" width="898.5" height="72.5" rx="13.25" stroke="${t.border}" stroke-width="1.5"/>
</svg>`;
}

async function main() {
  console.log(`Fetching live GitHub data for @${USERNAME} (${TOKEN ? 'GraphQL API' : 'Public REST API'})...`);

  let data;
  if (TOKEN) {
    try {
      data = await fetchViaGraphQL(USERNAME);
    } catch (err) {
      console.warn(`GraphQL fetch failed (${err.message}); falling back to REST API...`);
      data = await fetchViaREST(USERNAME);
    }
  } else {
    data = await fetchViaREST(USERNAME);
  }

  const ts = getWibTimestamp(new Date());
  await fs.mkdir(OUT_DIR, { recursive: true });

  const outputs = [
    ['hero-dark.svg', renderHeroSvg(data, 'dark', ts)],
    ['hero-light.svg', renderHeroSvg(data, 'light', ts)],
    ['stats-dashboard-dark.svg', renderStatsDashboardSvg(data, 'dark', ts)],
    ['stats-dashboard-light.svg', renderStatsDashboardSvg(data, 'light', ts)],
    ['repos-spotlight-dark.svg', renderReposSpotlightSvg(data, 'dark')],
    ['repos-spotlight-light.svg', renderReposSpotlightSvg(data, 'light')],
    ['footer-dark.svg', renderFooterSvg('dark', ts)],
    ['footer-light.svg', renderFooterSvg('light', ts)],
  ];

  for (const [filename, content] of outputs) {
    await fs.writeFile(path.join(OUT_DIR, filename), content, 'utf8');
  }

  console.log(`Generated ${outputs.length} SVGs in ${OUT_DIR}`);
  console.log(
    JSON.stringify(
      {
        source: data.source,
        login: data.login,
        publicRepos: data.publicRepos,
        followers: data.followers,
        totalStars: data.totalStars,
        totalForks: data.totalForks,
        totalContributions: data.totalContributions,
        currentStreak: data.currentStreak,
        longestStreak: data.longestStreak,
        topLanguages: data.languages.items.map((l) => `${l.name} (${l.pct.toFixed(1)}%)`),
        featuredRepos: data.featuredRepos.map((r) => r.name),
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error('Failed to generate profile SVGs:', err);
  process.exit(1);
});
