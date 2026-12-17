-- ===== Tables =====
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'Fisher',
  role text NOT NULL DEFAULT 'fisher',
  home text NOT NULL DEFAULT 'Al Dhafra',
  onboarded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read their own profile" ON public.profiles FOR SELECT TO authenticated USING (id = (select auth.uid()));

CREATE TABLE public.points_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pts integer NOT NULL DEFAULT 0,
  kind text NOT NULL,
  label text NOT NULL,
  ref text NOT NULL,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, ref)
);
CREATE INDEX points_ledger_user_created_idx ON public.points_ledger (user_id, created_at DESC);
CREATE INDEX points_ledger_created_idx ON public.points_ledger (created_at);
GRANT SELECT ON public.points_ledger TO authenticated;
GRANT ALL ON public.points_ledger TO service_role;
ALTER TABLE public.points_ledger ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read their own points" ON public.points_ledger FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.trap_reports (
  id text PRIMARY KEY CHECK (id ~ '^GG-[A-Z0-9-]{4,16}$'),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  anonymous boolean NOT NULL DEFAULT true,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  zone text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Detected' CHECK (status IN ('Detected','Hauled','Weighed','Recycled')),
  weight_kg numeric,
  photo text,
  method text NOT NULL DEFAULT 'manual' CHECK (method IN ('fishfinder','hauled','manual')),
  notes text NOT NULL DEFAULT '',
  ai_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX trap_reports_user_idx ON public.trap_reports (user_id, created_at DESC);
CREATE INDEX trap_reports_created_idx ON public.trap_reports (created_at DESC);
GRANT SELECT ON public.trap_reports TO authenticated;
GRANT ALL ON public.trap_reports TO service_role;
ALTER TABLE public.trap_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read their own trap reports" ON public.trap_reports FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.sightings (
  id text PRIMARY KEY CHECK (id ~ '^S-[A-Z0-9]{4,16}$'),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  species text NOT NULL CHECK (species IN ('dugong','turtle','dolphin','other')),
  count integer NOT NULL DEFAULT 1,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  photo text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sightings_user_idx ON public.sightings (user_id);
CREATE INDEX sightings_created_idx ON public.sightings (created_at DESC);
GRANT SELECT ON public.sightings TO authenticated;
GRANT ALL ON public.sightings TO service_role;
ALTER TABLE public.sightings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read their own sightings" ON public.sightings FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

-- Quiz content: answers stay on the server, the app reads them only through app_sync() after answering.
CREATE TABLE public.quiz_sets (id integer PRIMARY KEY, title text NOT NULL);
GRANT ALL ON public.quiz_sets TO service_role;
ALTER TABLE public.quiz_sets ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.quiz_questions (
  set_id integer NOT NULL REFERENCES public.quiz_sets(id) ON DELETE CASCADE,
  position integer NOT NULL,
  q text NOT NULL,
  options jsonb NOT NULL,
  answer integer NOT NULL,
  why text NOT NULL,
  PRIMARY KEY (set_id, position)
);
GRANT ALL ON public.quiz_questions TO service_role;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.quiz_attempts (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  day date NOT NULL,
  set_id integer NOT NULL REFERENCES public.quiz_sets(id),
  answers integer[] NOT NULL,
  score integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day)
);
CREATE INDEX quiz_attempts_set_idx ON public.quiz_attempts (set_id);
GRANT SELECT ON public.quiz_attempts TO authenticated;
GRANT ALL ON public.quiz_attempts TO service_role;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read their own quiz attempts" ON public.quiz_attempts FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.point_rules (ref text PRIMARY KEY, kind text NOT NULL, pts integer NOT NULL, hours integer NOT NULL DEFAULT 0, label text NOT NULL);
GRANT ALL ON public.point_rules TO service_role;
ALTER TABLE public.point_rules ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.rewards (id text PRIMARY KEY, name text NOT NULL, cost integer NOT NULL);
GRANT SELECT ON public.rewards TO authenticated;
GRANT ALL ON public.rewards TO service_role;
ALTER TABLE public.rewards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users read rewards" ON public.rewards FOR SELECT TO authenticated USING (true);

