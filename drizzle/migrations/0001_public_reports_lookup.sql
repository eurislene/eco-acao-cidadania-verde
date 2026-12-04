-- Public-facing fields, kept apart from the internal ones
ALTER TABLE public.reports
  ADD COLUMN public_id uuid NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN is_public boolean NOT NULL DEFAULT true,
  ADD COLUMN public_description text NOT NULL DEFAULT '' CHECK (char_length(public_description) <= 4000),
  ADD COLUMN public_location text NOT NULL DEFAULT '' CHECK (char_length(public_location) <= 300);
CREATE UNIQUE INDEX reports_public_id_idx ON public.reports (public_id);
CREATE INDEX reports_public_list_idx ON public.reports (created_at DESC) WHERE is_public;

ALTER TABLE public.report_photos
  ADD COLUMN public_path text CHECK (public_path IS NULL OR char_length(public_path) <= 300);

-- Only admins approve photos
GRANT UPDATE ON public.report_photos TO authenticated;
CREATE POLICY "Admins update photos" ON public.report_photos FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- New reports: public fields start empty, and submissions are rate limited
CREATE OR REPLACE FUNCTION public.reports_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (SELECT count(*) FROM public.reports r
      WHERE r.user_id = NEW.user_id AND r.created_at > now() - interval '1 hour') >= 5 THEN
    RAISE EXCEPTION 'report_rate_limit_hour' USING ERRCODE = 'P0001';
  END IF;
  IF (SELECT count(*) FROM public.reports r
      WHERE r.user_id = NEW.user_id AND r.created_at > now() - interval '1 day') >= 20 THEN
    RAISE EXCEPTION 'report_rate_limit_day' USING ERRCODE = 'P0001';
  END IF;

  NEW.protocol := 'ECO-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.report_protocol_seq')::text, 6, '0');
  NEW.status := 'recebida';
  NEW.admin_response := '';
  NEW.public_id := gen_random_uuid();
  NEW.is_public := true;
  NEW.public_description := '';
  NEW.public_location := '';
  NEW.created_at := now();
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.reports_before_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.id := OLD.id;
  NEW.protocol := OLD.protocol;
  NEW.user_id := OLD.user_id;
  NEW.public_id := OLD.public_id;
  NEW.created_at := OLD.created_at;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.report_photos_before_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.public_path := NULL;
    IF (SELECT count(*) FROM public.report_photos p WHERE p.report_id = NEW.report_id) >= 5 THEN
      RAISE EXCEPTION 'report_photo_limit' USING ERRCODE = 'P0001';
    END IF;
  ELSE
    NEW.id := OLD.id;
    NEW.report_id := OLD.report_id;
    NEW.user_id := OLD.user_id;
    NEW.path := OLD.path;
    NEW.created_at := OLD.created_at;
    -- The published copy must live under the report's public id, never under the reporter's folder.
    IF NEW.public_path IS NOT NULL AND NEW.public_path NOT LIKE
       (SELECT r.public_id::text FROM public.reports r WHERE r.id = OLD.report_id) || '/%' THEN
      RAISE EXCEPTION 'invalid_public_path' USING ERRCODE = 'P0001';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.report_photos_before_write() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER report_photos_before_write_trg BEFORE INSERT OR UPDATE ON public.report_photos
  FOR EACH ROW EXECUTE FUNCTION public.report_photos_before_write();

-- The only thing visitors can read: safe fields of public reports
CREATE OR REPLACE FUNCTION public.list_public_reports(
  _category text DEFAULT NULL,
  _status public.report_status DEFAULT NULL,
  _limit integer DEFAULT 12,
  _offset integer DEFAULT 0
)
RETURNS TABLE (
  public_id uuid,
  category text,
  status public.report_status,
  registered_on date,
  description text,
  location text,
  photos text[]
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    r.public_id,
    r.category,
    r.status,
    (r.created_at AT TIME ZONE 'America/Sao_Paulo')::date,
    r.public_description,
    r.public_location,
    coalesce(
      (SELECT array_agg(p.public_path ORDER BY p.created_at)
       FROM public.report_photos p
       WHERE p.report_id = r.id AND p.public_path IS NOT NULL),
      '{}'::text[]
    )
  FROM public.reports r
  WHERE r.is_public
    AND (_category IS NULL OR r.category = _category)
    AND (_status IS NULL OR r.status = _status)
  ORDER BY r.created_at DESC
  LIMIT least(greatest(coalesce(_limit, 12), 1), 50)
  OFFSET least(greatest(coalesce(_offset, 0), 0), 100000)
$$;
REVOKE EXECUTE ON FUNCTION public.list_public_reports(text, public.report_status, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_public_reports(text, public.report_status, integer, integer) TO anon, authenticated, service_role;

-- Published photo copies (bucket "report-photos-public", path = <report public id>/<file>)
CREATE POLICY "Published photos: anyone can view" ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'report-photos-public');
CREATE POLICY "Published photos: admin upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'report-photos-public' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Published photos: admin remove" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'report-photos-public' AND public.has_role(auth.uid(), 'admin'));