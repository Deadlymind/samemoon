// Angles are degrees unless noted. Epoch is J2000.0. The short lunar series
// from the SameMoon model is extended with smaller periodic terms and range
// corrections (Meeus, Astronomical Algorithms, chapter 47).
const rad = Math.PI / 180;
const sin = x => Math.sin(x * rad);
const cos = x => Math.cos(x * rad);
const angle = x => (x % 360 + 360) % 360;
const earthRadius = 6378.137; // km, WGS84
const eccentricity2 = 0.00669438;

function moonLon(t, s) {
  const l = angle(218.316448 + 481267.881234 * t - 0.001579 * t*t);
  const m = angle(134.963396 + 477198.867506 * t + 0.008741 * t*t);
  const f = angle(93.272095 + 483202.017523 * t - 0.003654 * t*t);
  const e = angle(297.850192 + 445267.111403 * t - 0.001882 * t*t);
  const lon = l + 6.288774*sin(m) + 1.274027*sin(2*e-m) + 0.658314*sin(2*e)
    + 0.213618*sin(2*m) - 0.185116*sin(s) - 0.114332*sin(2*f)
    + 0.058793*sin(2*e-2*m) + 0.057066*sin(2*e-s-m) + 0.053322*sin(2*e+m)
    + 0.045758*sin(2*e-s) - 0.040923*sin(s-m) - 0.03472*sin(e)
    - 0.030383*sin(s+m) + 0.015327*sin(2*e-2*f) - 0.012528*sin(m+2*f)
    + 0.01098*sin(m-2*f) + 0.010675*sin(4*e-m) + 0.010034*sin(3*m)
    + 0.008548*sin(4*e-2*m) - 0.007888*sin(2*e+s-m) - 0.006766*sin(2*e+s)
    - 0.005163*sin(e-m) + 0.004987*sin(e+s) + 0.004036*sin(2*e-s+m)
    + 0.003994*sin(2*e+2*m) + 0.003861*sin(4*e) + 0.003665*sin(2*e-3*m)
    + 0.003958*sin(119.75+131.849*t) + 0.001962*sin(l-f);
  const lat = 5.128122*sin(f) + 0.280602*sin(m+f) + 0.277693*sin(m-f)
    + 0.173237*sin(2*e-f) + 0.055413*sin(2*e-m+f) + 0.046271*sin(2*e-m-f)
    + 0.032573*sin(2*e+f) + 0.017198*sin(2*m+f) + 0.009266*sin(2*e+m-f)
    + 0.008822*sin(2*m-f) + 0.008216*sin(2*e-s-f) + 0.004324*sin(2*e-2*m-f)
    + 0.0042*sin(2*e+m+f) - 0.002235*sin(l);
  const km = 385000.56 - 20905.355*cos(m) - 3699.111*cos(2*e-m)
    - 2955.968*cos(2*e) - 569.925*cos(2*m) + 246.158*cos(2*m-2*e)
    - 204.586*cos(s-2*e) - 170.733*cos(m+2*e) - 152.138*cos(m+s-2*e);
  return { lon, lat, km };
}

function equatorial({ lon, lat, km }, tilt) {
  const x = cos(lon) * cos(lat);
  const y = sin(lon) * cos(lat);
  const z = sin(lat);
  return {
    ra: Math.atan2(y*cos(tilt) - z*sin(tilt), x) / rad,
    dec: Math.asin(y*sin(tilt) + z*cos(tilt)) / rad,
    km, lon, lat
  };
}

// Keep the geocentric part independent of the city. Sidereal rotation uses
// UTC (UT1 approximation), orbital series use TT about 69 s ahead of UTC.
export function sky(ms) {
  const d = ms / 86400000 - 10957.5;
  const t = (d + 69.184 / 86400) / 36525;
  const tilt = 23.43929 - 0.013004*t;
  const s = angle(357.52911 + 35999.05029*t);
  const sunLon = 280.46646 + 36000.76983*t + (1.914602-0.004817*t)*sin(s)
    + 0.019993*sin(2*s) + 0.000289*sin(3*s) - 0.00569;
  return {
    rotation: angle(280.46061837 + 360.98564736629*d),
    moon: equatorial(moonLon(t,s), tilt),
    sun: equatorial({lon: angle(sunLon), lat: 0, km: 149597871*(1-0.0167*cos(s))}, tilt)
  };
}

// Subtract the observer's geocentric position before rotating to the east,
// north and zenith axes. No refraction, terrain or height above sea level.
export function place(body, rotation, {lat, lon}) {
  const hour = rotation + lon - body.ra;
  const radius = earthRadius / Math.sqrt(1 - eccentricity2 * sin(lat)**2);
  const equator = body.km * cos(body.dec);
  const x = equator * cos(hour) - radius * cos(lat);
  const z = body.km * sin(body.dec) - radius * (1 - eccentricity2) * sin(lat);
  const east = -equator * sin(hour);
  const north = z*cos(lat) - x*sin(lat);
  const up = z*sin(lat) + x*cos(lat);
  return {
    alt: Math.atan2(up, Math.hypot(east, north)) / rad,
    az: angle(Math.atan2(east, north) / rad)
  };
}