CREATE TABLE public.redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reward_id text NOT NULL REFERENCES public.rewards(id),
  reward_name text NOT NULL,
  cost integer NOT NULL,
  code text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX redemptions_user_idx ON public.redemptions (user_id, created_at DESC);
CREATE INDEX redemptions_reward_idx ON public.redemptions (reward_id);
GRANT SELECT ON public.redemptions TO authenticated;
GRANT ALL ON public.redemptions TO service_role;
ALTER TABLE public.redemptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read their own redemptions" ON public.redemptions FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.weather_readings (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  place text NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  wind_kt numeric NOT NULL,
  gust_kt numeric,
  wind_dir integer,
  wave_m numeric,
  temp_c numeric,
  sea_temp_c numeric,
  weather_code integer,
  tide_high text,
  tide_low text
);
CREATE INDEX weather_readings_place_idx ON public.weather_readings (place, fetched_at DESC);
GRANT SELECT ON public.weather_readings TO anon, authenticated;
GRANT ALL ON public.weather_readings TO service_role;
ALTER TABLE public.weather_readings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read weather" ON public.weather_readings FOR SELECT TO anon, authenticated USING (true);

-- ===== Helpers =====
CREATE FUNCTION public.gg_today() RETURNS date LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT (now() AT TIME ZONE 'Asia/Dubai')::date
$$;

CREATE FUNCTION public.gg_award(p_uid uuid, p_pts integer, p_kind text, p_label text, p_ref text, p_meta jsonb DEFAULT '{}'::jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  INSERT INTO points_ledger (user_id, pts, kind, label, ref, meta)
  VALUES (p_uid, p_pts, p_kind, p_label, p_ref, coalesce(p_meta, '{}'::jsonb))
  ON CONFLICT (user_id, ref) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n > 0;
END $$;
REVOKE ALL ON FUNCTION public.gg_award(uuid, integer, text, text, text, jsonb) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.gg_board(p_since timestamptz, p_uid uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'kind', t.role, 'home', t.home, 'points', t.pts, 'you', t.you) ORDER BY t.pts DESC, t.name), '[]'::jsonb)
  FROM (
    SELECT p.display_name AS name, p.role, p.home, coalesce(sum(l.pts), 0)::int AS pts, (p.id = p_uid) AS you
    FROM profiles p
    LEFT JOIN points_ledger l ON l.user_id = p.id AND l.created_at >= p_since AND l.pts > 0
    GROUP BY p.id
    HAVING coalesce(sum(l.pts), 0) > 0 OR p.id = p_uid
    ORDER BY pts DESC
    LIMIT 100
  ) t
$$;
REVOKE ALL ON FUNCTION public.gg_board(timestamptz, uuid) FROM PUBLIC, anon, authenticated;

