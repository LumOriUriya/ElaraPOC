-- ElaraPOC: schema "elara" in "LumOU DB". Run once in the Supabase SQL editor; safe to re-run.
-- After running: Settings > API > Exposed schemas: add "elara".
-- Public: read available looks and the settings row. Anon: insert fittings only (no read).
-- Only lumoriuriya@gmail.com manages looks and settings, uploads photos and reads fittings.

create schema if not exists elara;

-- the lookbook -----------------------------------------------------------------
create table if not exists elara.looks (
  id          bigint generated always as identity primary key,
  slug        text    not null unique check (slug ~ '^[a-z0-9-]+$'),
  name        jsonb   not null default '{}'::jsonb,   -- {"he": "...", "en": "...", "ru": "...", "ar": "..."}
  fabric      jsonb   not null default '{}'::jsonb,
  notes       jsonb   not null default '{}'::jsonb,   -- {"en": ["line 1", "line 2", "line 3"], ...}
  price_from  integer not null check (price_from >= 0),  -- ILS, VAT included
  image       text    not null default 'a4',            -- key in img/ (a4, l1...) or a public storage URL
  sort        integer not null default 0,
  available   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table elara.looks enable row level security;
drop policy if exists "public read available" on elara.looks;
create policy "public read available" on elara.looks for select to anon, authenticated using (available);
drop policy if exists "lumou admin all" on elara.looks;
create policy "lumou admin all" on elara.looks for all to authenticated
  using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com')
  with check (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');

-- fitting requests from the site form (anon insert only) ------------------------
create table if not exists elara.fittings (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  name        text    not null check (char_length(name) between 1 and 120),
  email       text    not null check (char_length(email) between 3 and 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  look        text    check (look is null or look ~ '^[a-z0-9-]{1,60}$'),
  month       text    check (month is null or month ~ '^\d{4}-\d{2}$'),
  note        text    not null default '' check (char_length(note) <= 2000),
  consent     boolean not null check (consent),
  lang        text    not null default 'he' check (lang in ('he','en','ru','ar'))
);
alter table elara.fittings enable row level security;
drop policy if exists "anon insert" on elara.fittings;
create policy "anon insert" on elara.fittings for insert to anon, authenticated with check (consent);
drop policy if exists "lumou admin read" on elara.fittings;
create policy "lumou admin read" on elara.fittings for select to authenticated
  using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');
drop policy if exists "lumou admin delete" on elara.fittings;
create policy "lumou admin delete" on elara.fittings for delete to authenticated
  using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');

-- site settings (one row, id = 1): contact email for the legal pages ------------
create table if not exists elara.settings (
  id          integer primary key default 1 check (id = 1),
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);
alter table elara.settings enable row level security;
drop policy if exists "public read" on elara.settings;
create policy "public read" on elara.settings for select to anon, authenticated using (true);
drop policy if exists "lumou admin write" on elara.settings;
create policy "lumou admin write" on elara.settings for all to authenticated
  using (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com')
  with check (lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');

-- grants -------------------------------------------------------------------------
grant usage on schema elara to anon, authenticated;
grant select on elara.looks, elara.settings to anon, authenticated;
grant insert on elara.fittings to anon, authenticated;
grant insert, update, delete on elara.looks, elara.settings to authenticated;
grant select, delete on elara.fittings to authenticated;
grant usage on all sequences in schema elara to anon, authenticated;

-- photo uploads from the admin: public bucket "elara", only the admin writes -------
insert into storage.buckets (id, name, public) values ('elara', 'elara', true) on conflict (id) do nothing;
drop policy if exists "elara public read" on storage.objects;
create policy "elara public read" on storage.objects for select to anon, authenticated using (bucket_id = 'elara');
drop policy if exists "elara admin write" on storage.objects;
create policy "elara admin write" on storage.objects for all to authenticated
  using (bucket_id = 'elara' and lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com')
  with check (bucket_id = 'elara' and lower(auth.jwt() ->> 'email') = 'lumoriuriya@gmail.com');

-- seed (only when empty) ----------------------------------------------------------
insert into elara.looks (slug, name, fabric, notes, price_from, image, sort, available)
select * from (values
  ('emerald-gown', $j${"en":"The emerald gown","he":"שמלת האזמרגד","ru":"Изумрудное платье","ar":"الفستان الزمردي"}$j$::jsonb, $j${"en":"Silk satin, emerald, 3 m","he":"סאטן משי, אזמרגד, 3 מטרים","ru":"Шёлковый атлас, изумрудный, 3 м","ar":"ساتان حريري، زمردي، 3 أمتار"}$j$::jsonb, $j${"en":["Cut on the bias, so the silk falls close without a zip.","Cowl neckline draped on the form, then fixed by hand.","Hem left to hang for two days before it is turned."],"he":["נגזרת באלכסון, כך שהמשי נופל צמוד בלי רוכסן.","צווארון קאול שנפרש על הבובה ונקבע ביד.","המכפלת תלויה יומיים לפני שהיא מקופלת."],"ru":["Крой по косой: шёлк ложится по фигуре без молнии.","Ворот-хомут драпируется на манекене и закрепляется вручную.","Подол два дня отвисает, прежде чем его подшивают."],"ar":["مقصوص بالورب، فينسدل الحرير قريبًا من الجسم بلا سحّاب.","ياقة منسدلة تُطوى على المانيكان ثم تُثبَّت باليد.","يُترك الذيل معلّقًا يومين قبل أن يُثنى."]}$j$::jsonb, 14800, 'a4', 1, true),
  ('ivory-suit', $j${"en":"The ivory suit","he":"החליפה בצבע שנהב","ru":"Костюм цвета слоновой кости","ar":"البدلة العاجية"}$j$::jsonb, $j${"en":"Wool crepe, ivory","he":"קרפ צמר, שנהב","ru":"Шерстяной креп, слоновая кость","ar":"كريب صوفي، عاجي"}$j$::jsonb, $j${"en":["Jacket canvassed by hand, so the lapel rolls on its own.","Trousers cut high, with a long, straight leg.","Lining in silk, stitched in by hand at the hem."],"he":["ז׳קט עם בטנת קנבס בתפירת יד, כך שהדש מתגלגל מעצמו.","מכנסיים בגזרה גבוהה, עם רגל ארוכה וישרה.","בטנה ממשי, נתפרת ביד בשולי הבגד."],"ru":["Пиджак с ручным холстом: лацкан ложится сам.","Брюки с высокой посадкой и длинной прямой штаниной.","Подкладка из шёлка, по низу пришита вручную."],"ar":["سترة بحشوة كانفاس مخيطة باليد، فيلتفّ طرف الياقة وحده.","بنطال بخصر عالٍ وساق طويلة مستقيمة.","بطانة من الحرير تُخاط باليد عند الحافة."]}$j$::jsonb, 9600, 'l1', 2, true),
  ('slip-dress-set', $j${"en":"The slip dress and organza shirt","he":"שמלת הסליפ וחולצת האורגנזה","ru":"Платье-комбинация и рубашка из органзы","ar":"فستان السليب وقميص الأورغنزا"}$j$::jsonb, $j${"en":"Silk charmeuse and silk organza, black","he":"שרמז משי ואורגנזת משי, שחור","ru":"Шёлковый шармез и шёлковая органза, чёрные","ar":"شارموز حريري وأورغنزا حريرية، أسود"}$j$::jsonb, $j${"en":["Slip cut on the bias, with French seams inside.","Organza shirt finished with hand-rolled edges.","Straps set at the second fitting, to the millimetre."],"he":["הסליפ נגזר באלכסון, עם תפרים צרפתיים מבפנים.","חולצת האורגנזה גמורה בשוליים מגולגלים ביד.","הכתפיות נקבעות במדידה השנייה, עד המילימטר."],"ru":["Комбинация скроена по косой, внутри французские швы.","Края рубашки из органзы подрублены вручную.","Бретели выставляются на второй примерке, до миллиметра."],"ar":["السليب مقصوص بالورب، بدرزات فرنسية من الداخل.","حواف قميص الأورغنزا ملفوفة باليد.","تُضبط الحمّالات في القياس الثاني، بالمليمتر."]}$j$::jsonb, 6900, 'l2', 3, true),
  ('camel-coat', $j${"en":"The camel coat","he":"מעיל הגמל","ru":"Пальто цвета кэмел","ar":"المعطف الجملي"}$j$::jsonb, $j${"en":"Double-faced wool and cashmere, camel","he":"צמר וקשמיר דו־צדדי, גמל","ru":"Двусторонняя шерсть с кашемиром, кэмел","ar":"صوف وكشمير بوجهين، جملي"}$j$::jsonb, $j${"en":["Double-faced cloth, so the coat needs no lining.","Edges split and closed by hand, seam by seam.","Length set at the toile fitting, to the ankle."],"he":["אריג דו־צדדי, כך שהמעיל לא צריך בטנה.","השוליים מפוצלים ונסגרים ביד, תפר אחרי תפר.","האורך נקבע במדידת הטואל, עד הקרסול."],"ru":["Двусторонняя ткань: пальто не нуждается в подкладке.","Края расщепляются и закрываются вручную, шов за швом.","Длина задаётся на примерке макета, до щиколотки."],"ar":["قماش بوجهين، فلا يحتاج المعطف إلى بطانة.","تُفصل الحواف وتُغلق باليد، درزة بعد درزة.","يُحدَّد الطول في قياس النموذج الأولي، حتى الكاحل."]}$j$::jsonb, 11200, 'l3', 4, true)
) v(slug, name, fabric, notes, price_from, image, sort, available)
where not exists (select 1 from elara.looks);

insert into elara.settings (id, data) values (1, '{}'::jsonb) on conflict (id) do nothing;

notify pgrst, 'reload schema';
