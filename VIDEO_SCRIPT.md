# DriveNow – Final Video Script (20 minutes)

> **Format:** Konuşma metinleri İngilizce ("..." içinde), yönlendirmeler Türkçe.
> Metni ezberleme; kendi cümlelerinle, doğal konuş. Süreler case study'deki yapıya göre.

---

## 0. Kayıttan önce (checklist)

| ✔ | Hazırlık |
|---|---|
| ☐ | `reset-demo-data.bat` çalıştır (demo verileri bugünün tarihine göre yenilenir) |
| ☐ | `server\.env` içinde `DEMO_TX_DELAY_MS=8000` yap (sadece safety demosu için) |
| ☐ | VS Code: Terminal 1 `cd server` → `npm run dev`, Terminal 2 `cd client` → `npm run dev` |
| ☐ | Tarayıcı sekmeleri: `localhost:5173`, GitHub repo, GitHub **Actions** sekmesi, canlı Render adresi (önceden açıp uyandır) |
| ☐ | **pgAdmin** açık: `drivenow` → Query Tool (aşağıdaki sorgular hazır yazılı) |
| ☐ | **Yönetici olarak** açılmış bir PowerShell (safety demosunda `net stop postgresql-x64-17` için) |
| ☐ | VS Code'da yazı büyütülmüş (`Ctrl` + `+`), ekran 1080p, kamera açık |
| ☐ | Kayıt programı: OBS / Teams / Zoom. **Demo boyunca kesme yok.** |

pgAdmin'de hazır tutulacak sorgular:
```sql
SELECT reservation_id, status, start_date, end_date, total_price FROM reservations ORDER BY reservation_id DESC LIMIT 5;
SELECT user_id, email, password_hash FROM users;
```

---

## Step 1 — Architecture & My Contributions (00:00 – 10:00)

### 00:00 – 02:30 · Problem & architecture
*Ekran: kamera + README veya raporun mimari diyagramı (Part 3, Figure 1).*

> "Hi, I'm Burak Yalıtuna, 230201072. This is DriveNow, my individual Software Engineering project: a web-based car rental system."
>
> "The problem: small rental companies in cities like Sivas still work with phone calls and spreadsheets, so the same car can be promised to two customers — double booking — and customers can't book outside office hours."
>
> "The architecture is a three-tier layered system: a React frontend, a Node.js/Express REST API and a PostgreSQL database. Inside the API I use closed layers — routes, middleware, controllers, services — so business rules like availability and pricing live only on the server."
>
> "I chose a layered monolith instead of microservices because one database transaction must save a reservation and its payment together. The app is deployed on Render with the database on Neon — here is the live URL."

*Canlı Render adresini 5 saniye göster.*

### 02:30 – 05:00 · Backend & database
*Ekran: raporun ER diyagramı (Part 2) → VS Code `server/db/schema.sql` → GitHub commit geçmişi.*

> "The database has eight tables: users, branches, vehicle categories, vehicles, reservations, payments, maintenance records and reviews."
>
> "The most important rule is FR-11, no double booking. It is enforced twice: in the service layer the vehicle row is locked with SELECT … FOR UPDATE, and in the database this exclusion constraint makes PostgreSQL itself reject two overlapping confirmed reservations for the same car."

*`schema.sql` içindeki `no_double_booking` satırlarını göster. Sonra `reservationService.js` → `create` fonksiyonunu kısaca göster.*

> "Here is my commit history on GitHub — all commits are mine."

*GitHub → Commits sayfasını göster (ya da terminalde `git log --oneline`).*

### 05:00 – 07:30 · Frontend & UI/UX
*Ekran: VS Code `client/src` klasörü → tarayıcı.*

