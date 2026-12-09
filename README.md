# 📝 Notlarım

Yapılacaklar ve kısa notlar için sade, hızlı bir uygulama. Telefona **uygulama gibi kurulur**, internetsiz de çalışır ve notlarını **GitHub'daki özel bir depoya** senkronize eder. Böylece telefon, bilgisayar ve tablette aynı liste olur.

## Özellikler

- ✅ **Yapılacaklar**: tarih, öncelik, etiket, sabitleme, detay notu
- 🗒️ **Notlar**: renkli kartlar, bağlantılar tıklanabilir
- ⚡ **Hızlı ekleme**: tek satırda yaz, gerisini uygulama anlar
  - `#etiket`: etiket ekler
  - `bugün`, `yarın`, `@cuma`, `@pzt`, `@15.12`, `@haftaya`: tarih verir
  - `!` yüksek, `!2` orta, `!3` düşük öncelik
  - Örnek: `Faturayı öde yarın #ev !`
- 📅 **Görünümler**: Bugün (gecikmişler dahil), Tümü, Yaklaşan, Notlar, Tamamlanan
- 🔍 Arama, etiket filtresi, açık/koyu tema
- ↩️ Tamamlama ve silmede "Geri al"
- ☁️ GitHub senkronizasyonu: değişiklikler birkaç saniye içinde gönderilir. İki cihazdan aynı anda değişiklik yapılırsa öğe bazında birleştirilir.
- 📴 Çevrimdışı çalışır, internet gelince kendi kendine senkronize olur
- 💾 JSON olarak dışa ve içe aktarma

Kurulum, derleme veya sunucu gerekmez. Saf HTML, CSS ve JavaScript ile yazıldı.

---

## Kurulum

### 1) Uygulamayı yayınla (GitHub Pages)

Bu depoda `main` dalına her gönderimde siteyi yayınlayan bir iş akışı var (`.github/workflows/pages.yml`).

1. Depo → **Settings → Pages** → *Source* olarak **GitHub Actions** seç.
2. `main` dalına gönder (veya Actions sekmesinden iş akışını elle çalıştır).
3. Adres şöyle olur: `https://<kullanıcı-adın>.github.io/projectx/`

> ℹ️ Ücretsiz GitHub hesaplarında Pages yalnızca **public** depolarda çalışır. Bu depoda kişisel veri yok (notlar ayrı ve özel bir depoda duruyor), bu yüzden bu depoyu public yapmak güvenli. İstemezsen Netlify veya Cloudflare Pages gibi bir servise de aynı dosyaları koyabilirsin.

### 2) Notlar için özel bir depo aç

1. GitHub'da yeni bir depo oluştur, örneğin `notlarim`, ve **Private** seç.
2. **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**
   - *Repository access*: **Only select repositories** → `notlarim`
   - *Permissions → Repository permissions → Contents*: **Read and write**
   - Süreyi istediğin gibi ayarla (süre dolunca yenisini girmen gerekir).
3. Uygulamada ⚙️ **Ayarlar**'ı aç, kullanıcı adını, depo adını (`notlarim`) ve token'ı gir, sonra **Kaydet ve senkronize et**'e dokun.

Notlar depoda `notlar.json` dosyasında tutulur. Her değişiklik bir commit olur, yani tam bir geçmişin de olur.

### 3) Telefona kur

- **iPhone (Safari)**: siteyi aç → Paylaş → **Ana Ekrana Ekle**
- **Android (Chrome)**: siteyi aç → ⋮ menü → **Uygulamayı yükle** / **Ana ekrana ekle**
- **Bilgisayar (Chrome/Edge)**: adres çubuğundaki "yükle" simgesi

Her cihazda bir kere Ayarlar'dan GitHub bilgilerini girmen yeterli.

---

## Güvenlik notu

Token yalnızca o cihazın tarayıcısında (localStorage) saklanır ve sadece `api.github.com` adresine gönderilir. Token'ı **sadece not deposuna erişecek şekilde** (fine-grained) oluşturduğun için, sızsa bile diğer depolarına erişilemez. Cihazını kaybedersen token'ı GitHub'dan iptal etmen yeterli.

## Yerelde çalıştırma

```bash
python3 -m http.server 8000
```

Ardından `http://localhost:8000` adresini aç.

## Klavye kısayolları (bilgisayarda)

- `N`: yeni öğe yaz
- `/`: ara
- `Esc`: yazmayı bırak
