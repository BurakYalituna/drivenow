# DriveNow – Yarınki Anlatım İçin Rehber

## 0. Yarından önce bir kez yap (kurulum, ~10 dk)

1. `server` klasöründe `.env.example` dosyasını kopyala, adını `.env` yap. İçinde:
   - `YOUR_POSTGRES_PASSWORD` → PostgreSQL kurarken verdiğin şifre
   - `JWT_SECRET` → uzun rastgele bir yazı (ör. 40+ karakter)
2. Terminal 1:
   ```
   cd Documents\DriveNow\server
   npm install
   npm run db:setup
   npm run dev
   ```
   `DriveNow API running on http://localhost:4000` görmelisin.
3. Terminal 2:
   ```
   cd Documents\DriveNow\client
   npm install
   npm run dev
   ```
   Tarayıcıda **http://localhost:5173** aç.
4. Git: proje kök klasöründe `git init`, `git add .`, `git commit -m "Initial DriveNow implementation"`. `.gitignore` sayesinde `.env` ve `node_modules` commit'e girmez. Final sunumda hoca commit geçmişine bakacak, o yüzden bundan sonraki değişiklikleri küçük commit'lerle kendin yap.

> Hata alırsan: `npm run db:setup` "password authentication failed" diyorsa `.env` içindeki şifre yanlıştır. "ECONNREFUSED" diyorsa PostgreSQL servisi çalışmıyordur (Windows → Services → `postgresql-x64-xx` → Start).

**Demo hesapları:** admin@drivenow.com / Admin1234 · ahmet@example.com / Demo1234
**Test kartı:** 4242 4242 4242 4242 (onaylanır) · 4000 0000 0000 0002 (reddedilir) · son kullanma 12/29 · CVC 123

---

## 1. Anlatım akışı (yaklaşık 10 dakika)

| Süre | Ne anlatırsın | Ne gösterirsin |
|---|---|---|
| 1 dk | Problem: küçük kiralama firmaları telefon + Excel ile çalışıyor, aynı araba iki kişiye verilebiliyor (double booking). | — |
| 2 dk | Mimari: 3 katman. React (client) → Express REST API → PostgreSQL. API içinde de katmanlar var: routes → middleware → controllers → services → DB. | VS Code'da `server/src` klasör yapısı |
| 3 dk | Müşteri akışı (happy path) | Aşağıdaki "Demo senaryosu" 1–5 |
| 2 dk | Admin akışı | Demo senaryosu 6–8 |
| 2 dk | Güvenlik ve hata yönetimi | Bölüm 3'ten 1–2 madde |

---

## 2. Demo senaryosu

1. **Ana sayfa:** şube olarak "Sivas City Center" seç, tarih ver. *"Sadece bu tarihlerde gerçekten boş olan arabalar listeleniyor (FR-06)."*
2. Bir arabaya tıkla → detay sayfası, yorumlar (FR-07) → **Log in to book** → `ahmet@example.com` ile giriş.
3. **Checkout:** önce reddedilen kartı (`4000 0000 0000 0002`) dene → hata mesajı. *"Rezervasyon Pending olarak 15 dakika tutuluyor."*
4. **My reservations** → Pending olan rezervasyonda **Pay now** → `4242…` kartı → Confirmed.
5. Aynı arabayı aynı tarihlere tekrar kiralamayı dene → *"This vehicle is no longer available"* (**double booking engellendi, FR-11**).
6. Çıkış → `admin@drivenow.com` ile giriş → **Dashboard** (FR-21).
7. **Reservations:** Elif'in rezervasyonu → **Check out** (FR-18). Mehmet'in *overdue* kiralaması → **Check in** → *"Late return: 1 day, extra fee 900 TRY"* (FR-19).
8. **Fleet & maintenance:** bir arabaya **Maintenance** → **Send to service** → araç aramada artık görünmüyor (FR-20).

---

## 3. Güvenlik / Safety / Etik (final sunum rubriğinin 20 puanı)

