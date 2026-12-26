# DriveNow – Canlıya Alma (Neon + Render)

Sonuç: `https://drivenow-xxxx.onrender.com` gibi herkese açık bir adres. Tek bir Render servisi hem REST API'yi hem React uygulamasını verir; veritabanı Neon'da (yönetilen PostgreSQL).

> Ön koşul: Proje GitHub'da olmalı (`git push` yapılmış). Render, kodu GitHub'dan çeker.

---

## 1. Neon – online PostgreSQL (≈5 dk)

1. https://neon.tech → **Sign up** → **Continue with GitHub**.
2. **Create project**:
   - Project name: `drivenow`
   - Postgres version: 16 veya 17
   - Region: **AWS Europe Central 1 (Frankfurt)**
3. Proje açılınca **Connect** butonu → **Connection string**'i kopyala.
   - "Connection pooling" seçeneği varsa **kapalı** olsun (direct connection).
   - Şuna benzer: `postgresql://neondb_owner:XXXX@ep-xxx.eu-central-1.aws.neon.tech/neondb?sslmode=require`
4. Bu adresi bir yere not et (şifre içerir – **kimseyle paylaşma, GitHub'a koyma**).

## 2. Neon veritabanına tabloları + demo verileri yükle (≈1 dk)

VS Code terminalinde (PowerShell), `server` klasöründe:

```powershell
$env:DATABASE_URL="BURAYA_NEON_ADRESINI_YAPISTIR"
npm run db:setup
Remove-Item Env:DATABASE_URL
```

`Tables created.` ve `Demo data inserted.` yazmalı. Son satır, terminali tekrar lokal veritabanına döndürür.

## 3. Render – uygulamayı yayınla (≈10 dk, çoğu bekleme)

1. https://render.com → **Get Started** → **GitHub ile giriş**.
2. **New +** → **Blueprint** → `drivenow` reposunu seç (görünmüyorsa *Configure GitHub* ile repoya izin ver).
3. Render, projedeki `render.yaml` dosyasını okur. **DATABASE_URL** değerini sorar → Neon adresini yapıştır.
   - `JWT_SECRET` otomatik rastgele üretilir, sen bir şey yazmazsın.
4. **Apply** → build başlar (3–6 dk). Loglarda `DriveNow API running` görünce hazırdır.
5. Servisin sayfasındaki `https://drivenow-....onrender.com` adresini aç → giriş yap: `admin@drivenow.com / Admin1234`.

**Blueprint ücretli plan isterse** (yedek yol): **New +** → **Web Service** → repoyu seç ve şunları gir:

| Alan | Değer |
|---|---|
| Runtime | Node |
| Build Command | `cd server && npm ci && cd ../client && npm ci && npm run build` |
| Start Command | `cd server && npm start` |
| Instance Type | Free |
| Environment Variables | `DATABASE_URL` = Neon adresi · `JWT_SECRET` = uzun rastgele bir yazı · `TRUST_PROXY` = `1` · `NODE_VERSION` = `22` |

## 4. Bilmen gerekenler

- **Otomatik deploy:** `main` branch'e her `git push` yaptığında Render yeni sürümü kendisi yayınlar (Continuous Deployment).
- **Uyku modu:** Ücretsiz planda 15 dk trafik olmazsa servis uyur, ilk istek ~30–50 sn sürer. Sunumdan önce siteyi bir kez açıp uyandır.
- **Secret'lar:** Neon şifresi ve JWT secret sadece Render'ın *Environment* ayarlarında; kodda ve GitHub'da yok.
- **Safety demosu** (veritabanını durdurmak) Neon'da yapılamaz → videodaki o bölüm lokal kurulumda çekilir.
