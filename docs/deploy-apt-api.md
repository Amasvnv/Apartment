# Checklist ວັນ deploy `apt-api`

ສະຖານະຕອນນີ້: client ທີ່ deploy ແລ້ວເອີ້ນ `apt-api` ກ່ອນ ແລະ **ຕົກມາ PostgREST ອັດຕະໂນມັດ** ຖ້າ function ຍັງບໍ່ມີ (latch 3 ນາທີ). SQL ຍັງບໍ່ run, function ຍັງບໍ່ deploy, anon ຍັງບໍ່ revoke.

## 0. ກ່ອນເລີ່ມ (5 ນາທີ)
- [ ] Backup: Supabase → Database → Backups (ຫຼື export `settings` ຈາກ `apt_load`) — **PIN ດິບຢູ່ `settings.users` ຈະຖືກລຶບຕອນ bootstrap**
- [ ] ມີ `supabase` CLI ທີ່ login ແລ້ວ ແລະ project ຜູກແລ້ວ (`supabase projects list`)
- [ ] ກຽມ `BOOTSTRAP_SECRET` ສຸ່ມ 32+ ໂຕ (ຢ່າວາງໃນໄຟລ໌ ຫຼື chat)

## 1. Run SQL (Supabase → SQL Editor)
- [ ] ວາງ `db/security-schema.sql` ທັງໄຟລ໌ → Run (idempotent, run ຊ້ຳໄດ້)
- [ ] ກວດວ່າມີຕາຕະລະ `app_users`, `app_sessions`, `auth_attempts` ແລະ ຟັງຊັນ `apt_public_bill`
- [ ] **ຍັງບໍ່ run** `db/revoke-anon.sql`

## 2. ຕັ້ງ secrets
```bash
supabase secrets set \
  APP_ORIGIN="https://amasvnv.github.io,http://localhost:5173" \
  BOOTSTRAP_SECRET="<ສຸ່ມ 32+ ໂຕ>"
```
- [ ] `APP_ORIGIN` ໃສ່ origin ຈິງຂອງເວັບ (ບໍ່ມີ `/` ທ້າຍ) — CORS ອີງໃສ່ຄ່ານີ້
- [ ] `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` Supabase ໃສ່ເອງ — ຢ່າຕັ້ງຊ້ຳ

## 3. Deploy function
```bash
supabase functions deploy apt-api --no-verify-jwt
```
- [ ] `--no-verify-jwt` ຕ້ອງມີ (function ໃຊ້ token ຂອງ `apt-api`, ບໍ່ແມ່ນ JWT ຂອງ Supabase)
- [ ] ກ່ອນ bootstrap: `login` ຕ້ອງຕອບ **503** (app_users ຫວ່າງ) — ຖ້າໄດ້ຢ່າງອື່ນ ຢ່າສືບຕໍ່
- [ ] `public_bill` ຕອບໄດ້ແລ້ວ (`?room=1`) ເພາະບໍ່ຕ້ອງ users

## 4. `bootstrap_users` (ຄັ້ງດຽວ)
```bash
curl -sS -X POST "$SUPABASE_URL/functions/v1/apt-api" \
  -H "Origin: https://amasvnv.github.io" \
  -H "x-bootstrap-secret: $BOOTSTRAP_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"action":"bootstrap_users"}'
```
- [ ] ຜົນ: ຈຳນວນຜູ້ໃຊ້ຖືກຍ້າຍ, `app_users.pin_hash` ມີຄ່າ, `settings.users[].pin` ຖືກລຶບ
- [ ] ລຶບ secret ທັນທີ: `supabase secrets unset BOOTSTRAP_SECRET` ແລ້ວ `supabase functions deploy apt-api --no-verify-jwt`

> ⚠ ຫຼັງ bootstrap ເສັ້ນທາງເກົ່າ (login ດ້ວຍ PIN ຈາກ settings) **ໃຊ້ບໍ່ໄດ້ອີກ** — ຜູ້ທີ່ຍັງເປີດແທັບເກົ່າຕ້ອງ reload.

