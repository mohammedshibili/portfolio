/**
 * Privacy-first Time Lighting, Astronomical Sunrise/Sunset, Season & Weather Resolver
 * - Zero navigator.geolocation prompts
 * - Zero visitor IP lookup APIs
 * - Derives coarse regional centroid strictly from browser IANA timezone
 * - Computes exact local sunrise/sunset via solar geometry as an instant 0ms baseline
 * - Optionally refreshes regional Open-Meteo condition/sunrise/sunset cached in localStorage (45 min TTL)
 */

export type ThemePreference = 'ambient' | 'light' | 'dark';
export type LightingPhase = 'sunrise' | 'day' | 'sunset' | 'night';
export type WeatherCondition = 'clear' | 'sunny' | 'cloudy' | 'rain' | 'snow';
export type SeasonName = 'spring' | 'summer' | 'autumn' | 'winter';

export interface AmbientEnvironment {
  mode: ThemePreference;
  isDarkPalette: boolean;
  phase: LightingPhase;
  phaseProgress: number; // 0..1 within current phase
  weather: WeatherCondition;
  season: SeasonName;
  hemisphere: 'north' | 'south';
  timezone: string;
  sunriseHour: number;
  sunsetHour: number;
  source: 'solar-fallback' | 'cached-forecast' | 'dev-simulator';
}

export interface AmbientDevOverrides {
  phase?: LightingPhase | 'auto';
  weather?: WeatherCondition | 'auto';
  season?: SeasonName | 'auto';
}

export const THEME_STORAGE_KEY = 'theme';
export const WEATHER_CACHE_KEY = 'ambient_weather_cache_v1';
export const DEV_SIM_STORAGE_KEY = 'ambient_dev_sim_v1';
const CACHE_TTL_MS = 45 * 60 * 1000;

interface CachedWeatherRecord {
  tz: string;
  lat: number;
  lon: number;
  weather: WeatherCondition;
  sunriseIso?: string;
  sunsetIso?: string;
  fetchedAt: number;
}

const TIMEZONE_CENTROIDS: Record<string, [number, number]> = {
  'Asia/Dubai': [25.2, 55.3],
  'Asia/Muscat': [23.6, 58.4],
  'Asia/Riyadh': [24.7, 46.7],
  'Asia/Qatar': [25.3, 51.5],
  'Asia/Kuwait': [29.4, 47.98],
  'Asia/Bahrain': [26.2, 50.6],
  'Asia/Kolkata': [19.1, 72.9],
  'Asia/Calcutta': [19.1, 72.9],
  'Asia/Karachi': [24.9, 67.0],
  'Asia/Dhaka': [23.8, 90.4],
  'Asia/Colombo': [6.9, 79.9],
  'Asia/Singapore': [1.35, 103.8],
  'Asia/Kuala_Lumpur': [3.14, 101.7],
  'Asia/Bangkok': [13.75, 100.5],
  'Asia/Jakarta': [-6.2, 106.8],
  'Asia/Manila': [14.6, 121.0],
  'Asia/Hong_Kong': [22.3, 114.2],
  'Asia/Shanghai': [31.2, 121.5],
  'Asia/Taipei': [25.0, 121.5],
  'Asia/Seoul': [37.56, 127.0],
  'Asia/Tokyo': [35.68, 139.76],
  'Asia/Jerusalem': [31.77, 35.21],
  'Asia/Istanbul': [41.0, 28.98],
  'Europe/London': [51.5, -0.13],
  'Europe/Dublin': [53.35, -6.26],
  'Europe/Paris': [48.85, 2.35],
  'Europe/Berlin': [52.52, 13.4],
  'Europe/Amsterdam': [52.37, 4.9],
  'Europe/Brussels': [50.85, 4.35],
  'Europe/Zurich': [47.37, 8.54],
  'Europe/Madrid': [40.42, -3.7],
  'Europe/Lisbon': [38.72, -9.14],
  'Europe/Rome': [41.9, 12.5],
  'Europe/Vienna': [48.2, 16.37],
  'Europe/Stockholm': [59.33, 18.07],
  'Europe/Oslo': [59.91, 10.75],
  'Europe/Copenhagen': [55.68, 12.57],
  'Europe/Helsinki': [60.17, 24.94],
  'Europe/Warsaw': [52.23, 21.01],
  'Europe/Prague': [50.08, 14.44],
  'Europe/Athens': [37.98, 23.73],
  'Europe/Moscow': [55.75, 37.62],
  'Africa/Cairo': [30.04, 31.24],
  'Africa/Johannesburg': [-26.2, 28.04],
  'Africa/Lagos': [6.52, 3.38],
  'Africa/Nairobi': [-1.29, 36.82],
  'Africa/Casablanca': [33.57, -7.59],
  'America/New_York': [40.71, -74.01],
  'America/Toronto': [43.65, -79.38],
  'America/Chicago': [41.88, -87.63],
  'America/Denver': [39.74, -104.99],
  'America/Phoenix': [33.45, -112.07],
  'America/Los_Angeles': [34.05, -118.24],
  'America/Vancouver': [49.28, -123.12],
  'America/Anchorage': [61.22, -149.9],
  'Pacific/Honolulu': [21.31, -157.86],
  'America/Mexico_City': [19.43, -99.13],
  'America/Bogota': [4.71, -74.07],
  'America/Lima': [-12.05, -77.04],
  'America/Santiago': [-33.45, -70.67],
  'America/Sao_Paulo': [-23.55, -46.63],
  'America/Argentina/Buenos_Aires': [-34.6, -58.38],
  'Australia/Perth': [-31.95, 115.86],
  'Australia/Adelaide': [-34.93, 138.6],
  'Australia/Melbourne': [-37.81, 144.96],
  'Australia/Sydney': [-33.87, 151.21],
  'Australia/Brisbane': [-27.47, 153.03],
  'Pacific/Auckland': [-36.85, 174.76],
};

