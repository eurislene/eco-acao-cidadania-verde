CREATE OR REPLACE FUNCTION public.reports_before_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM 1 FROM public.profiles WHERE id = NEW.user_id FOR UPDATE;
  IF NEW.category NOT IN ('desmatamento','queimada','lixo','agua','ar','sonora','animais','outro') THEN
    RAISE EXCEPTION 'invalid_report_category' USING ERRCODE = 'P0001';
  END IF;
  IF NEW.occurred_on > (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN
    RAISE EXCEPTION 'invalid_report_date' USING ERRCODE = 'P0001';
  END IF;
  NEW.title := btrim(NEW.title);
  NEW.description := btrim(NEW.description);
  NEW.location := btrim(NEW.location);
  IF (SELECT count(*) FROM public.reports r WHERE r.user_id = NEW.user_id AND r.created_at > now() - interval '1 hour') >= 5 THEN
    RAISE EXCEPTION 'report_rate_limit_hour' USING ERRCODE = 'P0001';
  END IF;
  IF (SELECT count(*) FROM public.reports r WHERE r.user_id = NEW.user_id AND r.created_at > now() - interval '1 day') >= 20 THEN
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
CREATE OR REPLACE FUNCTION public.report_photos_before_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE report_public_id uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM 1 FROM public.reports WHERE id = NEW.report_id FOR UPDATE;
    NEW.public_path := NULL;
    IF NEW.path !~ ('^' || NEW.user_id::text || '/' || NEW.report_id::text || '/[a-zA-Z0-9_-]+[.]jpg$') THEN
      RAISE EXCEPTION 'invalid_photo_path' USING ERRCODE = 'P0001';
    END IF;
    IF (SELECT count(*) FROM public.report_photos p WHERE p.report_id = NEW.report_id) >= 5 THEN
      RAISE EXCEPTION 'report_photo_limit' USING ERRCODE = 'P0001';
    END IF;
  ELSE
    NEW.id := OLD.id;
    NEW.report_id := OLD.report_id;
    NEW.user_id := OLD.user_id;
    NEW.path := OLD.path;
    NEW.created_at := OLD.created_at;
    SELECT public_id INTO report_public_id FROM public.reports WHERE id = OLD.report_id;
    IF NEW.public_path IS NOT NULL AND NEW.public_path !~ ('^' || report_public_id::text || '/[a-zA-Z0-9_-]+[.]jpg$') THEN
      RAISE EXCEPTION 'invalid_public_path' USING ERRCODE = 'P0001';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;