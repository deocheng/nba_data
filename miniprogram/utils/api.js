// utils/api.js - Unified API request wrapper for NBA Data Mini Program
const app = getApp();

// Cache configuration
const CACHE_PREFIX = 'nba_cache_';
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes default

/**
 * Unified request method with caching, error handling, and retry
 * @param {Object} options - Request options
 * @param {string} options.url - API path (relative to apiBase)
 * @param {string} [options.method='GET'] - HTTP method
 * @param {Object} [options.data] - Request body
 * @param {boolean} [options.cache=false] - Enable response caching
 * @param {number} [options.cacheDuration] - Cache duration in ms
 * @param {number} [options.retry=1] - Retry count on failure
 * @param {boolean} [options.silent=false] - Suppress error toast
 * @returns {Promise<any>} - Response data
 */
const request = (options) => {
  const {
    url,
    method = 'GET',
    data = {},
    cache = false,
    cacheDuration = CACHE_DURATION,
    retry = 1,
    silent = false,
  } = options;

  // Check cache first
  if (cache && method === 'GET') {
    const cached = getCache(url);
    if (cached !== null) {
      return Promise.resolve(cached);
    }
  }

  const apiBase = app.globalData.apiBase;
  const fullUrl = url.startsWith('http') ? url : `${apiBase}${url}`;

  return new Promise((resolve, reject) => {
    wx.request({
      url: fullUrl,
      method,
      data,
      header: {
        'Content-Type': 'application/json',
        'X-Platform': 'miniprogram',
      },
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          const responseData = res.data;
          // Support unified API format: { code, message, data }
          const result = responseData.code !== undefined
            ? (responseData.code === 200 ? responseData.data : null)
            : responseData;

          if (result !== null) {
            // Cache successful GET responses
            if (cache && method === 'GET') {
              setCache(url, result, cacheDuration);
            }
            resolve(result);
          } else {
            const error = responseData.message || 'Request failed';
            if (!silent) {
              showToast(error, 'none');
            }
            reject({ code: responseData.code, message: error });
          }
        } else if (res.statusCode === 401) {
          // Unauthorized - could trigger login flow
          showToast('Please log in again', 'none');
          reject({ code: 401, message: 'Unauthorized' });
        } else {
          const errorMsg = `Server error (${res.statusCode})`;
          if (!silent) showToast(errorMsg, 'none');
          reject({ code: res.statusCode, message: errorMsg });
        }
      },
      fail: (err) => {
        // Retry on network failure
        if (retry > 0) {
          setTimeout(() => {
            request({ ...options, retry: retry - 1 })
              .then(resolve)
              .catch(reject);
          }, 1000);
        } else {
          if (!silent) showToast('Network error, please try again', 'none');
          reject({ code: -1, message: 'Network error', detail: err });
        }
      },
    });
  });
};

// Cache helpers
const getCache = (key) => {
  try {
    const cached = wx.getStorageSync(CACHE_PREFIX + key);
    if (cached && cached.expireAt > Date.now()) {
      return cached.data;
    }
    // Clean expired cache
    if (cached) wx.removeStorageSync(CACHE_PREFIX + key);
  } catch (e) { /* ignore */ }
  return null;
};

const setCache = (key, data, duration) => {
  try {
    wx.setStorageSync(CACHE_PREFIX + key, {
      data,
      expireAt: Date.now() + duration,
    });
  } catch (e) { /* ignore */ }
};

const clearCache = () => {
  try {
    const res = wx.getStorageInfoSync();
    res.keys.forEach((key) => {
      if (key.startsWith(CACHE_PREFIX)) {
        wx.removeStorageSync(key);
      }
    });
  } catch (e) { /* ignore */ }
};

// Toast helper
const showToast = (title, icon = 'none', duration = 2000) => {
  wx.showToast({ title, icon, duration });
};

// ========== Dashboard API ==========

const getDashboardKPI = (season) =>
  request({ url: `/api/dashboard/kpi${season ? '?season=' + season : ''}`, cache: true, cacheDuration: 10 * 60 * 1000 });

const getDashboardStandings = (season) =>
  request({ url: `/api/dashboard/standings${season ? '?season=' + season : ''}`, cache: true, cacheDuration: 10 * 60 * 1000 });

const getDashboardScorers = (season) =>
  request({ url: `/api/dashboard/scorers${season ? '?season=' + season : ''}`, cache: true, cacheDuration: 10 * 60 * 1000 });

const getDashboardTrend = () =>
  request({ url: '/api/dashboard/trend', cache: true, cacheDuration: 30 * 60 * 1000 });

const getDashboardEfficiency = () =>
  request({ url: '/api/dashboard/efficiency', cache: true, cacheDuration: 10 * 60 * 1000 });

// ========== Games API ==========

const getSeasonData = () =>
  request({ url: '/api/season_data', cache: true, cacheDuration: 60 * 60 * 1000 });

const getGameSummary = (gameId) =>
  request({ url: `/api/games/${gameId}/summary`, cache: true });

const getGamePBP = (gameId) =>
  request({ url: `/api/games/${gameId}/pbp` });

const getEventData = () =>
  request({ url: '/api/event_data', cache: true, cacheDuration: 60 * 60 * 1000 });

// ========== Players API ==========

const getPlayerShots = (playerName) =>
  request({ url: `/api/players/${encodeURIComponent(playerName)}/shots` });

// ========== Health Check ==========

const healthCheck = () =>
  request({ url: '/api/health', silent: true, cache: false });

module.exports = {
  request,
  clearCache,
  showToast,
  // Dashboard
  getDashboardKPI,
  getDashboardStandings,
  getDashboardScorers,
  getDashboardTrend,
  getDashboardEfficiency,
  // Games
  getSeasonData,
  getGameSummary,
  getGamePBP,
  getEventData,
  // Players
  getPlayerShots,
  // Health
  healthCheck,
};