| Kriter | Canlı nasıl gösterilir | Kodda nerede |
|---|---|---|
| **SQL injection** | Login e-mail alanına `' OR '1'='1; DROP TABLE users;--` yaz → *"Please enter a valid e-mail address"* (400). Tablo silinmez. | `validators/schemas.js` (Zod), tüm SQL'ler `$1, $2` ile → ör. `services/authService.js` |
| **XSS** | Yorum yazarken `<script>alert(document.cookie)</script> Nice car` yaz → sadece "Nice car" kaydedilir, script çalışmaz. | `middleware/sanitize.js` |
| **Secrets** | `.gitignore` içinde `.env` var; repoda sadece `.env.example` var. | `config/env.js` → `process.env` |
| **Brute force** | 11 kez yanlış şifre → *"Too many attempts"* (429). | `routes/authRoutes.js` |
| **Safety: DB çökmesi** | `.env` içinde `DEMO_TX_DELAY_MS=8000` yap ve server'ı yeniden başlat. Rezervasyon yap, 8 saniye içinde PostgreSQL servisini durdur (Services → Stop). Ekranda *"…No changes were saved"* görünür, server çökmez, `logs/error.log` hatayı yazar. DB'yi tekrar başlatınca yarım kayıt olmadığını göster. | `config/db.js` (`withTransaction`: BEGIN/COMMIT/ROLLBACK), `middleware/errorHandler.js` |
| **Şifreler** | pgAdmin'de `users` tablosu → `password_hash` = `$2b$12$…` | `authService.register` (bcrypt cost 12) |
| **Log'da PII maskeleme** | `server/logs/app.log` → `email=***@***.com` | `utils/logger.js` |
| **Dark pattern yok** | Kayıt formunda kampanya e-postası kutusu **boş** gelir. Account → **Delete my account & data** tek adımda siler; **Download my data** JSON indirir. | `Register.jsx`, `Account.jsx`, `services/userService.js` |

> ⚠️ Sunumdan sonra `DEMO_TX_DELAY_MS=0` yapmayı unutma.

---

## 4. Hocanın sorabileceği sorular

> **Double booking'i nasıl engelledin?**
> İki katmanlı koruma var. (1) Service katmanında araç satırı `SELECT … FOR UPDATE` ile kilitleniyor ve tarih çakışması kontrol ediliyor; aynı anda iki istek gelirse biri diğerini bekler. (2) Veritabanında `no_double_booking` adında bir **exclusion constraint** var: aynı `vehicle_id` için Confirmed/Active rezervasyonların tarih aralıkları (`daterange`) çakışamaz. Kodda bir hata olsa bile veritabanı kabul etmez.

> **Transaction neden lazım?**
> Rezervasyon eklemek, ödeme kaydetmek ve durumu Confirmed yapmak 3 ayrı sorgu. Biri başarısız olursa hepsi `ROLLBACK` ile geri alınır. Yarım kayıt (ödemesi olmayan Confirmed rezervasyon gibi) oluşmaz (NFR-07).

> **Authentication ve authorization farkı?**
> Authentication = kimsin? (`authenticate` JWT'yi doğrular). Authorization = buna yetkin var mı? (`authorize('admin')` rolü kontrol eder). Admin endpoint'lerine müşteri token'ıyla gidilirse 403 döner. Frontend'deki `ProtectedRoute` sadece görüntü için; asıl koruma server'da.

> **Raporda Prisma ve Tailwind yazıyordu, neden kullanmadın?**
> Uygularken Prisma yerine `pg` kütüphanesiyle doğrudan parametreli SQL yazmayı seçtim. Exclusion constraint ve `FOR UPDATE` gibi PostgreSQL özelliklerini direkt kullanmak daha kolay oldu, ayrıca SQL injection korumasını (`$1, $2`) açıkça gösterebiliyorum. Tailwind yerine tek bir CSS dosyası (`styles.css`) yeterli oldu. Mimari aynı kaldı.

> **Fiyat nasıl hesaplanıyor?**
> `pricingService.calculatePrice`: gün sayısı × kategorinin günlük fiyatı. `total_price` rezervasyonda saklanıyor; sonradan kategori fiyatı değişse bile eski rezervasyonun fiyatı değişmez. Bu kuralların unit test'leri `npm test` ile çalışır.

> **Ödeme gerçek mi?**
> Hayır, simülasyon. Demo olduğu için 16 haneli herhangi bir numara kabul ediliyor (4000 0000 0000 0002 hariç, o her zaman reddedilir). Kart numarası hiçbir yerde saklanmıyor; sadece son 4 hanesi `payments.card_last4`'te tutuluyor.

---

## 5. Hangi dosya ne yapıyor? (kısa harita)

| Dosya | Görevi |
|---|---|
| `server/db/schema.sql` | 8 tablo, CHECK'ler, foreign key'ler, exclusion constraint |
| `server/src/app.js` | Middleware sırası: helmet → cors → json → sanitize → routes → errorHandler |
| `server/src/config/db.js` | Connection pool + `withTransaction` |
| `server/src/services/reservationService.js` | Rezervasyon, ödeme, iptal, yorum (asıl iş mantığı) |
| `server/src/services/adminService.js` | Check-out/in, bakım, araç/şube/kategori, dashboard |
| `server/src/middleware/errorHandler.js` | Tüm hatalar → kullanıcı dostu mesaj, detay sadece log'a |
| `client/src/api.js` | Axios; token'ı her isteğe ekler |
| `client/src/pages/…` | Her ekran bir dosya |
