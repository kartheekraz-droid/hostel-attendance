const EARTH_RADIUS_M = 6_371_000;

export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dp = toRad(lat2 - lat1);
  const dl = toRad(lon2 - lon1);
  const a = Math.sin(dp / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dl / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

export interface Fix {
  latitude: number;
  longitude: number;
  accuracy: number;
}

const GEO_ERRORS: Record<number, string> = {
  1: 'Location permission denied. Allow location access for this site in your browser settings.',
  2: 'Location unavailable. Turn on GPS / Location services and try again.',
  3: 'Timed out while getting your location. Move to an open area and try again.',
};

/**
 * Watches GPS for up to `maxMs` and returns the most accurate fix.
 * Resolves early once accuracy is better than `goodEnoughM`.
 */
export function getBestPosition(maxMs = 12_000, goodEnoughM = 25): Promise<Fix> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('This browser does not support GPS location.'));
      return;
    }
    if (!window.isSecureContext) {
      reject(new Error('Location needs a secure (HTTPS) connection. Open the portal over https://.'));
      return;
    }
    let best: Fix | null = null;
    const finish = () => {
      navigator.geolocation.clearWatch(id);
      clearTimeout(timer);
      if (best) resolve(best);
      else reject(new Error(GEO_ERRORS[3]));
    };
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const fix = { latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy };
        if (!best || fix.accuracy < best.accuracy) best = fix;
        if (fix.accuracy <= goodEnoughM) finish();
      },
      (err) => {
        if (err.code === 1 || !best) {
          navigator.geolocation.clearWatch(id);
          clearTimeout(timer);
          reject(new Error(GEO_ERRORS[err.code] ?? err.message));
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: maxMs },
    );
    const timer = setTimeout(finish, maxMs);
  });
}