-- New account -> profile row
CREATE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  BEGIN
    INSERT INTO public.profiles (id, display_name)
    VALUES (
      NEW.id,
      left(coalesce(nullif(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), nullif(trim(NEW.raw_user_meta_data ->> 'name'), ''), nullif(split_part(coalesce(NEW.email, ''), '@', 1), ''), 'Fisher'), 60)
    )
    ON CONFLICT (id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'profile creation failed for %: %', NEW.id, SQLERRM;
  END;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ===== Actions the app calls =====
CREATE FUNCTION public.update_my_profile(p_name text, p_role text, p_home text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF p_role NOT IN ('fisher','student','company','public') THEN RAISE EXCEPTION 'Unknown role'; END IF;
  IF length(trim(coalesce(p_name, ''))) < 2 OR length(p_name) > 60 THEN RAISE EXCEPTION 'Name must be 2 to 60 characters'; END IF;
  INSERT INTO profiles (id, display_name, role, home, onboarded)
  VALUES (uid, trim(p_name), p_role, coalesce(nullif(trim(left(p_home, 40)), ''), 'Al Dhafra'), true)
  ON CONFLICT (id) DO UPDATE SET display_name = excluded.display_name, role = excluded.role,
    home = coalesce(nullif(trim(left(p_home, 40)), ''), profiles.home), onboarded = true;
END $$;

CREATE FUNCTION public.report_trap(p_id text, p_lat double precision, p_lng double precision, p_zone text, p_method text, p_photo text, p_notes text, p_ai_note text, p_anonymous boolean, p_created_at timestamptz)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); owner uuid;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF p_lat NOT BETWEEN 22.5 AND 26.5 OR p_lng NOT BETWEEN 51 AND 56.5 THEN RAISE EXCEPTION 'Position is outside UAE waters'; END IF;
  IF length(coalesce(p_notes, '')) > 300 THEN RAISE EXCEPTION 'Notes are too long'; END IF;
  IF length(coalesce(p_photo, '')) > 600000 THEN RAISE EXCEPTION 'Photo is too large'; END IF;
  SELECT user_id INTO owner FROM trap_reports WHERE id = p_id;
  IF FOUND THEN
    IF owner <> uid THEN RAISE EXCEPTION 'Report id already used'; END IF;
    RETURN;
  END IF;
  INSERT INTO profiles (id) VALUES (uid) ON CONFLICT (id) DO NOTHING;
  INSERT INTO trap_reports (id, user_id, anonymous, lat, lng, zone, status, photo, method, notes, ai_note, created_at)
  VALUES (p_id, uid, coalesce(p_anonymous, true), p_lat, p_lng, left(coalesce(p_zone, ''), 40),
    CASE WHEN p_method = 'hauled' THEN 'Hauled' ELSE 'Detected' END,
    nullif(p_photo, ''), p_method, coalesce(p_notes, ''), left(p_ai_note, 300),
    least(now(), greatest(coalesce(p_created_at, now()), now() - interval '30 days')));
  PERFORM gg_award(uid, 0, 'trap', 'Reported trap ' || p_id || ' near ' || left(coalesce(p_zone, ''), 40), 'report:' || p_id);
END $$;

CREATE FUNCTION public.mark_trap_hauled(p_id text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  UPDATE trap_reports SET status = 'Hauled' WHERE id = p_id AND user_id = auth.uid() AND status = 'Detected';
END $$;

CREATE FUNCTION public.weigh_trap(p_id text, p_kg numeric, p_share integer DEFAULT 0) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); t trap_reports%ROWTYPE; pts integer; kept integer; share integer;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF p_kg IS NULL OR p_kg < 1 OR p_kg > 80 THEN RAISE EXCEPTION 'Weight must be between 1 and 80 kg'; END IF;
  SELECT * INTO t FROM trap_reports WHERE id = p_id AND user_id = uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Trap report not found'; END IF;
  IF t.weight_kg IS NOT NULL THEN RETURN; END IF;
  share := least(80, greatest(0, coalesce(p_share, 0)));
  pts := round(p_kg * 2.5);
  kept := round(pts * (100 - share) / 100.0);
  UPDATE trap_reports SET status = 'Weighed', weight_kg = p_kg WHERE id = p_id;
  PERFORM gg_award(uid, kept, 'trap',
    'Trap ' || p_id || ' weighed: ' || trim(to_char(p_kg, 'FM999990.9'), '.') || ' kg' || CASE WHEN share > 0 THEN ' (' || (pts - kept) || ' pts shared with crew)' ELSE '' END,
    'weigh:' || p_id);
END $$;

CREATE FUNCTION public.log_sighting(p_id text, p_species text, p_count integer, p_lat double precision, p_lng double precision, p_photo text, p_zone text, p_created_at timestamptz)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); owner uuid; today_n integer; c integer;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF p_lat NOT BETWEEN 22.5 AND 26.5 OR p_lng NOT BETWEEN 51 AND 56.5 THEN RAISE EXCEPTION 'Position is outside UAE waters'; END IF;
  IF length(coalesce(p_photo, '')) > 600000 THEN RAISE EXCEPTION 'Photo is too large'; END IF;
  c := least(50, greatest(1, coalesce(p_count, 1)));
  SELECT user_id INTO owner FROM sightings WHERE id = p_id;
  IF FOUND THEN
    IF owner <> uid THEN RAISE EXCEPTION 'Sighting id already used'; END IF;
    RETURN;
  END IF;
  INSERT INTO profiles (id) VALUES (uid) ON CONFLICT (id) DO NOTHING;
  INSERT INTO sightings (id, user_id, species, count, lat, lng, photo, created_at)
  VALUES (p_id, uid, p_species, c, p_lat, p_lng, nullif(p_photo, ''),
    least(now(), greatest(coalesce(p_created_at, now()), now() - interval '30 days')));
  -- Points for the first 10 sightings a day, so the leaderboard cannot be farmed.
  SELECT count(*) INTO today_n FROM points_ledger WHERE user_id = uid AND kind = 'wildlife' AND pts > 0 AND created_at >= (gg_today()::timestamp AT TIME ZONE 'Asia/Dubai');
  PERFORM gg_award(uid, CASE WHEN today_n < 10 THEN 25 ELSE 0 END, 'wildlife',
    'Logged ' || c || ' ' || p_species || CASE WHEN c > 1 THEN 's' ELSE '' END || ' near ' || left(coalesce(nullif(p_zone, ''), 'Al Dhafra'), 40),
    'sighting:' || p_id);