export function getTimezoneLocation(): { tz: string; lat: number; lon: number } {
  let tz = 'UTC';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    tz = 'UTC';
  }
  const exact = TIMEZONE_CENTROIDS[tz];
  if (exact) return { tz, lat: exact[0], lon: exact[1] };

  // Fallback rough centroid from UTC offset and continent prefix
  const offsetHours = -new Date().getTimezoneOffset() / 60;
  const estLon = Math.max(-180, Math.min(180, offsetHours * 15));
  let estLat = 34;
  if (tz.startsWith('Australia/') || tz.startsWith('Pacific/Auckland')) estLat = -32;
  else if (tz.startsWith('Europe/')) estLat = 49;
  else if (tz.startsWith('Africa/')) estLat = 6;
  else if (tz.startsWith('America/Argentina') || tz.startsWith('America/Sao') || tz.startsWith('America/Santiago')) estLat = -28;
  return { tz, lat: estLat, lon: estLon };
}

/**
 * Pure local astronomical equation computing approximate local sunrise/sunset hour (0..24)
 */
export function computeSolarWindowHours(date: Date, lat: number, lon: number): { sunrise: number; sunset: number } {
  const startOfYear = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.max(1, Math.min(366, Math.floor((date.getTime() - startOfYear.getTime()) / 86400000)));
  const rad = Math.PI / 180;
  const decl = -23.44 * Math.cos(((360 / 365) * (dayOfYear + 10)) * rad);
  const latRad = Math.max(-64, Math.min(64, lat)) * rad;
  const declRad = decl * rad;

  const cosOmega = Math.max(
    -0.96,
    Math.min(0.96, (Math.cos(90.833 * rad) - Math.sin(latRad) * Math.sin(declRad)) / (Math.cos(latRad) * Math.cos(declRad)))
  );
  const halfDayHours = (Math.acos(cosOmega) / rad) / 15;

  const tzOffsetHours = -date.getTimezoneOffset() / 60;
  const b = ((360 / 365) * (dayOfYear - 81)) * rad;
  const eqTimeMin = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const solarNoon = 12 + tzOffsetHours - lon / 15 - eqTimeMin / 60;

  const sunrise = Math.max(3.5, Math.min(9.5, solarNoon - halfDayHours));
  const sunset = Math.max(15.0, Math.min(21.5, solarNoon + halfDayHours));
  return { sunrise, sunset };
}

