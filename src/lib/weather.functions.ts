import { createServerFn } from "@tanstack/react-start";
import { latestWeather, refreshWeather } from "./weather.server";

/**
 * Latest stored weather. Also tops the table up when the newest reading is over half an hour old,
 * so the app stays live even where the schedule cannot reach it (for example before publishing).
 */
export const getWeather = createServerFn({ method: "GET" }).handler(async () => {
  try {
    await refreshWeather();
  } catch (e) {
    console.error("weather refresh failed", e);
  }
  try {
    return { readings: await latestWeather() };
  } catch (e) {
    console.error("weather read failed", e);
    return { readings: [] };
  }
});