END $$;

CREATE FUNCTION public.complete_challenge(p_id text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); r point_rules%ROWTYPE;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT * INTO r FROM point_rules WHERE ref = p_id AND kind = 'challenge';
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown challenge'; END IF;
  INSERT INTO profiles (id) VALUES (uid) ON CONFLICT (id) DO NOTHING;
  PERFORM gg_award(uid, r.pts, 'challenge', r.label, 'challenge:' || p_id || ':' || gg_today(), jsonb_build_object('challenge', p_id));
END $$;

CREATE FUNCTION public.log_volunteer(p_id text, p_verified boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); r point_rules%ROWTYPE;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT * INTO r FROM point_rules WHERE ref = p_id AND kind = 'volunteer';
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown activity'; END IF;
  INSERT INTO profiles (id) VALUES (uid) ON CONFLICT (id) DO NOTHING;
  PERFORM gg_award(uid, r.pts, 'volunteer', 'Volunteered ' || r.hours || ' h: ' || r.label, 'volunteer:' || p_id || ':' || gg_today(),
    jsonb_build_object('activity', p_id, 'title', r.label, 'hours', r.hours, 'verified', coalesce(p_verified, false)));
END $$;

CREATE FUNCTION public.gg_quiz_set_for(p_day date) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM (SELECT id, row_number() OVER (ORDER BY id) - 1 AS rn, count(*) OVER () AS n FROM quiz_sets) x
  WHERE rn = (((p_day - date '2026-01-01') % n) + n) % n
$$;
REVOKE ALL ON FUNCTION public.gg_quiz_set_for(date) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.submit_quiz(p_answers integer[]) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); today date := gg_today(); sid integer; n integer; sc integer; existing quiz_attempts%ROWTYPE;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT * INTO existing FROM quiz_attempts WHERE user_id = uid AND day = today;
  IF FOUND THEN RETURN jsonb_build_object('score', existing.score, 'repeat', true); END IF;
  sid := gg_quiz_set_for(today);
  SELECT count(*) INTO n FROM quiz_questions WHERE set_id = sid;
  IF coalesce(array_length(p_answers, 1), 0) <> n THEN RAISE EXCEPTION 'Answer every question first'; END IF;
  SELECT count(*) INTO sc FROM quiz_questions qq WHERE qq.set_id = sid AND qq.answer = p_answers[qq.position];
  INSERT INTO profiles (id) VALUES (uid) ON CONFLICT (id) DO NOTHING;
  INSERT INTO quiz_attempts (user_id, day, set_id, answers, score) VALUES (uid, today, sid, p_answers, sc);
  PERFORM gg_award(uid, sc * 10, 'quiz', 'Daily quiz: ' || sc || ' of ' || n || ' correct', 'quiz:' || today);
  RETURN jsonb_build_object('score', sc, 'repeat', false);
END $$;