export function computeSeason(date: Date, lat: number): { season: SeasonName; hemisphere: 'north' | 'south' } {
  const m = date.getMonth(); // 0..11
  const hemisphere = lat >= 0 ? 'north' : 'south';
  let season: SeasonName;
  if (m >= 2 && m <= 4) season = hemisphere === 'north' ? 'spring' : 'autumn';
  else if (m >= 5 && m <= 7) season = hemisphere === 'north' ? 'summer' : 'winter';
  else if (m >= 8 && m <= 10) season = hemisphere === 'north' ? 'autumn' : 'spring';
  else season = hemisphere === 'north' ? 'winter' : 'summer';
  return { season, hemisphere };
}

export function mapWmoCodeToWeather(code: number, phase: LightingPhase): WeatherCondition {
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99)) return 'rain';
  if (code === 0 || code === 1) return phase === 'night' ? 'clear' : 'sunny';
  if (code === 2 || code === 3 || code === 45 || code === 48) return 'cloudy';
  return phase === 'night' ? 'clear' : 'sunny';
}

export function resolvePhaseFromClock(
  nowHours: number,
  sunriseHour: number,
  sunsetHour: number
): { phase: LightingPhase; phaseProgress: number } {
  const sunriseStart = sunriseHour - 0.5;
  const sunriseEnd = sunriseHour + 0.9;
  const sunsetStart = sunsetHour - 0.9;
  const sunsetEnd = sunsetHour + 0.55;

  if (nowHours >= sunriseStart && nowHours < sunriseEnd) {
    return {
      phase: 'sunrise',
      phaseProgress: (nowHours - sunriseStart) / Math.max(0.1, sunriseEnd - sunriseStart),
    };
  }
  if (nowHours >= sunriseEnd && nowHours < sunsetStart) {
    return {
      phase: 'day',
      phaseProgress: (nowHours - sunriseEnd) / Math.max(0.1, sunsetStart - sunriseEnd),
    };
  }
  if (nowHours >= sunsetStart && nowHours < sunsetEnd) {
    return {
      phase: 'sunset',
      phaseProgress: (nowHours - sunsetStart) / Math.max(0.1, sunsetEnd - sunsetStart),
    };
  }
  // Night phase progress 0..1 from sunsetEnd across midnight to sunriseStart
  const nightSpan = 24 - sunsetEnd + sunriseStart;
  const elapsedNight = nowHours >= sunsetEnd ? nowHours - sunsetEnd : nowHours + (24 - sunsetEnd);
  return {
    phase: 'night',
    phaseProgress: Math.max(0, Math.min(1, elapsedNight / Math.max(1, nightSpan))),
  };
}

