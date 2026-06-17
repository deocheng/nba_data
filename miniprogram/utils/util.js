// utils/util.js - Common utilities

/**
 * Format number with commas: 1234567 -> "1,234,567"
 */
const formatNumber = (num) => {
  if (num === null || num === undefined) return '-';
  return Number(num).toLocaleString('en-US');
};

/**
 * Format percentage: 0.345 -> "34.5%"
 */
const formatPercent = (value, decimals = 1) => {
  if (value === null || value === undefined) return '-';
  return (value * 100).toFixed(decimals) + '%';
};

/**
 * Format score: "123-115" style
 */
const formatScore = (home, away) => {
  return `${away}-${home}`;
};

/**
 * Format date from ISO string
 */
const formatDate = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const month = d.getMonth() + 1;
  const day = d.getDate();
  return `${month}/${day}`;
};

/**
 * Format game time (quarter + clock)
 */
const formatGameTime = (quarter, clock) => {
  const qMap = { 1: 'Q1', 2: 'Q2', 3: 'Q3', 4: 'Q4' };
  const q = qMap[quarter] || `OT${quarter - 4}`;
  return `${q} ${clock || ''}`;
};

/**
 * Win rate bar width
 */
const winRateWidth = (winPct) => {
  return Math.max(Math.round((winPct || 0) * 100), 2) + '%';
};

/**
 * Truncate text
 */
const truncate = (str, maxLen = 10) => {
  if (!str) return '';
  return str.length > maxLen ? str.slice(0, maxLen) + '...' : str;
};

/**
 * Debounce function
 */
const debounce = (fn, delay = 300) => {
  let timer = null;
  return function (...args) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
};

/**
 * Team name to abbreviation mapping (30 teams)
 */
const TEAM_ABBR = {
  'Atlanta Hawks': 'ATL', 'Boston Celtics': 'BOS', 'Brooklyn Nets': 'BRK',
  'Charlotte Hornets': 'CHO', 'Chicago Bulls': 'CHI', 'Cleveland Cavaliers': 'CLE',
  'Dallas Mavericks': 'DAL', 'Denver Nuggets': 'DEN', 'Detroit Pistons': 'DET',
  'Golden State Warriors': 'GSW', 'Houston Rockets': 'HOU', 'Indiana Pacers': 'IND',
  'Los Angeles Clippers': 'LAC', 'Los Angeles Lakers': 'LAL', 'Memphis Grizzlies': 'MEM',
  'Miami Heat': 'MIA', 'Milwaukee Bucks': 'MIL', 'Minnesota Timberwolves': 'MIN',
  'New Orleans Pelicans': 'NOP', 'New York Knicks': 'NYK', 'Oklahoma City Thunder': 'OKC',
  'Orlando Magic': 'ORL', 'Philadelphia 76ers': 'PHI', 'Phoenix Suns': 'PHO',
  'Portland Trail Blazers': 'POR', 'Sacramento Kings': 'SAC', 'San Antonio Spurs': 'SAS',
  'Toronto Raptors': 'TOR', 'Utah Jazz': 'UTA', 'Washington Wizards': 'WAS',
};

/**
 * Abbreviation to team name (reverse)
 */
const ABBR_TEAM = Object.fromEntries(
  Object.entries(TEAM_ABBR).map(([k, v]) => [v, k])
);

/**
 * Conference classification
 */
const EAST_TEAMS = ['ATL', 'BOS', 'BRK', 'CHO', 'CHI', 'CLE', 'DET', 'IND', 'MIA', 'MIL', 'NYK', 'ORL', 'PHI', 'TOR', 'WAS'];
const WEST_TEAMS = ['DAL', 'DEN', 'GSW', 'HOU', 'LAC', 'LAL', 'MEM', 'MIN', 'NOP', 'OKC', 'PHO', 'POR', 'SAC', 'SAS', 'UTA'];

const getConference = (abbr) => {
  if (EAST_TEAMS.includes(abbr)) return 'East';
  if (WEST_TEAMS.includes(abbr)) return 'West';
  return 'Unknown';
};

module.exports = {
  formatNumber,
  formatPercent,
  formatScore,
  formatDate,
  formatGameTime,
  winRateWidth,
  truncate,
  debounce,
  TEAM_ABBR,
  ABBR_TEAM,
  EAST_TEAMS,
  WEST_TEAMS,
  getConference,
};
