// Live weather for Al Dhafra: read from Open-Meteo, stored in the weather_readings table.
import type { WeatherReading } from "./types";

const PLACES = [
  { place: "mirfa", lat: 24.19, lng: 53.46 },
  { place: "dalma", lat: 24.45, lng: 52.4 },
] as const;

/** Readings older than this are refreshed; the schedule runs every 30 minutes. */
export const STALE_MS = 29 * 60_000;

type Current = { temperature_2m?: number; wind_speed_10m?: number; wind_gusts_10m?: number; wind_direction_10m?: number; weather_code?: number };
type Marine = {
  current?: { wave_height?: number | null; sea_surface_temperature?: number | null };
  hourly?: { time?: string[]; sea_level_height_msl?: (number | null)[] };
};

/** Next high and low water from an hourly sea-level series (local time strings). */
export function nextTides(times: string[], levels: (number | null)[], nowLocal: string): { high: string | null; low: string | null } {
  let high: string | null = null;
  let low: string | null = null;
  for (let i = 1; i < times.length - 1 && (!high || !low); i++) {
    const t = times[i];
    const a = levels[i - 1];
    const b = levels[i];
    const c = levels[i + 1];
    if (!t || a == null || b == null || c == null || t < nowLocal) continue;
    if (!high && b >= a && b > c) high = t.slice(11, 16);
    if (!low && b <= a && b < c) low = t.slice(11, 16);
  }
  return { high, low };
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Weather service answered ${res.status}`);
  return (await res.json()) as T;
}

const one = <T>(x: T | T[], i: number): T | undefined => (Array.isArray(x) ? x[i] : i === 0 ? x : undefined);

export async function latestWeather(): Promise<WeatherReading[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const out: WeatherReading[] = [];
  for (const p of PLACES) {
    const { data } = await supabaseAdmin.from("weather_readings").select("*").eq("place", p.place).order("fetched_at", { ascending: false }).limit(1).maybeSingle();
    if (data) {
      out.push({
        place: data.place,
        fetchedAt: data.fetched_at,
        windKt: Number(data.wind_kt),
        gustKt: data.gust_kt == null ? null : Number(data.gust_kt),
        windDir: data.wind_dir,
        waveM: data.wave_m == null ? null : Number(data.wave_m),
        tempC: data.temp_c == null ? null : Number(data.temp_c),
        seaTempC: data.sea_temp_c == null ? null : Number(data.sea_temp_c),
        tideHigh: data.tide_high,
        tideLow: data.tide_low,
      });
    }
  }
  return out;
}

/** Stores a fresh reading for each place unless the newest one is still recent. Safe to call often. */
export async function refreshWeather(): Promise<{ refreshed: boolean }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: last } = await supabaseAdmin.from("weather_readings").select("fetched_at").order("fetched_at", { ascending: false }).limit(1).maybeSingle();
  if (last && Date.now() - new Date(last.fetched_at).getTime() < STALE_MS) return { refreshed: false };

  const lat = PLACES.map((p) => p.lat).join(",");
  const lng = PLACES.map((p) => p.lng).join(",");
  const [air, sea] = await Promise.all([
    getJson<{ current?: Current } | { current?: Current }[]>(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,weather_code&wind_speed_unit=kn&timezone=Asia%2FDubai`,
    ),
    getJson<Marine | Marine[]>(
      `https://marine-api.open-meteo.com/v1/marine?latitude=${lat}&longitude=${lng}&current=wave_height,sea_surface_temperature&hourly=sea_level_height_msl&forecast_days=3&timezone=Asia%2FDubai`,
    ).catch(() => [] as Marine[]),
  ]);
  // Dubai is UTC+4 all year; the series uses local time strings.
  const nowLocal = new Date(Date.now() + 4 * 3_600_000).toISOString().slice(0, 16);
  const rows = PLACES.flatMap((p, i) => {
    const c = one(air, i)?.current;
    if (c?.wind_speed_10m == null) return [];
    const m = one(sea, i);
    const tides = nextTides(m?.hourly?.time ?? [], m?.hourly?.sea_level_height_msl ?? [], nowLocal);
    return [{
      place: p.place,
      wind_kt: c.wind_speed_10m,
      gust_kt: c.wind_gusts_10m ?? null,
      wind_dir: c.wind_direction_10m == null ? null : Math.round(c.wind_direction_10m),
      wave_m: m?.current?.wave_height ?? null,
      temp_c: c.temperature_2m ?? null,
      sea_temp_c: m?.current?.sea_surface_temperature ?? null,
      weather_code: c.weather_code ?? null,
      tide_high: tides.high,
      tide_low: tides.low,
    }];
  });
  if (!rows.length) throw new Error("Weather service returned no readings");
  const { error } = await supabaseAdmin.from("weather_readings").insert(rows);
  if (error) throw new Error(error.message);
  return { refreshed: true };
}