CREATE FUNCTION public.redeem_reward(p_reward text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); r rewards%ROWTYPE; earned integer; used integer; v_code text; rid uuid := gen_random_uuid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT * INTO r FROM rewards WHERE id = p_reward;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown reward'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(uid::text));
  SELECT coalesce(sum(pts), 0) INTO earned FROM points_ledger WHERE user_id = uid;
  SELECT coalesce(sum(cost), 0) INTO used FROM redemptions WHERE user_id = uid;
  IF earned - used < r.cost THEN
    RETURN jsonb_build_object('ok', false, 'error', 'You need ' || (r.cost - (earned - used)) || ' more points for this.');
  END IF;
  v_code := 'GG-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)) || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 3));
  INSERT INTO redemptions (id, user_id, reward_id, reward_name, cost, code) VALUES (rid, uid, r.id, r.name, r.cost, v_code);
  PERFORM gg_award(uid, 0, 'redeem', 'Redeemed ' || r.name, 'redeem:' || rid);
  RETURN jsonb_build_object('ok', true, 'code', v_code);
END $$;

CREATE FUNCTION public.trap_photo(p_id text) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT photo FROM trap_reports WHERE id = p_id AND auth.uid() IS NOT NULL
$$;

-- Everything the app shows, in one call.
CREATE FUNCTION public.app_sync() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  today date := gg_today();
  local_now timestamp := now() AT TIME ZONE 'Asia/Dubai';
  day_start timestamptz := gg_today()::timestamp AT TIME ZONE 'Asia/Dubai';
  att quiz_attempts%ROWTYPE;
  has_att boolean;
  sid integer;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT * INTO att FROM quiz_attempts WHERE user_id = uid AND day = today;
  has_att := FOUND;
  sid := CASE WHEN has_att THEN att.set_id ELSE gg_quiz_set_for(today) END;
  RETURN jsonb_build_object(
    'day', today,
    'profile', (SELECT jsonb_build_object('name', display_name, 'role', role, 'home', home, 'onboarded', onboarded) FROM profiles WHERE id = uid),
    'points', (SELECT coalesce(sum(pts), 0)::int FROM points_ledger WHERE user_id = uid),
    'spent', (SELECT coalesce(sum(cost), 0)::int FROM redemptions WHERE user_id = uid),
    'activity', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'text', a.label, 'pts', a.pts, 'date', a.created_at, 'kind', a.kind) ORDER BY a.created_at DESC), '[]'::jsonb)
      FROM (SELECT * FROM points_ledger WHERE user_id = uid ORDER BY created_at DESC LIMIT 40) a),
    'quiz', jsonb_build_object(
      'set', sid,
      'title', (SELECT title FROM quiz_sets WHERE id = sid),
      'questions', (SELECT coalesce(jsonb_agg(
          CASE WHEN has_att THEN jsonb_build_object('q', q, 'options', options, 'answer', answer, 'why', why)
               ELSE jsonb_build_object('q', q, 'options', options) END ORDER BY position), '[]'::jsonb)
        FROM quiz_questions WHERE set_id = sid),
      'attempt', CASE WHEN has_att THEN jsonb_build_object('answers', to_jsonb(att.answers), 'score', att.score) ELSE NULL END),
    'challenges_done', (SELECT coalesce(jsonb_object_agg(meta ->> 'challenge', created_at), '{}'::jsonb) FROM points_ledger
      WHERE user_id = uid AND kind = 'challenge' AND created_at >= day_start AND meta ? 'challenge'),
    'volunteer_logs', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'activityId', meta ->> 'activity', 'title', meta ->> 'title', 'hours', (meta ->> 'hours')::int, 'date', created_at, 'verified', (meta ->> 'verified')::boolean) ORDER BY created_at DESC), '[]'::jsonb)
      FROM points_ledger WHERE user_id = uid AND kind = 'volunteer'),
    'redemptions', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'reward', reward_name, 'cost', cost, 'code', code, 'date', created_at) ORDER BY created_at DESC), '[]'::jsonb)
      FROM redemptions WHERE user_id = uid),
    'traps', (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', t.id, 'lat', t.lat, 'lng', t.lng, 'zone', t.zone,
        'finder', CASE WHEN t.anonymous THEN 'Anonymous' ELSE coalesce(p.display_name, 'Fisher') END,
        'date', t.created_at, 'status', t.status, 'weightKg', t.weight_kg, 'hasPhoto', t.photo IS NOT NULL,
        'method', t.method, 'notes', t.notes, 'mine', t.user_id = uid, 'anonymous', t.anonymous,
        'aiNote', CASE WHEN t.user_id = uid THEN t.ai_note ELSE NULL END) ORDER BY t.created_at DESC), '[]'::jsonb)
      FROM (SELECT * FROM trap_reports ORDER BY created_at DESC LIMIT 500) t LEFT JOIN profiles p ON p.id = t.user_id),
    'sightings', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'species', x.species, 'count', x.count, 'lat', x.lat, 'lng', x.lng, 'date', x.created_at,
        'by', coalesce(p.display_name, 'Fisher'), 'mine', x.user_id = uid) ORDER BY x.created_at DESC), '[]'::jsonb)
      FROM (SELECT * FROM sightings ORDER BY created_at DESC LIMIT 200) x LEFT JOIN profiles p ON p.id = x.user_id),
    'board', jsonb_build_object(
      'monthly', gg_board(date_trunc('month', local_now) AT TIME ZONE 'Asia/Dubai', uid),
      'quarterly', gg_board(date_trunc('quarter', local_now) AT TIME ZONE 'Asia/Dubai', uid),
      'yearly', gg_board(date_trunc('year', local_now) AT TIME ZONE 'Asia/Dubai', uid))
  );
