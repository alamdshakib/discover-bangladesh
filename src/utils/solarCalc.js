/**
 * Pure offline NOAA solar position & photography telemetry calculator
 * evaluated strictly in Bangladesh Standard Time (Asia/Dhaka, UTC+6, fixed +360 min).
 */

const BST_OFFSET_MINUTES = 360;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function normalizeDeg(deg) {
  return ((deg % 360) + 360) % 360;
}

function wrapMinutes(min) {
  return ((min % 1440) + 1440) % 1440;
}

function formatBstMinutes(totalMinutes) {
  const rounded = Math.round(wrapMinutes(totalMinutes)) % 1440;
  const hours24 = Math.floor(rounded / 60);
  const mins = rounded % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${String(hours12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${period}`;
}

function formatWindowRange(startMin, endMin) {
  const s = formatBstMinutes(startMin);
  const e = formatBstMinutes(endMin);
  const [sTime, sPeriod] = s.split(' ');
  const [eTime, ePeriod] = e.split(' ');
  if (sPeriod === ePeriod) {
    return `${sTime} – ${eTime} ${ePeriod}`;
  }
  return `${s} – ${e}`;
}

function formatDuration(minutes) {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

/**
 * Computes solar noon and half-day hour-angle minutes for a given BST calendar date (UTC+6).
 */
function computeSolarDay(lat, lng, year, monthIndex, day) {
  // Exact 12:00 BST = 06:00 UTC
  const jdNoon = Date.UTC(year, monthIndex, day, 6, 0, 0) / 86400000 + 2440587.5;
  const T = (jdNoon - 2451545.0) / 36525.0;

  const L0 = normalizeDeg(280.46646 + T * (36000.76983 + 0.0003032 * T));
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const Mrad = M * DEG2RAD;
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);

  const C =
    Math.sin(Mrad) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
    Math.sin(2 * Mrad) * (0.019993 - 0.000101 * T) +
    Math.sin(3 * Mrad) * 0.000289;

  const trueLong = L0 + C;
  const omega = 125.04 - 1934.136 * T;
  const lambda = trueLong - 0.00569 - 0.00478 * Math.sin(omega * DEG2RAD);

  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(omega * DEG2RAD);

  const sinDecl = Math.sin(eps * DEG2RAD) * Math.sin(lambda * DEG2RAD);
  const decl = Math.asin(Math.max(-1, Math.min(1, sinDecl)));

  const y = Math.tan((eps * DEG2RAD) / 2) ** 2;
  const L0rad = L0 * DEG2RAD;
  const eqTime =
    4 *
    RAD2DEG *
    (y * Math.sin(2 * L0rad) -
      2 * e * Math.sin(Mrad) +
      4 * e * y * Math.sin(Mrad) * Math.cos(2 * L0rad) -
      0.5 * y * y * Math.sin(4 * L0rad) -
      1.25 * e * e * Math.sin(2 * Mrad));

  const solarNoonMin = 720 - 4 * lng - eqTime + BST_OFFSET_MINUTES;
  const latRad = lat * DEG2RAD;

  const hourAngleMin = (altDeg) => {
    const zenithRad = (90 - altDeg) * DEG2RAD;
    const cosHA = Math.cos(zenithRad) / (Math.cos(latRad) * Math.cos(decl)) - Math.tan(latRad) * Math.tan(decl);
    const clamped = Math.max(-1, Math.min(1, cosHA));
    return 4 * Math.acos(clamped) * RAD2DEG;
  };

  const haCivil = hourAngleMin(-6);
  const haHorizon = hourAngleMin(-0.833);
  const haGolden = hourAngleMin(6);

  return {
    dawnMin: solarNoonMin - haCivil,
    sunriseMin: solarNoonMin - haHorizon,
    morningGoldenEndMin: solarNoonMin - haGolden,
    solarNoonMin,
    eveningGoldenStartMin: solarNoonMin + haGolden,
    sunsetMin: solarNoonMin + haHorizon,
    duskMin: solarNoonMin + haCivil,
  };
}

/**
 * Returns real-time Bangladesh Standard Time (UTC+6) solar & golden hour photography telemetry
 * for any `{ lat, lng }` destination coordinate and `date`.
 */
export function getSolarTimes(lat, lng, date = new Date()) {
  const safeLat = Number.isFinite(lat) ? lat : 23.685;
  const safeLng = Number.isFinite(lng) ? lng : 90.3563;
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();

  const bstDate = new Date(d.getTime() + BST_OFFSET_MINUTES * 60_000);
  const year = bstDate.getUTCFullYear();
  const month = bstDate.getUTCMonth();
  const day = bstDate.getUTCDate();
  const nowMin = bstDate.getUTCHours() * 60 + bstDate.getUTCMinutes() + bstDate.getUTCSeconds() / 60;

  const today = computeSolarDay(safeLat, safeLng, year, month, day);
  const tomorrowDate = new Date(Date.UTC(year, month, day + 1));
  const tomorrow = computeSolarDay(
    safeLat,
    safeLng,
    tomorrowDate.getUTCFullYear(),
    tomorrowDate.getUTCMonth(),
    tomorrowDate.getUTCDate()
  );

  const daylightMinutes = Math.max(0, Math.round(today.sunsetMin - today.sunriseMin));
  const isDaylight = nowMin >= today.sunriseMin && nowMin <= today.sunsetMin;
  const rawProgress = daylightMinutes > 0 ? (nowMin - today.sunriseMin) / (today.sunsetMin - today.sunriseMin) : 0;
  const sunProgress = Math.max(0, Math.min(1, rawProgress));

  const isMorningGolden = nowMin >= today.sunriseMin && nowMin <= today.morningGoldenEndMin;
  const isEveningGolden = nowMin >= today.eveningGoldenStartMin && nowMin <= today.sunsetMin;
  const isGoldenHour = isMorningGolden || isEveningGolden;

  const isMorningBlue = nowMin >= today.dawnMin && nowMin < today.sunriseMin;
  const isEveningBlue = nowMin > today.sunsetMin && nowMin <= today.duskMin;
  const isBlueHour = isMorningBlue || isEveningBlue;

  let phase = 'night';
  let phaseLabel = 'Night';
  if (isGoldenHour) {
    phase = 'golden';
    phaseLabel = 'Golden Hour';
  } else if (isBlueHour) {
    phase = 'blue';
    phaseLabel = 'Blue Hour';
  } else if (isDaylight) {
    phase = 'daylight';
    phaseLabel = 'Daylight';
  }

  let statusBadge = 'Golden Hour Active';
  let nextEventMinutes = 0;

  if (!isGoldenHour) {
    if (nowMin > today.morningGoldenEndMin && nowMin < today.eveningGoldenStartMin) {
      nextEventMinutes = today.eveningGoldenStartMin - nowMin;
      statusBadge = `Golden Hour in ${formatDuration(nextEventMinutes)}`;
    } else if (nowMin < today.sunriseMin) {
      nextEventMinutes = today.sunriseMin - nowMin;
      statusBadge = `Next Sunrise in ${formatDuration(nextEventMinutes)}`;
    } else {
      nextEventMinutes = 1440 - nowMin + tomorrow.sunriseMin;
      statusBadge = `Next Sunrise in ${formatDuration(nextEventMinutes)}`;
    }
  }

  const morningGoldenWindow = formatWindowRange(today.sunriseMin, today.morningGoldenEndMin);
  const eveningGoldenWindow = formatWindowRange(today.eveningGoldenStartMin, today.sunsetMin);
  const activeGoldenWindow = nowMin < today.solarNoonMin ? morningGoldenWindow : eveningGoldenWindow;

  return {
    ...today,
    nowMin,
    dawn: formatBstMinutes(today.dawnMin),
    sunrise: formatBstMinutes(today.sunriseMin),
    morningGoldenEnd: formatBstMinutes(today.morningGoldenEndMin),
    morningGoldenHourEnd: formatBstMinutes(today.morningGoldenEndMin),
    solarNoon: formatBstMinutes(today.solarNoonMin),
    eveningGoldenStart: formatBstMinutes(today.eveningGoldenStartMin),
    eveningGoldenHourStart: formatBstMinutes(today.eveningGoldenStartMin),
    sunset: formatBstMinutes(today.sunsetMin),
    dusk: formatBstMinutes(today.duskMin),
    morningGoldenWindow,
    eveningGoldenWindow,
    activeGoldenWindow,
    daylightMinutes,
    daylightLabel: formatDuration(daylightMinutes),
    daylightLength: formatDuration(daylightMinutes),
    sunProgress,
    isDaylight,
    isGoldenHour,
    isBlueHour,
    phase,
    phaseLabel,
    statusBadge,
    nextEventMinutes: Math.max(0, Math.round(nextEventMinutes)),
  };
}

/**
 * Computes the live Dhaka daylight phase and icon key in `Asia/Dhaka` (pure Intl, zero API calls):
 * - 05:00–08:59 -> Morning Light (sun)
 * - 09:00–16:29 -> Daylight in Dhaka (sun)
 * - 16:30–18:29 -> Golden Hour (sun)
 * - 18:30–04:59 -> Nightfall in Dhaka (moon)
 */
export function getDhakaDaylightInfo(date = new Date()) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  let hours;
  let minutes;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(d);
    hours = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24;
    minutes = Number(parts.find((p) => p.type === 'minute')?.value ?? 0) % 60;
  } catch {
    const bstDate = new Date(d.getTime() + BST_OFFSET_MINUTES * 60_000);
    hours = bstDate.getUTCHours();
    minutes = bstDate.getUTCMinutes();
  }

  const totalMin = hours * 60 + minutes;
  if (totalMin >= 300 && totalMin <= 539) {
    return { phase: 'Morning Light', icon: 'sun' };
  }
  if (totalMin >= 540 && totalMin <= 989) {
    return { phase: 'Daylight in Dhaka', icon: 'sun' };
  }
  if (totalMin >= 990 && totalMin <= 1109) {
    return { phase: 'Golden Hour', icon: 'sun' };
  }
  return { phase: 'Nightfall in Dhaka', icon: 'moon' };
}

/**
 * Computes the editorial Bangladesh daylight phase label in Asia/Dhaka (`UTC+6`).
 */
export function getDhakaDaylightPhase(date = new Date()) {
  return getDhakaDaylightInfo(date).phase;
}
