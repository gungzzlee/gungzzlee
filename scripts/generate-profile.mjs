#!/usr/bin/env node
/**
 * Real-Time GitHub Profile SVG Generator (Technical Monograph / Carbon & Vermilion)
 *
 * Fetches live data for @gungzzlee directly from GitHub's GraphQL API (when GITHUB_TOKEN
 * is present, e.g. in GitHub Actions) with an automatic REST API + public contributions
 * fallback for local runs.
 *
 * Generates dark & light theme SVG plates in assets/generated/:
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
  JavaScript: '#E2B93B',
  Go: '#00ADD8',
  Java: '#B07219',
  PHP: '#6E77B8',
  Rust: '#DEA584',
  'C++': '#F34B7D',
  C: '#6E7681',
  'C#': '#178600',
  Kotlin: '#A97BFF',
  Swift: '#F05138',
  HTML: '#E34C26',
  CSS: '#6E5494',
  SCSS: '#C6538C',
  Vue: '#41B883',
  Blade: '#F7523F',
  Shell: '#56D364',
  'Jupyter Notebook': '#DA5B0B',
  Dockerfile: '#4B636E',
  R: '#198CE7',
  MATLAB: '#E16737',
  Ruby: '#A32123',
  SQL: '#E38C00',
  CMake: '#DA3434',
  Other: '#7D8590',
};

const THEMES = {
  dark: {
    canvasBg: '#0D1117',
    surfaceSubtle: '#131922',
    trackBg: '#1C232D',
    barMuted: '#3B4554',
    barRecent: '#8B949E',
    rule: '#262D37',
    ruleStrong: '#3B4451',
    ink: '#F0F3F6',
    inkSecondary: '#A2ACB9',
    inkMuted: '#848D97',
    accent: '#FF6B3D',
    accentSoft: '#3A211A',
    active: '#3FB950',
  },
  light: {
    canvasBg: '#FFFFFF',
    surfaceSubtle: '#F6F8FA',
    trackBg: '#EAEFF4',
    barMuted: '#CBD3DC',
    barRecent: '#59636E',
    rule: '#D8DEE4',
    ruleStrong: '#9CA6B2',
    ink: '#111418',
    inkSecondary: '#424A53',
    inkMuted: '#59636E',
    accent: '#C93B0B',
    accentSoft: '#FCEBE5',
    active: '#1A7F37',
  },
};

const FONT_SANS = `-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif`;
const FONT_MONO = `'SFMono-Regular', ui-monospace, Consolas, 'Liberation Mono', Menlo, monospace`;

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

function wrapLines(str = '', maxChars = 44, maxLines = 2) {
  const clean = String(str || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }

  if (lines.length < maxLines && current) {
    const usedWords = lines.join(' ').split(' ').filter(Boolean).length;
    const remaining = words.slice(usedWords).join(' ');
    lines.push(remaining.length > maxChars ? truncate(remaining, maxChars) : remaining);
  } else if (lines.length === maxLines && words.length > lines.join(' ').split(' ').length) {
    lines[maxLines - 1] = truncate(lines[maxLines - 1], maxChars);
  }

  return lines.slice(0, maxLines);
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
  if (clean.length <= 24) return clean;
  const parts = clean.split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) {
    const compact = `${parts[0]}, ${parts[parts.length - 1]}`;
    if (compact.length <= 24) return compact;
  }
  return truncate(clean, 24);
}

function formatLangDisplay(name = '') {
  if (name === 'Jupyter Notebook') return 'Jupyter';
  return truncate(name, 14);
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

  const langBytes = new Map();
  const topForLangs = TOKEN ? ownedRepos.slice(0, 15) : ownedRepos.slice(0, 8);
  let rateLimited = false;
  for (const repo of topForLangs) {
    if (!rateLimited) {
      try {
        const data = await fetchJson(repo.languages_url);
        for (const [name, size] of Object.entries(data)) {
          const prev = langBytes.get(name) || { name, size: 0, color: LANG_COLORS[name] || LANG_COLORS.Other };
          prev.size += Number(size) || 0;
          langBytes.set(name, prev);
        }
        continue;
      } catch (err) {
        if (String(err.message).includes('HTTP 403')) rateLimited = true;
      }
    }
    if (repo.language) {
      const prev = langBytes.get(repo.language) || {
        name: repo.language,
        size: 0,
        color: LANG_COLORS[repo.language] || LANG_COLORS.Other,
      };
      prev.size += Math.max(1, repo.size || 10) * 1024;
      langBytes.set(repo.language, prev);
    }
  }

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
  const specRows = [
    { key: 'BASE', value: formatLocation(data.location) },
    { key: 'DEGREE', value: 'B.Sc. Informatics Eng.' },
    { key: 'PORTFOLIO', value: 'gungzzleefy.com' },
    { key: 'THESIS', value: 'SIBI Sign Language CV', mark: true },
  ];

  const ledgerItems = [
    { val: formatNumber(data.publicRepos), label: 'Public Repos' },
    { val: formatNumber(data.totalContributions), label: 'Contributions (1Y)' },
    { val: formatNumber(data.totalStars), label: 'Stars' },
    { val: formatNumber(data.activeDays), label: 'Active Days' },
  ];

  let ledgerCursorX = 32;
  const ledgerSvg = ledgerItems
    .map((item, idx) => {
      const valStr = String(item.val);
      const valW = valStr.length * 7.6;
      const lblW = item.label.length * 6.5;
      const itemX = ledgerCursorX;
      const sepX = itemX + valW + 6 + lblW + 18;
      ledgerCursorX = sepX + 18;
      return `
  <g transform="translate(${itemX}, 168)">
    <text x="0" y="0" class="mono" font-size="12" font-weight="700" fill="${t.ink}">${esc(valStr)}<tspan class="sans" font-size="11.5" font-weight="400" fill="${t.inkMuted}" dx="6">${esc(item.label)}</tspan></text>
  </g>${
    idx < ledgerItems.length - 1
      ? `<line x1="${sepX.toFixed(1)}" y1="154" x2="${sepX.toFixed(1)}" y2="174" stroke="${t.rule}" stroke-width="1"/>`
      : ''
  }`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="190" viewBox="0 0 900 190" fill="none" role="img" aria-label="Agung Kurniawan — Backend Engineer and AI Systems">
  <title>Agung Kurniawan — Engineering Specification</title>
  <defs>
    <style>
      .sans { font-family: ${FONT_SANS}; }
      .mono { font-family: ${FONT_MONO}; font-variant-numeric: tabular-nums; }
    </style>
  </defs>

  <rect x="0.5" y="0.5" width="899" height="189" rx="3" fill="${t.canvasBg}" stroke="${t.rule}" stroke-width="1"/>

  <!-- Primary Identity Column -->
  <text x="32" y="56" class="sans" font-size="35" font-weight="800" letter-spacing="-0.9" fill="${t.ink}">Agung Kurniawan<tspan class="mono" font-size="13.5" font-weight="500" letter-spacing="0" fill="${t.inkMuted}" dx="14">@${esc(data.login)}</tspan></text>
  <text x="32" y="84" class="sans" font-size="14" font-weight="600" fill="${t.inkSecondary}">Backend Engineer <tspan fill="${t.accent}">·</tspan> Computer Vision <tspan fill="${t.accent}">·</tspan> IoT &amp; Mobile</text>
  <text x="32" y="109" class="sans" font-size="12.5" fill="${t.inkMuted}">Architecting coupled software and hardware systems — from coffee greenhouse</text>
  <text x="32" y="127" class="sans" font-size="12.5" fill="${t.inkMuted}">telemetry &amp; CNN diagnostics to real-time sign language recognition.</text>

  <!-- Vertical Hairline -->
  <line x1="588" y1="22" x2="588" y2="128" stroke="${t.rule}" stroke-width="1"/>

  <!-- Right Spec Ledger -->
  ${specRows
    .map((row, idx) => {
      const y = 40 + idx * 24;
      return `
  <g transform="translate(614, ${y})">
    <text x="0" y="0" class="mono" font-size="10" font-weight="600" letter-spacing="0.8" fill="${t.inkMuted}">${esc(row.key)}</text>
    ${row.mark ? `<rect x="246" y="-8" width="6" height="6" rx="1" fill="${t.accent}"/>` : ''}
    <text x="${row.mark ? '240' : '254'}" y="0" text-anchor="end" class="sans" font-size="12" font-weight="${row.mark ? '600' : '500'}" fill="${t.ink}">${esc(row.value)}</text>
  </g>`;
    })
    .join('')}

  <!-- Bottom Telemetry Strip -->
  <line x1="32" y1="145" x2="868" y2="145" stroke="${t.rule}" stroke-width="1"/>
  ${ledgerSvg}
  <rect x="862" y="160" width="6" height="6" rx="1" fill="${t.active}"/>
  <text x="854" y="168" text-anchor="end" class="mono" font-size="10.5" fill="${t.inkMuted}">SYNC ${esc(ts.short)}</text>
</svg>`;
}

function renderStatsDashboardSvg(data, mode, ts) {
  const t = THEMES[mode];

  // Weekly Bar Histogram Geometry
  const series = data.weeklySeries.slice(-16);
  const rawMax = Math.max(4, ...series.map((s) => s.total));
  const niceMax = Math.ceil(rawMax / 4) * 4;
  let peakIndex = 0;
  for (let i = 0; i < series.length; i++) {
    if (series[i].total >= series[peakIndex].total) peakIndex = i;
  }

  const plotX = 62;
  const plotY = 166;
  const plotW = 454;
  const plotH = 92;
  const slotW = plotW / series.length;
  const barW = 19;

  // Month tick deduplication
  const xLabels = [];
  let prevLabel = '';
  let lastLabelX = -100;
  series.forEach((s, i) => {
    const cx = plotX + i * slotW + slotW / 2;
    if (s.label && s.label !== prevLabel && cx - lastLabelX >= 48) {
      xLabels.push({ x: cx, text: s.label });
      prevLabel = s.label;
      lastLabelX = cx;
    }
  });

  const barsSvg = series
    .map((s, i) => {
      const bx = plotX + i * slotW + (slotW - barW) / 2;
      const ratio = s.total / niceMax;
      const h = s.total > 0 ? Math.max(4, ratio * plotH) : 2;
      const by = plotY + plotH - h;
      const isPeak = i === peakIndex && s.total > 0;
      const isLast = i === series.length - 1 && s.total > 0;
      const fill = s.total === 0 ? t.rule : isPeak ? t.accent : isLast ? t.barRecent : t.barMuted;
      return `
    <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW}" height="${h.toFixed(1)}" rx="1" fill="${fill}"/>${
        isPeak
          ? `<text x="${(bx + barW / 2).toFixed(1)}" y="${(by - 6).toFixed(1)}" text-anchor="middle" class="mono" font-size="9.5" font-weight="700" fill="${t.accent}">${s.total}</text>`
          : ''
      }`;
    })
    .join('');

  // Top Summary Columns (Asymmetric 3-column readout, no cards)
  const summaryCols = [
    {
      x: 32,
      val: formatNumber(data.totalContributions),
      unit: 'contributions (1y)',
      sub: `${formatNumber(data.last30Days)} in last 30d · ${data.activeDays} active days`,
      accent: true,
    },
    {
      x: 364,
      val: `${data.currentStreak}d`,
      unit: 'current streak',
      sub: `Longest run: ${data.longestStreak} days`,
      accent: false,
    },
    {
      x: 616,
      val: formatNumber(data.publicRepos),
      unit: 'public repos',
      sub: `${formatNumber(data.totalStars)} star${data.totalStars === 1 ? '' : 's'} · ${formatNumber(data.totalForks)} fork${data.totalForks === 1 ? '' : 's'} · ${formatNumber(data.followers)} follower${data.followers === 1 ? '' : 's'}`,
      accent: false,
    },
  ];

  // Ranked Language Table
  const langs = data.languages.items.slice(0, 6);
  const langTrackW = 128;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="304" viewBox="0 0 900 304" fill="none" role="img" aria-label="GitHub Activity and Language Breakdown for ${esc(data.login)}">
  <title>GitHub Activity &amp; Languages — @${esc(data.login)}</title>
  <defs>
    <style>
      .sans { font-family: ${FONT_SANS}; }
      .mono { font-family: ${FONT_MONO}; font-variant-numeric: tabular-nums; }
    </style>
  </defs>

  <rect x="0.5" y="0.5" width="899" height="303" rx="3" fill="${t.canvasBg}" stroke="${t.rule}" stroke-width="1"/>

  <!-- Section Header -->
  <text x="32" y="28" class="sans" font-size="13.5" font-weight="700" fill="${t.ink}">Activity &amp; Language Breakdown</text>
  <text x="868" y="28" text-anchor="end" class="mono" font-size="10.5" fill="${t.inkMuted}">SNAPSHOT · ${esc(ts.full)}</text>
  <line x1="32" y1="42" x2="868" y2="42" stroke="${t.rule}" stroke-width="1"/>

  <!-- Top Summary Strip -->
  ${summaryCols
    .map((col, idx) => {
      const valStr = String(col.val);
      const divider =
        idx > 0
          ? `<line x1="${col.x - 24}" y1="54" x2="${col.x - 24}" y2="98" stroke="${t.rule}" stroke-width="1"/>`
          : '';
      return `${divider}
  <g transform="translate(${col.x}, 76)">
    <text x="0" y="0" class="mono" font-size="24" font-weight="700" fill="${col.accent ? t.accent : t.ink}">${esc(valStr)}<tspan class="sans" font-size="12" font-weight="500" fill="${t.inkSecondary}" dx="8" dy="-2">${esc(col.unit)}</tspan></text>
    <text x="0" y="19" class="sans" font-size="11.5" fill="${t.inkMuted}">${esc(col.sub)}</text>
  </g>`;
    })
    .join('')}

  <line x1="32" y1="112" x2="868" y2="112" stroke="${t.rule}" stroke-width="1"/>

  <!-- Left: 16-Week Bar Histogram -->
  <text x="32" y="138" class="sans" font-size="12.5" font-weight="600" fill="${t.ink}">Weekly Output <tspan font-weight="400" fill="${t.inkMuted}">(16 weeks)</tspan></text>
  <text x="516" y="138" text-anchor="end" class="mono" font-size="10.5" fill="${t.inkMuted}">PEAK ${esc(formatNumber(series[peakIndex]?.total || 0))}/WK</text>

  ${[0, 0.5, 1]
    .map((ratio) => {
      const y = plotY + plotH - ratio * plotH;
      const val = Math.round(niceMax * ratio);
      const isBase = ratio === 0;
      return `
  <line x1="${plotX}" y1="${y.toFixed(1)}" x2="${plotX + plotW}" y2="${y.toFixed(1)}" stroke="${isBase ? t.ruleStrong : t.rule}" stroke-width="1"/>
  <text x="${plotX - 10}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" class="mono" font-size="9.5" fill="${t.inkMuted}">${val}</text>`;
    })
    .join('')}

  ${barsSvg}

  ${xLabels
    .map(
      (lbl) =>
        `<text x="${lbl.x.toFixed(1)}" y="${plotY + plotH + 18}" text-anchor="middle" class="mono" font-size="9.5" fill="${t.inkMuted}">${esc(lbl.text)}</text>`
    )
    .join('')}

  <!-- Vertical Split -->
  <line x1="544" y1="124" x2="544" y2="282" stroke="${t.rule}" stroke-width="1"/>

  <!-- Right: Ranked Language Table -->
  <text x="570" y="138" class="sans" font-size="12.5" font-weight="600" fill="${t.ink}">Codebase Share</text>
  <text x="868" y="138" text-anchor="end" class="mono" font-size="10.5" fill="${t.inkMuted}">${data.languages.totalCount} DETECTED</text>

  <g transform="translate(570, 162)">
    ${langs
      .map((item, idx) => {
        const y = idx * 21;
        const fillW = Math.max(3, (item.pct / 100) * langTrackW);
        return `
    <g transform="translate(0, ${y})">
      <rect x="0" y="-7.5" width="7" height="7" rx="1" fill="${esc(item.color)}"/>
      <text x="14" y="-1" class="sans" font-size="11.5" font-weight="600" fill="${t.ink}">${esc(formatLangDisplay(item.name))}</text>
      <rect x="116" y="-6.5" width="${langTrackW}" height="5" rx="1" fill="${t.trackBg}"/>
      <rect x="116" y="-6.5" width="${fillW.toFixed(1)}" height="5" rx="1" fill="${esc(item.color)}"/>
      <text x="298" y="-1" text-anchor="end" class="mono" font-size="11" fill="${t.inkSecondary}">${item.pct.toFixed(1)}%</text>
    </g>`;
      })
      .join('')}
  </g>
</svg>`;
}

function renderReposSpotlightSvg(data, mode) {
  const t = THEMES[mode];
  const repos = data.featuredRepos.slice(0, 4);

  const rowH = 62;
  const startY = 70;
  const totalH = startY + repos.length * rowH + 4;

  const xCols = {
    repo: 16,
    desc: 332,
    lang: 688,
    status: 836,
  };

  const rowsSvg = repos
    .map((repo, idx) => {
      const y = startY + idx * rowH;
      const langName = repo.primaryLanguage?.name || 'Repository';
      const langDisplay = formatLangDisplay(langName);
      const langColor = repo.primaryLanguage?.color || LANG_COLORS[langName] || LANG_COLORS.Other;
      const statusText = repo.isPinned ? 'PINNED' : formatRelativeTime(repo.pushedAt);
      const isFresh = repo.isPinned || statusText === 'Today' || /^\d+d ago$/.test(statusText);
      const rawDesc = repo.description || `Active ${langName} engineering repository on GitHub.`;
      const descLines = wrapLines(rawDesc, 52, 2);
      const metricsStr = `${formatNumber(repo.stargazerCount)} star${repo.stargazerCount === 1 ? '' : 's'} · ${formatNumber(repo.forkCount)} fork${repo.forkCount === 1 ? '' : 's'}`;

      return `
  <g transform="translate(32, ${y})">
    <rect x="0" y="13" width="8" height="8" rx="1" fill="${esc(langColor)}"/>
    <text x="${xCols.repo}" y="21" class="sans" font-size="12.5" font-weight="700" fill="${t.ink}">${esc(truncate(repo.name, 45))}</text>
    <text x="${xCols.repo}" y="39" class="mono" font-size="10.5" fill="${t.inkMuted}">${esc(metricsStr)}</text>

    ${descLines
      .map(
        (line, li) =>
          `<text x="${xCols.desc}" y="${descLines.length === 1 ? 30 : 22 + li * 16}" class="sans" font-size="11.5" fill="${t.inkSecondary}">${esc(line)}</text>`
      )
      .join('')}

    <text x="${xCols.lang}" y="29" class="sans" font-size="11.5" font-weight="500" fill="${t.ink}">${esc(langDisplay)}</text>
    <text x="${xCols.status}" y="29" text-anchor="end" class="mono" font-size="11" font-weight="${isFresh ? '600' : '400'}" fill="${isFresh ? t.accent : t.inkMuted}">${esc(statusText)}</text>
  </g>${
    idx < repos.length - 1
      ? `<line x1="32" y1="${y + rowH}" x2="868" y2="${y + rowH}" stroke="${t.rule}" stroke-width="1"/>`
      : ''
  }`;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${totalH}" viewBox="0 0 900 ${totalH}" fill="none" role="img" aria-label="Selected Repositories for ${esc(data.login)}">
  <title>Selected Repositories — @${esc(data.login)}</title>
  <defs>
    <style>
      .sans { font-family: ${FONT_SANS}; }
      .mono { font-family: ${FONT_MONO}; font-variant-numeric: tabular-nums; }
    </style>
  </defs>

  <rect x="0.5" y="0.5" width="899" height="${totalH - 1}" rx="3" fill="${t.canvasBg}" stroke="${t.rule}" stroke-width="1"/>

  <!-- Header -->
  <text x="32" y="28" class="sans" font-size="13.5" font-weight="700" fill="${t.ink}">Selected Repositories</text>
  <text x="868" y="28" text-anchor="end" class="mono" font-size="10.5" fill="${t.inkMuted}">github.com/${esc(data.login)}</text>
  <line x1="32" y1="42" x2="868" y2="42" stroke="${t.rule}" stroke-width="1"/>

  <!-- Column Headers -->
  <text x="48" y="60" class="mono" font-size="9.5" font-weight="600" letter-spacing="0.8" fill="${t.inkMuted}">REPOSITORY</text>
  <text x="364" y="60" class="mono" font-size="9.5" font-weight="600" letter-spacing="0.8" fill="${t.inkMuted}">SUMMARY</text>
  <text x="720" y="60" class="mono" font-size="9.5" font-weight="600" letter-spacing="0.8" fill="${t.inkMuted}">LANGUAGE</text>
  <text x="868" y="60" text-anchor="end" class="mono" font-size="9.5" font-weight="600" letter-spacing="0.8" fill="${t.inkMuted}">STATUS</text>
  <line x1="32" y1="69" x2="868" y2="69" stroke="${t.ruleStrong}" stroke-width="1"/>

  ${rowsSvg}
</svg>`;
}

function renderFooterSvg(mode, ts) {
  const t = THEMES[mode];

  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="44" viewBox="0 0 900 44" fill="none" role="img" aria-label="Agung Kurniawan Profile Colophon">
  <defs>
    <style>
      .mono { font-family: ${FONT_MONO}; font-variant-numeric: tabular-nums; }
    </style>
  </defs>

  <rect x="0.5" y="0.5" width="899" height="43" rx="3" fill="${t.canvasBg}" stroke="${t.rule}" stroke-width="1"/>
  <rect x="32" y="19" width="6" height="6" rx="1" fill="${t.accent}"/>
  <text x="46" y="26" class="mono" font-size="10.5" fill="${t.inkSecondary}">8.2192° S, 114.3691° E · Banyuwangi, East Java</text>
  <text x="868" y="26" text-anchor="end" class="mono" font-size="10.5" fill="${t.inkMuted}">@gungzzlee · Auto-synced ${esc(ts.short)}</text>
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

export {
  getWibTimestamp,
  renderFooterSvg,
  renderHeroSvg,
  renderReposSpotlightSvg,
  renderStatsDashboardSvg,
};

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));

if (isDirectRun) {
  main().catch((err) => {
    console.error('Failed to generate profile SVGs:', err);
    process.exit(1);
  });
}
