-- ============================================================
-- LECTURA VELOZ — Fase 3
-- Políticas del bucket privado `readings`.
-- Cada estudiante solo accede a su carpeta {user_id}/...
-- Ejecutar después de 0002_phase2_texts_readings.sql.
-- ============================================================

drop policy if exists "readings_storage_insert_own" on storage.objects;
create policy "readings_storage_insert_own"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'readings'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "readings_storage_select_own" on storage.objects;
create policy "readings_storage_select_own"
on storage.objects for select
to authenticated
using (
  bucket_id = 'readings'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "readings_storage_update_own" on storage.objects;
create policy "readings_storage_update_own"
on storage.objects for update
to authenticated
using (
  bucket_id = 'readings'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'readings'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "readings_storage_delete_own" on storage.objects;
create policy "readings_storage_delete_own"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'readings'
  and (storage.foldername(name))[1] = auth.uid()::text
);