export function readCachedWeather(tz: string): CachedWeatherRecord | null {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedWeatherRecord;
    if (!parsed || parsed.tz !== tz) return null;
    if (Date.now() - parsed.fetchedAt > CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function readDevOverrides(): AmbientDevOverrides | null {
  if (!import.meta.env.DEV) return null;
  try {
    const raw = sessionStorage.getItem(DEV_SIM_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AmbientDevOverrides;
  } catch {
    return null;
  }
}

export function writeDevOverrides(next: AmbientDevOverrides | null): void {
  if (!import.meta.env.DEV) return;
  try {
    if (!next || ((!next.phase || next.phase === 'auto') && (!next.weather || next.weather === 'auto') && (!next.season || next.season === 'auto'))) {
      sessionStorage.removeItem(DEV_SIM_STORAGE_KEY);
    } else {
      sessionStorage.setItem(DEV_SIM_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage restrictions.
  }
}

export function getStoredThemePreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'ambient' || stored === 'light' || stored === 'dark') return stored;
  } catch {
    // Ignore storage restrictions.
  }
  return 'ambient';
}

export function resolveAmbientEnvironment(modeOverride?: ThemePreference): AmbientEnvironment {
  const mode = modeOverride ?? getStoredThemePreference();
  const now = new Date();
  const nowHours = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
  const { tz, lat, lon } = getTimezoneLocation();
  const { season, hemisphere } = computeSeason(now, lat);

  let { sunrise, sunset } = computeSolarWindowHours(now, lat, lon);
  let source: AmbientEnvironment['source'] = 'solar-fallback';

  const cached = readCachedWeather(tz);
  if (cached) {
    source = 'cached-forecast';
    if (cached.sunriseIso) {
      const sr = new Date(cached.sunriseIso);
      if (Number.isFinite(sr.getTime())) sunrise = sr.getHours() + sr.getMinutes() / 60;
    }
    if (cached.sunsetIso) {
      const ss = new Date(cached.sunsetIso);
      if (Number.isFinite(ss.getTime())) sunset = ss.getHours() + ss.getMinutes() / 60;
    }
  }

  let { phase, phaseProgress } = resolvePhaseFromClock(nowHours, sunrise, sunset);
  let weather: WeatherCondition = cached?.weather ?? (phase === 'night' ? 'clear' : 'sunny');
  let resolvedSeason = season;

  const devSim = readDevOverrides();
  if (devSim) {
    if (devSim.phase && devSim.phase !== 'auto') {
      phase = devSim.phase;
      phaseProgress = 0.5;
      source = 'dev-simulator';
    }
    if (devSim.weather && devSim.weather !== 'auto') {
      weather = devSim.weather;
      source = 'dev-simulator';
    }
    if (devSim.season && devSim.season !== 'auto') {
      resolvedSeason = devSim.season;
      source = 'dev-simulator';
    }
  }

  const isDarkPalette = mode === 'dark' || (mode === 'ambient' && phase === 'night');

  return {
    mode,
    isDarkPalette,
    phase,
    phaseProgress,
    weather,
    season: resolvedSeason,
    hemisphere,
    timezone: tz,
    sunriseHour: sunrise,
    sunsetHour: sunset,
    source,
  };
}

/**
 * Fetches regional forecast strictly by coarse IANA timezone coordinates (zero GPS or IP lookup).
 * Fails silently to local solar/clock calculation if offline or blocked.
 */
export async function refreshCachedRegionalWeather(force = false): Promise<CachedWeatherRecord | null> {
  const { tz, lat, lon } = getTimezoneLocation();
  if (!force) {
    const existing = readCachedWeather(tz);
    if (existing) return existing;
  }

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2200);
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}` +
      `&current=weather_code,is_day&daily=sunrise,sunset&forecast_days=1&timezone=auto`;
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    window.clearTimeout(timer);
    if (!res.ok) return null;

    const json = (await res.json()) as {
      current?: { weather_code?: number; is_day?: number };
      daily?: { sunrise?: string[]; sunset?: string[] };
    };
    const code = typeof json.current?.weather_code === 'number' ? json.current.weather_code : 0;
    const isDay = json.current?.is_day !== 0;
    const weather = mapWmoCodeToWeather(code, isDay ? 'day' : 'night');
    const record: CachedWeatherRecord = {
      tz,
      lat,
      lon,
      weather,
      sunriseIso: json.daily?.sunrise?.[0],
      sunsetIso: json.daily?.sunset?.[0],
      fetchedAt: Date.now(),
    };
    try {
      localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(record));
    } catch {
      // Ignore storage restrictions.
    }
    return record;
  } catch {
    return null;
  }
}

export function applyThemeToDocument(env?: AmbientEnvironment): AmbientEnvironment {
  const resolved = env ?? resolveAmbientEnvironment();
  const root = document.documentElement;
  const isAmbient = resolved.mode === 'ambient';

  root.dataset.themeMode = resolved.mode;
  root.classList.toggle('ambient-active', isAmbient);
  root.classList.toggle('dark', resolved.isDarkPalette);
  root.style.colorScheme = resolved.isDarkPalette ? 'dark' : 'light';

  if (isAmbient) {
    root.dataset.ambientPhase = resolved.phase;
    root.dataset.ambientWeather = resolved.weather;
    root.dataset.ambientSeason = resolved.season;
  } else {
    delete root.dataset.ambientPhase;
    delete root.dataset.ambientWeather;
    delete root.dataset.ambientSeason;
  }

  return resolved;
}
