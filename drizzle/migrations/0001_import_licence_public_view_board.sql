ALTER TABLE public.profiles ADD COLUMN license text;

-- Leaderboard: every account shows, even before it earns points.
CREATE OR REPLACE FUNCTION public.gg_board(p_since timestamptz, p_uid uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'kind', t.role, 'home', t.home, 'points', t.pts, 'you', t.you) ORDER BY t.pts DESC, t.name), '[]'::jsonb)
  FROM (
    SELECT p.display_name AS name, p.role, p.home, coalesce(sum(l.pts), 0)::int AS pts, (p.id = p_uid) AS you
    FROM profiles p
    LEFT JOIN points_ledger l ON l.user_id = p.id AND l.created_at >= p_since AND l.pts > 0
    GROUP BY p.id
    ORDER BY pts DESC, (p.id = p_uid) DESC, p.created_at
    LIMIT 100
  ) t
$$;
REVOKE ALL ON FUNCTION public.gg_board(timestamptz, uuid) FROM PUBLIC, anon, authenticated;

-- Profile: fishermen must give a licence number.
DROP FUNCTION public.update_my_profile(text, text, text);
CREATE FUNCTION public.update_my_profile(p_name text, p_role text, p_home text DEFAULT NULL, p_license text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  lic text := nullif(upper(trim(coalesce(p_license, ''))), '');
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF p_role NOT IN ('fisher','student','company','public') THEN RAISE EXCEPTION 'Unknown role'; END IF;
  IF length(trim(coalesce(p_name, ''))) < 2 OR length(p_name) > 60 THEN RAISE EXCEPTION 'Name must be 2 to 60 characters'; END IF;
  IF lic IS NOT NULL AND lic !~ '^[A-Z0-9-]{5,16}$' THEN RAISE EXCEPTION 'Licence number must be 5 to 16 letters, numbers or dashes'; END IF;
  IF p_role = 'fisher' AND coalesce(lic, (SELECT license FROM profiles WHERE id = uid)) IS NULL THEN
    RAISE EXCEPTION 'Fishermen must give their EAD licence number';
  END IF;
  INSERT INTO profiles (id, display_name, role, home, onboarded, license)
  VALUES (uid, trim(p_name), p_role, coalesce(nullif(trim(left(p_home, 40)), ''), 'Al Dhafra'), true, lic)
  ON CONFLICT (id) DO UPDATE SET display_name = excluded.display_name, role = excluded.role,
    home = coalesce(nullif(trim(left(p_home, 40)), ''), profiles.home), onboarded = true,
    license = coalesce(excluded.license, profiles.license);
END $$;
REVOKE ALL ON FUNCTION public.update_my_profile(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_my_profile(text, text, text, text) TO authenticated, service_role;

-- Photos of other people's reports are not shown to the public role.
CREATE OR REPLACE FUNCTION public.trap_photo(p_id text) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t.photo FROM trap_reports t
  WHERE t.id = p_id AND auth.uid() IS NOT NULL
    AND (t.user_id = auth.uid() OR coalesce((SELECT role FROM profiles WHERE id = auth.uid()), 'public') <> 'public')
$$;

-- Everything the app shows, in one call. The public role gets blurred positions.
CREATE OR REPLACE FUNCTION public.app_sync() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  today date := gg_today();
  local_now timestamp := now() AT TIME ZONE 'Asia/Dubai';
  day_start timestamptz := gg_today()::timestamp AT TIME ZONE 'Asia/Dubai';
  att quiz_attempts%ROWTYPE;
  has_att boolean;
  sid integer;
  pub boolean;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  pub := coalesce((SELECT role = 'public' FROM profiles WHERE id = uid), false);
  SELECT * INTO att FROM quiz_attempts WHERE user_id = uid AND day = today;
  has_att := FOUND;
  sid := CASE WHEN has_att THEN att.set_id ELSE gg_quiz_set_for(today) END;
  RETURN jsonb_build_object(
    'day', today,
    'fuzzed', pub,
    'profile', (SELECT jsonb_build_object('name', display_name, 'role', role, 'home', home, 'onboarded', onboarded, 'license', license) FROM profiles WHERE id = uid),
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
        'id', t.id,
        'lat', CASE WHEN pub AND t.user_id <> uid THEN round((round((t.lat / 0.018)::numeric) * 0.018), 4) ELSE t.lat::numeric END,
        'lng', CASE WHEN pub AND t.user_id <> uid THEN round((round((t.lng / 0.0197)::numeric) * 0.0197), 4) ELSE t.lng::numeric END,
        'zone', t.zone,
        'finder', CASE WHEN t.anonymous OR (pub AND t.user_id <> uid) THEN 'Anonymous' ELSE coalesce(p.display_name, 'Fisher') END,
        'date', t.created_at, 'status', t.status, 'weightKg', t.weight_kg,
        'hasPhoto', t.photo IS NOT NULL AND NOT (pub AND t.user_id <> uid),
        'method', t.method,
        'notes', CASE WHEN pub AND t.user_id <> uid THEN '' ELSE t.notes END,
        'mine', t.user_id = uid, 'anonymous', t.anonymous,
        'aiNote', CASE WHEN t.user_id = uid THEN t.ai_note ELSE NULL END) ORDER BY t.created_at DESC), '[]'::jsonb)
      FROM (SELECT * FROM trap_reports ORDER BY created_at DESC LIMIT 500) t LEFT JOIN profiles p ON p.id = t.user_id),
    'sightings', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'species', x.species, 'count', x.count,
        'lat', CASE WHEN pub AND x.user_id <> uid THEN round((round((x.lat / 0.018)::numeric) * 0.018), 4) ELSE x.lat::numeric END,
        'lng', CASE WHEN pub AND x.user_id <> uid THEN round((round((x.lng / 0.0197)::numeric) * 0.0197), 4) ELSE x.lng::numeric END,
        'date', x.created_at,
        'by', CASE WHEN pub AND x.user_id <> uid THEN 'Anonymous' ELSE coalesce(p.display_name, 'Fisher') END, 'mine', x.user_id = uid) ORDER BY x.created_at DESC), '[]'::jsonb)
      FROM (SELECT * FROM sightings ORDER BY created_at DESC LIMIT 200) x LEFT JOIN profiles p ON p.id = x.user_id),
    'board', jsonb_build_object(
      'monthly', gg_board(date_trunc('month', local_now) AT TIME ZONE 'Asia/Dubai', uid),
      'quarterly', gg_board(date_trunc('quarter', local_now) AT TIME ZONE 'Asia/Dubai', uid),
      'yearly', gg_board(date_trunc('year', local_now) AT TIME ZONE 'Asia/Dubai', uid))
  );
END $$;