> "The frontend is React with React Router. Each screen is a page component, and shared parts like the vehicle card, alerts and the navbar are reusable components. Login state is kept in a React context, and an Axios instance attaches the JWT to every request."
>
> "The design is responsive." *(Tarayıcıyı daralt → filtreler alta iner, kartlar tek sütun olur.)*
>
> "Validation states: the browser checks basic formats, but every rule is enforced again on the server, and errors are shown as one clear sentence." *(Checkout'ta kartı boş bırakıp gönder → hata mesajı.)*

### 07:30 – 10:00 · DevOps, CI/CD & testing
*Ekran: GitHub → Actions → son yeşil çalıştırma → adımları aç.*

> "Every push runs a GitHub Actions pipeline. It runs npm audit as a dependency security check, then unit tests for the pricing rules, then 14 integration tests against a real PostgreSQL service container, and finally builds the frontend."
>
> "The audit step already paid off: it found a high-severity issue in Zod 3 and in React Router 6, so I upgraded both and the pipeline went green again."

*Integration test adımını açıp test isimlerini göster (SQL injection, XSS, RBAC, double booking, rate limit, account deletion).*

> "Render redeploys automatically from the main branch, so this is continuous deployment."

---

## Step 2 — Live Demonstration (10:00 – 16:00) — KESİNTİSİZ

*Ekran: `localhost:5173` + pgAdmin.*

1. **Arama (FR-05/06):** Sivas City Center + tarih seç.
   > "Only cars that are free for the whole period are listed."
2. **Detay + giriş:** bir araç → *Log in to book* → `ahmet@example.com / Demo1234`.
3. **Reddedilen ödeme (FR-12):** kart `4000 0000 0000 0002`, `12/29`, `123` → hata.
   > "The bank declined the card, so the reservation stays pending for 15 minutes."
4. **Tekrar ödeme:** *My reservations* → **Pay now** → `4242 4242 4242 4242` → Confirmed.
5. **pgAdmin:** ilk sorguyu çalıştır → yeni rezervasyon `confirmed`.
   > "The reservation and its payment were committed together in one transaction."
6. **Double booking:** aynı araç + aynı tarihler → *"no longer available"*.
7. **Admin:** Log out → `admin@drivenow.com / Admin1234` → Dashboard.
8. **Check-out (FR-18):** Reservations → Elif → *Check out* → Confirm.
9. **Check-in + gecikme (FR-19):** Mehmet (*overdue*) → *Check in* → *"Late return: 1 day, extra fee 900 TRY"*.
10. **pgAdmin:** sorguyu tekrar çalıştır → statüler `active` / `completed`.
    > "The status changed atomically from ACTIVE to COMPLETED, and the late fee was stored as a separate payment."

---

## Step 3 — Trustworthy Engineering Defense (16:00 – 20:00)

### 1) Security (≈90 s)
1. VS Code: `validators/schemas.js` (Zod) ve `services/authService.js` içindeki `$1` parametreli sorguyu göster.
   > "All input is validated on the server with Zod, and every SQL query is parameterized — user input is never concatenated into SQL."
2. Login e-posta alanına yaz: `' OR '1'='1; DROP TABLE users;--` → **"Please enter a valid e-mail address"** (400).
3. `ahmet@example.com` ile giriş → *My reservations* → tamamlanmış **Dacia Duster** kiralamasında **Write a review** → `<script>alert(document.cookie)</script> Nice car` → aracın sayfasında sadece "Nice car" görünür, alert çıkmaz.
   > "The sanitize middleware strips HTML tags before anything is stored, and React escapes output."
4. `.gitignore` → `.env` satırı; repo'da sadece `.env.example` olduğunu göster; terminalde `git log -p -n 2` (secret yok).
   > "Database password and JWT secret come from process.env; the real .env file is never committed."
5. (Varsa süre) 11 kez yanlış şifre → **"Too many attempts"** (HTTP 429).

### 2) Safety (≈90 s) — KESİNTİSİZ
*Önkoşul: `.env` içinde `DEMO_TX_DELAY_MS=8000` ve server yeniden başlatılmış.*
1. Müşteri olarak rezervasyon başlat → **Pay and book**'a bas.
2. Hemen yönetici PowerShell'de: `net stop postgresql-x64-17`
3. Tarayıcıda mesaj: **"Action could not be completed due to a temporary service interruption. No changes were saved."**
4. Server terminali ve `server/logs/error.log`: **"ERROR: DB connection refused - transaction rolled back"** — Node.js çökmedi.
   > "The transaction is wrapped in BEGIN / COMMIT / ROLLBACK with try-catch-finally. The stack trace goes only to error.log, never to the browser, and the server keeps running."
5. `net start postgresql-x64-17` → pgAdmin'de sorguyu çalıştır → **yarım kayıt yok**.
   > "After restarting the database there is no partial reservation and no orphan payment."

### 3) Ethics & Privacy (≈60 s)
1. pgAdmin: `SELECT user_id, email, password_hash FROM users;` → `$2b$12$...`
   > "Passwords are hashed with bcrypt, cost factor 12."
2. `server/logs/app.log` → `user_id=2, email=***@***.com`
   > "E-mails and phone numbers are masked in the logs. Phone and license numbers are only returned by admin-only endpoints."
3. Register sayfası → *"Send me occasional offers"* kutusu **boş** gelir.
   > "Marketing consent is opt-in, unchecked by default."
4. Müşteri hesabı → Account → **Download my data** → **Delete my account & data** (tek tık) → çıkış yapılır.
   > "Users can export their data and delete their account in a single step, with no deceptive confirmation loops."

> **Kapanış (10 sn):** "Thank you. The code, tests and pipeline are on GitHub, and the application is live on Render."

---

## Kayıttan sonra
- `server\.env` → `DEMO_TX_DELAY_MS=0` geri al.
- `reset-demo-data.bat` ile verileri sıfırla.
