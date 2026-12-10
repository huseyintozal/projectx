# Hayat Planlayıcı — Notlarım v2

Telefona kurulabilen (PWA), verisi **senin GitHub deponda** duran, tüm hayatını planlayan uygulama.

**Adres:** https://huseyintozal.github.io/projectx/

## Neler var?

| Bölüm | Ne yapar |
|---|---|
| **Bugün** | Selamlama, seri, seviye/XP, günün niyeti, haftanın 3 önceliği, alışkanlık şeridi, saatli program (zaman çizelgesi), gecikenler, ruh hali, odak kartı. *Günü planla* ve *günü kapat* ritüelleri |
| **Görevler** | Gelen kutusu, yaklaşanlar, bir gün, alanlara/etiketlere göre filtre, arşiv. Alt görevler, tekrar, öncelik, süre, hatırlatma |
| **Takvim** | Ay görünümü; tekrarlayan görevler, ruh hali ve alışkanlık doluluğu; seçili günün ajandası |
| **Alışkanlıklar** | Haftalık ızgara, seriler, ısı haritası, 12 hazır şablon, günde N kez / haftanın belirli günleri |
| **Hedefler** | İlerleme halkası, adımlar (bağlı görevler), sayısal hedef, son tarih geri sayımı |
| **Günlük** | Ruh hali, enerji, 3 şükran, günün zaferi, dönen sorular, yıl pikselleri |
| **Odak** | Pomodoro (25/5/15), göreve bağlı odak, 7 günlük grafik |
| **Matris** | Eisenhower (sürükle-bırak) |
| **Haftalık değerlendirme** | 6 adımlı sihirbaz |
| **İstatistik** | Seviye, yıllık aktivite haritası, hayat çarkı radarı, ruh hali eğrisi, 18 rozet |
| **Notlar** | Renkli not panosu |

### Doğal dilde hızlı ekleme

```
yarın 15:00 diş hekimi #sağlık
her pazartesi ve perşembe spor 1 saat +sağlık
haftaya cuma rapor teslim !1
kitap oku @birgün
15 aralık annemin doğum günü her yıl
```

`#etiket` · `+alan` · `!1-3` öncelik · `@birgün` · `her gün / hafta içi / her ay` · `30dk / 1 saat` · `sabah / akşam / saat 3`

Kısayollar: `N` yeni, `/` ara, `F` odak, `1-9` sekmeler, `Ctrl+K` komut paleti.

## GitHub senkronu

1. Özel (private) bir depo aç, ör. `notlarim-veri`.
2. GitHub → Settings → Developer settings → **Fine-grained token**: sadece o depo, *Contents: Read and write*.
3. Uygulamada ⚙️ Ayarlar → sahip, depo, token gir.

Veriler tek bir JSON dosyasında tutulur; cihazlar kayıt bazında birleştirilir (silinenler dahil). v1 verileri otomatik taşınır.

## Telefona kurulum

- **iPhone:** Safari → Paylaş → *Ana Ekrana Ekle*
- **Android:** Chrome → ⋮ → *Uygulamayı yükle*

Not: Hatırlatma bildirimleri uygulama açıkken (veya arka planda yakın zamanda açıkken) çalışır; sunucu olmadığı için tamamen kapalıyken bildirim gelmez.