END $$;

REVOKE ALL ON FUNCTION public.update_my_profile(text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.report_trap(text, double precision, double precision, text, text, text, text, text, boolean, timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_trap_hauled(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.weigh_trap(text, numeric, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.log_sighting(text, text, integer, double precision, double precision, text, text, timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.complete_challenge(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.log_volunteer(text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_quiz(integer[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.redeem_reward(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.trap_photo(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.app_sync() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_my_profile(text, text, text), public.report_trap(text, double precision, double precision, text, text, text, text, text, boolean, timestamptz),
  public.mark_trap_hauled(text), public.weigh_trap(text, numeric, integer), public.log_sighting(text, text, integer, double precision, double precision, text, text, timestamptz),
  public.complete_challenge(text), public.log_volunteer(text, boolean), public.submit_quiz(integer[]), public.redeem_reward(text), public.trap_photo(text), public.app_sync() TO authenticated, service_role;

-- ===== Starting content =====
INSERT INTO public.quiz_sets (id, title) VALUES
  (1, 'Gargoor basics'),
  (2, 'Dugong country'),
  (3, 'Turtle season'),
  (4, 'Seagrass and mangroves'),
  (5, 'Gulf wildlife'),
  (6, 'Safe at sea'),
  (7, 'Gentle giants'),
  (8, 'Reef life'),
  (9, 'Clean seas'),
  (10, 'On the water');

INSERT INTO public.quiz_questions (set_id, position, q, options, answer, why) VALUES
  (1, 1, 'What is a gargoor?', '["A dome-shaped wire fish trap","A type of dhow sail","A pearl diving weight","A reef fish"]'::jsonb, 0, 'Gargoor are dome-shaped wire traps, the most common fishing gear in the Gulf.'),
  (1, 2, 'What does "ghost fishing" mean?', '["Fishing at night","Lost gear that keeps catching animals","Fishing without a licence","Using sonar to find fish"]'::jsonb, 1, 'An abandoned trap keeps trapping fish, turtles and dugongs for years.'),
  (1, 3, 'Why do escape panels on a gargoor matter?', '["They make the trap float","They let fish out if the trap is lost","They attract more hamour","They stop rust"]'::jsonb, 1, 'A panel that opens lets animals escape a lost trap instead of dying inside it.'),
  (2, 1, 'Abu Dhabi''s waters hold the world''s second-largest population of which animal?', '["Hawksbill turtles","Dugongs","Whale sharks","Sea snakes"]'::jsonb, 1, 'Around 3,000 dugongs live here, second only to Australia.'),
  (2, 2, 'What do dugongs eat?', '["Small fish","Jellyfish","Seagrass","Plankton"]'::jsonb, 2, 'Dugongs graze on seagrass meadows, which is why shallow Al Dhafra waters matter so much.'),
  (2, 3, 'What is the dugong''s nickname?', '["Sea horse","Sea cow","Sea wolf","Sea camel"]'::jsonb, 1, 'They graze slowly on seagrass, like cows in a field.'),
  (3, 1, 'Which sea turtle nests on Abu Dhabi''s islands?', '["Leatherback","Hawksbill","Kemp''s ridley","Flatback"]'::jsonb, 1, 'Hawksbills nest here; green turtles mostly come to feed.'),
  (3, 2, 'When do hawksbill turtles nest in Abu Dhabi?', '["November to January","March to June","August to October","All year"]'::jsonb, 1, 'Nesting runs through spring into early summer, so beaches need extra care then.'),
  (3, 3, 'You find an injured turtle. What comes first?', '["Push it back into the sea","Call the hotline and keep it shaded and damp","Take it home","Feed it bread"]'::jsonb, 1, 'Keep it calm, shaded and damp, and call the environment hotline for a rescue team.'),
  (4, 1, 'Which mangrove grows naturally in the UAE?', '["Red mangrove","Grey mangrove","Black mangrove","Tea mangrove"]'::jsonb, 1, 'The grey mangrove (Avicennia marina, or qurm) is the UAE''s native species.'),
  (4, 2, 'Carbon stored by mangroves and seagrass is called…', '["Green carbon","Black carbon","Blue carbon","Sand carbon"]'::jsonb, 2, 'Coastal plants lock carbon into mud for centuries: blue carbon.'),
  (4, 3, 'Why are seagrass meadows important?', '["They are fish nurseries and store carbon","They warm the sea","They make sand","They block boats"]'::jsonb, 0, 'Young fish shelter there, dugongs feed there, and the meadows lock away carbon.'),
  (5, 1, 'Bu Tinah island is part of which protected area?', '["Marawah Marine Biosphere Reserve","Jebel Hafeet National Park","Ras Al Khor","Wadi Wurayah"]'::jsonb, 0, 'Bu Tinah sits inside Marawah, the region''s first UNESCO marine biosphere reserve.'),
  (5, 2, 'Hamour is the local name for which fish?', '["Kingfish","Orange-spotted grouper","Emperor","Rabbitfish"]'::jsonb, 1, 'Hamour is overfished, and ghost traps on reefs make it worse.'),
  (5, 3, 'Which dolphin is Abu Dhabi best known for?', '["Indian Ocean humpback dolphin","Orca","River dolphin","Dusky dolphin"]'::jsonb, 0, 'Abu Dhabi has one of the largest known populations of humpback dolphins.'),
  (6, 1, 'What is a shamal?', '["A strong north-westerly wind","A spring tide","A type of net","A coral disease"]'::jsonb, 0, 'Shamal winds bring rough seas fast. Check the forecast before hauling.'),
  (6, 2, 'After hauling a ghost trap, where does it go?', '["Back in the sea","To the dock for weighing","To a landfill yourself","Left on the beach"]'::jsonb, 1, 'Dock staff weigh it, your points are confirmed, and the wire is recycled.'),
  (6, 3, 'What should you check before going out to haul traps?', '["The wind and sea forecast","The price of hamour","The moon phase only","Nothing, just go"]'::jsonb, 0, 'Wind over about 17 knots makes hauling heavy gear dangerous.'),
  (7, 1, 'A dugong is a…', '["Fish","Reptile","Marine mammal","Amphibian"]'::jsonb, 2, 'Dugongs breathe air and nurse their calves.'),
  (7, 2, 'What is the biggest threat to dugongs in the Gulf?', '["Sharks","Drowning in abandoned nets and gear","Cold water","Seabirds"]'::jsonb, 1, 'Dugongs must surface to breathe, so entanglement is deadly.'),
  (7, 3, 'How long does a dugong calf stay with its mother?', '["About 2 weeks","About 3 months","About 18 months","About 10 years"]'::jsonb, 2, 'Slow breeding means every lost dugong takes years to replace.'),
  (8, 1, 'Coral reefs are built by…', '["Seaweed","Tiny animals called polyps","Sand and waves","Shellfish"]'::jsonb, 1, 'Millions of coral polyps build the reef''s limestone skeleton over many years.'),
  (8, 2, 'What happens to coral when the sea stays too hot for too long?', '["It grows faster","It bleaches and can die","It turns into sand overnight","Nothing"]'::jsonb, 1, 'Heat-stressed coral loses the algae that feed it, turns white and may die.'),
  (8, 3, 'How do sea turtles breathe?', '["Through gills","Through their shell","They come up for air","They don''t need to breathe"]'::jsonb, 2, 'Turtles have lungs, so a turtle stuck in a trap or net will drown.'),
  (9, 1, 'Turtles often swallow plastic bags because they look like…', '["Seagrass","Jellyfish","Crabs","Coral"]'::jsonb, 1, 'A drifting bag looks just like a jellyfish to a turtle.'),
  (9, 2, 'Why should old fishing line never go overboard?', '["It can tangle animals and lasts for centuries","It scares the fish away","It floats to the beach quickly","It dissolves in a week"]'::jsonb, 0, 'Nylon line stays in the sea for hundreds of years and tangles turtles, birds and dugongs.'),
  (9, 3, 'Mangrove roots help the coast by…', '["Making the water salty","Holding the mud and sheltering young fish","Blocking the tide completely","Warming the sea"]'::jsonb, 1, 'The roots trap sediment, soften waves and give young fish a safe nursery.'),
  (10, 1, 'You find a ghost trap that is too heavy to haul safely. What do you do?', '["Cut the rope and leave it","Mark the position and report it","Drag it behind the boat","Ignore it"]'::jsonb, 1, 'A reported position lets a bigger boat or a dive team recover it safely.'),
  (10, 2, 'Why should every gargoor carry its licence tag?', '["It makes the trap heavier","A lost trap can be traced and returned","It attracts fish","It stops rust"]'::jsonb, 1, 'A tagged trap that goes missing can be traced, recovered and handed back.'),
  (10, 3, 'You spot a dugong from your boat. What is the right thing to do?', '["Speed up to get closer","Slow down and keep your distance","Feed it","Circle around it"]'::jsonb, 1, 'Boat strikes injure dugongs. Slow down, give space, and log the sighting.');

INSERT INTO public.point_rules (ref, kind, pts, hours, label) VALUES
  ('c-mirfa', 'challenge', 50, 0, 'Beach cleanup at Mirfa'),
  ('c-mangrove', 'challenge', 100, 0, 'Plant a mangrove'),
  ('c-plasticfree', 'challenge', 20, 0, 'Plastic-free day'),
  ('c-patrol', 'challenge', 30, 0, 'Net patrol, 1 hour'),
  ('c-wildlife', 'challenge', 25, 0, 'Report wildlife'),
  ('c-recycle', 'challenge', 35, 0, 'Old rope to recycling'),
  ('c-teach', 'challenge', 40, 0, 'Teach one person'),
  ('c-bag', 'challenge', 25, 0, 'Bring it back bag'),
  ('c-dalma', 'challenge', 50, 0, 'Dalma shoreline sweep'),
  ('c-seagrass', 'challenge', 30, 0, 'Seagrass spotter'),
  ('c-hooks', 'challenge', 30, 0, 'Loose line hunt'),
  ('c-trapcheck', 'challenge', 35, 0, 'Tag your own traps'),
  ('v-beach', 'volunteer', 30, 3, 'Shoreline cleanup crew'),
  ('v-mangrove', 'volunteer', 40, 4, 'Mangrove planting morning'),
  ('v-dock', 'volunteer', 30, 3, 'Trap dismantling day'),
  ('v-turtle', 'volunteer', 30, 3, 'Turtle nest watch'),
  ('v-survey', 'volunteer', 50, 5, 'Dugong count helper'),
  ('v-school', 'volunteer', 20, 2, 'Classroom sea talk');

INSERT INTO public.rewards (id, name, cost) VALUES
  ('fuel', 'Fuel Voucher', 500),
  ('gear', 'Fishing Gear', 800),
  ('market', 'Market Credit', 1000);