## 5. ທົດສອບຫຼັງ deploy (ກ່ອນ revoke)
- [ ] ເປີດເວັບໃໝ່ (hard reload) ແລ້ວ login ດ້ວຍຊື່ + PIN ຖືກ → ເຂົ້າໄດ້, DevTools ເຫັນ request ໄປ `/functions/v1/apt-api` **ບໍ່ແມ່ນ** `/rest/v1/rpc`
- [ ] login ດ້ວຍ PIN ຜິດ → ຂໍ້ຄວາມຊັດເຈນ; ຜິດ 5 ຄັ້ງ → 429
- [ ] ໂຫຼດຂໍ້ມູນ: ຫ້ອງ, ຜູ້ເຊົ່າ, ໃບບີນ ຄົບ; response `load` **ບໍ່ມີ** `settings.users[].pin` (ມີແຕ່ `hasPin`)
- [ ] ບັນທຶກ (ຕັ້ງຄ່າ/ຫ້ອງ) → rev ເພີ່ມ, toast ສຳເລັດ; ເປີດ 2 ແທັບແລ້ວບັນທຶກທັງສອງ → ແທັບທີສອງໄດ້ 409 ແລະ ໂຫຼດຄືນ
- [ ] ໜ້າ Users: ປ່ຽນ PIN ຜູ້ໃຊ້ → login ດ້ວຍ PIN ໃໝ່ໄດ້, PIN ເກົ່າໃຊ້ບໍ່ໄດ້; ລຶບຜູ້ໃຊ້ → session ຜູ້ນັ້ນຖືກຕັດ
- [ ] ໜ້າ QR ຈາກເຄື່ອງທີ່ບໍ່ login (`/#/bill-check?room=1`) → ໃບບີນສະແດງ, **ບໍ່ມີ** users/activity/ເບີໂທ ຫຼື ຊື່ຫ້ອງອື່ນ
- [ ] ລຶບແຖວ session ໃນ `app_sessions` (ຫຼືລໍຖ້າ 12 ຊົ່ວໂມງ) → reload → ຖືກສົ່ງກັບໜ້າ login ບໍ່ຄ້າງ
- [ ] Origin ອື່ນ (curl ບໍ່ມີ `Origin` ທີ່ອະນຸຍາດ) → ບໍ່ມີ CORS header, browser ເອີ້ນບໍ່ໄດ້

## 6. ເວລາ revoke anon
**Revoke ຫຼັງຜ່ານຂໍ້ 5 ທັງໝົດ** ແລະ ໝັ້ນໃຈວ່າ GitHub Pages ສົ່ງ build ໃໝ່ເປັນສ່ວນຫຼາຍແລ້ວ (ຜູ້ໃຊ້ສ່ວນຫຼາຍຢູ່ build ໃໝ່). ຖ້າມີຄົນໃຊ້ເວັບຢູ່, ເລືອກເວລາທີ່ reload ບໍ່ກະທົບວຽກ — ແຕ່ລະຄົນພຽງ reload ໜຶ່ງຄັ້ງ.

- [ ] Uncomment ທຸກ statement ໃນ `db/revoke-anon.sql` (ຍັງເກັບ rollback ໄວ້)
- [ ] Run ໃນ SQL Editor
- [ ] ກວດ service_role ຍັງໃຊ້ໄດ້: `select has_function_privilege('service_role','public.apt_load()','execute')` = **true** (ຄືກັນກັບ `apt_save(jsonb, integer)`)
- [ ] ກວດ anon ຖືກຕັດ: ຍິງ `POST /rest/v1/rpc/apt_load` ດ້ວຍ anon key → **401/403**
- [ ] ທົດສອບຄືນ: login, ໂຫຼດຂໍ້ມູນ, ບັນທຶກ, ໜ້າ QR — ຍັງໃຊ້ໄດ້ຜ່ານ function

## 7. ຖ້າມີບັນຫາຫຼັງ revoke
```sql
grant execute on function public.apt_load() to anon, authenticated;
grant execute on function public.apt_save(jsonb, integer) to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
```
ແລ້ວແກ້ function, redeploy, ທົດສອບຄືນ, ຈຶ່ງ revoke ອີກຄັ້ງ.

## ຂໍ້ຄວນລະວັງທີ່ງ່າຍລືມ
- `bootstrap_users` ບໍ່ສາມາດ run ຊ້ຳເພື່ອກູ້ PIN ດິບ — ຫຼັງ run ແລ້ວ ມີພຽງ hash (ຜູ້ໃຊ້ທີ່ລືມ PIN ຕ້ອງໃຫ້ຜູ້ຈັດການຕັ້ງໃໝ່ໃນໜ້າ Users)
- ຢ່າໃສ່ `service_role` ຫຼື `BOOTSTRAP_SECRET` ໃນ client / `web/public/db.config.js`
- ຫຼັງ revoke ຍັງເຫຼືອ `web/public/db.config.js` ທີ່ມີ anon key — ບໍ່ເປັນຫຍັງ ເພາະ anon ບໍ່ມີສິດອ່ານ/ຂຽນແລ້ວ (function ຕ້ອງການ `apikey` ເທົ່ານັ້ນ)
