import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { refreshWeather } from "@/lib/weather.server";

// Called by the half-hourly schedule. Only the scheduler's secret is accepted.
export const Route = createFileRoute("/api/public/hooks/refresh-weather")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          return Response.json(await refreshWeather());
        } catch (e) {
          console.error("weather refresh failed", e);
          return Response.json({ refreshed: false, error: "Weather service unavailable" }, { status: 502 });
        }
      },
    },
  },
});
