DROP POLICY "Published photos: anyone can view" ON storage.objects;
CREATE POLICY "Published photos: admin read" ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'report-photos-public' AND public.has_role(auth.uid(), 'admin'::public.app_role));