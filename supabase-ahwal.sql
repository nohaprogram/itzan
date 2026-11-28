-- اتزان: استمارة أحوال الطالبة (سرّية للموجهة فقط) + مشاركة محدّدة مع معلمات تختارينهن.
-- شغّليه مرة واحدة في Supabase ← SQL Editor ← Run  (يتطلب supabase-teachers.sql و supabase-lag.sql سابقًا)
-- 1) أي زائرة تكتب وتقرأ وثيقتها هي فقط في ahwal. الموجهة ترى الجميع (counselor_all). المعلمات لا يرين ahwal إطلاقًا.
drop policy if exists own_read on public.docs;
drop policy if exists own_insert on public.docs;
drop policy if exists own_update on public.docs;
create policy own_read on public.docs for select to authenticated
  using (coll in ('inbox','bookings','scaleResults','parts','slots','visits','ahwal') and id = auth.uid()::text);
create policy own_insert on public.docs for insert to authenticated
  with check (coll in ('inbox','bookings','scaleResults','parts','slots','visits','ahwal') and id = auth.uid()::text
              and pg_column_size(data) < 300000);
create policy own_update on public.docs for update to authenticated
  using (coll in ('inbox','bookings','scaleResults','parts','slots','visits','ahwal') and id = auth.uid()::text)
  with check (coll in ('inbox','bookings','scaleResults','parts','slots','visits','ahwal') and id = auth.uid()::text
              and pg_column_size(data) < 300000);
-- 2) ما تشاركينه مع معلمة: تكتبه الموجهة في ahwShare/<رقم المعلمة>، والمعلمة تقرأ وثيقتها فقط.
drop policy if exists share_teacher_read on public.docs;
create policy share_teacher_read on public.docs for select to authenticated
  using (public.is_staff() and coll = 'ahwShare' and lower(coalesce(auth.jwt() ->> 'email','')) = 't' || id || '@teachers.example.com');
