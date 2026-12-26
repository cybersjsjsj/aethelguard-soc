# AETHELGUARD v5.0 — Enterprise Cyber Defense & SOC Platform

Qabaqcıl kibertəhlükəsizlik, təhdid kəşfiyyatı və SOC əməliyyatları üçün tam funksional Full-Stack platforma.

## 🚀 Saytı Chrome-dan Yayılamaq və İşə Salmaq

Siz saytı **Google Chrome** üzərindən işə salmaq üçün ən sadə yoldan istifadə edə bilərsiniz:

### 1-ci Üsul (Ən Rahat — 1 Kliklə):
Qovluqdakı **`start.bat`** faylına iki dəfə klikləyin.
* Server arxa planda avtomatik işə düşəcək (`http://localhost:3000`).
* Google Chrome brauzeriniz avtomatik olaraq saytı açacaq.

### 2-ci Üsul (Terminal / Komanda Sətri):
Terminalda və ya PowerShell-də bu əmri icra edin:
```bash
node server.js
```
və Chrome brauzerinizdə bu ünvana daxil olun:
**[http://localhost:3000](http://localhost:3000)**

---

## 🛠️ Daxili Backend İmkanları (Zero-Dependency Node.js)

1. **Sistem Telemetriyası (`/api/status`):**
   * Real CPU, RAM, OS arxitekturası, Node.js versiyası və uptime.
2. **CISA KEV Keşləmə Mühərriki (`/api/kev`):**
   * CISA-nın ən son 1800+ real istismar olunan zəiflikləri yerli keşlə saxlanılır və oflayn rejimdə belə dərhal açılır.
3. **Sistem Səviyyəli DNS & E-poçt Auditi (`/api/dns-audit`):**
   * Node.js `dns.promises` ilə SPF, DMARC, DKIM, CAA, MX, A, AAAA qeydlərinin 100% dəqiq auditi.
4. **Subdomen Kəşfi (`/api/subdomains`):**
   * crt.sh Certificate Transparency və yerli DNS yoxlamasını birləşdirir.
5. **Real-Time Kiber Axın (SSE `/api/threats/stream`):**
   * Server-Sent Events vasitəsilə 3D Qlobus və 2D Radara canlı hücum siqnalları göndərilir.
6. **Fövqəladə Hadisə Bildirişi / Hotline (`/api/incidents`):**
   * "TƏCİLİ SOC" düyməsi ilə daxil edilən ransomware və ya kiber hücum insidentləri `data/incidents.json` bazasında saxlanılır və unikal bilet kodu verilir.
7. **Təhlükəsiz Autentifikasiya (`/api/auth/register`, `/api/auth/login`):**
   * PBKDF2-SHA512 (210k iterasiya) + Salt ilə şifrələnmiş yerli istifadəçi idarəetməsi (`data/users.json`).
   * İlk qeydiyyatdan keçən istifadəçi avtomatik `Admin` olur; default/sabit şifrəli hesab yoxdur.
   * Google, Apple və Microsoft ilə giriş; telefon/e-poçt OTP kodları Netlify Blobs-da saxlanılır (soyumaya davamlı).
   * Microsoft girişi authorization code + PKCE + state + nonce ilə serverdə tamamlanır; Apple ID tokeni RS256/JWKS ilə yoxlanılır.
   * Rol ierarxiyası: `CYBER_C` həmişə **Baş Admin** (ən üst, yeganə), `CYBERIQ` həmişə **Admin** (onun altında). Role nəzarəti login, OAuth/OTP və `/api/auth/me` zamanı serverdə tətbiq olunur; başqa hesaba `Baş Admin` rolunun verilməsi avtomatik `Admin`-ə endirilir.
   * Komanda: **Murad Osmanov** (Pentester, https://www.linkedin.com/in/murat-osmanov-3274ba413/) və **Ulvi Ahadov** (Contributor, https://www.linkedin.com/in/uahadov/).
   * Yeni il 2027 dekoru: yüngül qar effekti + ayrı-ayrı 5 ədəd 3D scroll aksesuarı (Milad ağacı, ulduz, qar dənəciyi, şar və hədiyyə qutusu). Hər ornament öz sürəti/3D fırlanması ilə scroll-a reaksiya verir; 1200px-dən aşağı ekranlarda və `prefers-reduced-motion` rejimində gizlənir.
   * Baş Admin, Admin və ya lokal administrator (`localhost`) üçün "Provayder quraşdırması" paneli: Google, Apple, Microsoft, Twilio açarlarını serverdə saxlamaq üçün `/api/auth/providers-config`.
   * `.env` dəyərləri panel dəyərlərindən üstündür. Ətraflı: `.env.example`.
8. **VirusTotal & AlienVault OTX Proxy (`/api/vt-scan`):**
   * Brauzerdə CORS bloklaması olmadan IP, domen və fayl heşlərini yoxlayır.

---

## 🛡️ Daxil Olan 10 Kiber Alət
1. **DNS & E-poçt Auditi** (SPF, DMARC, DKIM, MX, CAA)
2. **Subdomen Kəşfi** (crt.sh + DoH)
3. **CVSS v3.1 Kalkulyatoru** (Log4Shell, EternalBlue və s. presetlər)
4. **Log & IOC Çıxarıcı** (IPv4, CVE, URL, Heş çıxarılması və Defang)
5. **Şifrə Analizi & Entropiya** (Şennon entropiyası, HIBP sızıntı yoxlanışı və CSPRNG generator)
6. **Kriptoqrafik Heş** (SHA-256, SHA-512, SHA-1)
7. **Cloudflare Radar & Edge Telemetry** (Bakı HQ / GYD PoP kəşfiyyatı)
8. **VirusTotal & OTX Skaneri** (Multi-engine reputasiya)
9. **JWT Token İnspektoru** (Header, Payload, alg:none zəiflik yoxlanışı)
10. **Payload Kodlayıcı / Dekoder** (Base64, URL, Hex)
