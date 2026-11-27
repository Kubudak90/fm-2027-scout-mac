# FM 2027 Scout (macOS) — v1.3.3

**Football Manager 2027** ve **2026** kayıt dosyalarını (`.fm`) doğrudan okuyan yerel macOS uygulaması. Oyuncuların CA/PA değerlerini, gizli özelliklerini, taktiksel rol uyumlarını ve zirve projeksiyonlarını gösterir; kayıt dosyasını düzenleyip yeniden paketleyebilir.

![Oyuncu keşfi](docs/oyuncu-kesfi.png)

## Kurulum

1. [Releases](../../releases) sayfasından `FM-2027-Scout-Mac.dmg` dosyasını indirin.
2. DMG'yi açıp `FM 2027 Scout.app` uygulamasını `Applications` klasörüne sürükleyin. Eski bir sürüm kuruluysa üzerine yazın.
3. Uygulamayı açın. Kayıtlarınızı kendisi bulur ve en son kaydı yükler.

Uygulama imzasızdır. macOS ilk açılışta engellerse uygulamaya sağ tıklayıp **Aç**'ı seçin.

## v1.1.0'dan bu yana yenilikler

- **Yeni görsel kimlik.** Koyu çim yeşili zemin, saha çizgisi beyazı vurgular, Barlow yazı ailesi. Fontlar uygulamaya gömülüdür; internet gerekmez.
- **Pencereler artık ekrana sığıyor.** Kulüp Kasası, Bellek ve oyuncu kartı pencereleri taşmıyor; Esc ile ya da dışına tıklayınca kapanıyor.
- **Üst bar ve tablo dar pencerede bozulmuyor.** Oyuncu isimleri tam görünüyor, düğmeler birbirinin üstüne binmiyor.
- **Kayıt editörü ve Kulüp Kasası.** v1.1.0'dan beri eklenen en büyük özellik: oyuncu özelliklerini, sakatlıkları, sözleşmeleri ve kulüp bakiyesini kayıt dosyasında düzenleyebilirsiniz.

## Özellikler

### Oyuncu keşfi
- 27.000+ oyunculuk veritabanında isim, kulüp, mevki, yaş, CA, PA, rol uyumu ve gizli özelliklere göre filtreleme.
- Hazır filtreler: harika çocuklar, kelepir yetenekler, demir adamlar, büyük maç oyuncuları, boştakiler, sakatlar.
- Türkçe karakter ve aksan duyarsız arama (`leao`, `cubarsi`, `baris`).
- İzleme listesi: yıldızladığınız oyuncuları tek listede görün.

### Oyuncu kartı

![Oyuncu kartı](docs/oyuncu-karti.png)

- Üç görünüm: **Mevcut** (şu anki özellikler), **Zirve** (yaş, profesyonellik ve hırsa göre gerçekçi tavan), **Tam PA** (potansiyelin tamamına ulaşırsa).
- Her görünümde özellikler, radar grafiği ve rol uyum yüzdeleri birlikte güncellenir.
- 30'dan fazla taktiksel rol için uyum puanı ve saha üzerinde mevki yetkinlikleri.
- Gizli özellikler (tutarlılık, önemli maçlar, sakatlık eğilimi, çok yönlülük) ve kişilik sınıfı.

### Kayıt editörü

![Kayıt editörü](docs/editor.png)

- CA, PA, tüm teknik/zihinsel/fiziksel/kalecilik özellikleri, gizli özellikler ve mevki puanları.
- Kondisyon, maç keskinliği, ayak kullanımı, maaş, sözleşme bitiş tarihi.
- Aktif sakatlığı iyileştirme.
- **Kulüp Kasası:** yönettiğiniz kulübün ya da başka bir kulübün kasa bakiyesini değiştirme.
- Tek tıkla işlemler: tam kondisyon, tam potansiyele ulaştır, tüm özellikler +2 ve benzerleri.

İki kayıt modu vardır:

| Mod | Ne yapar |
| --- | --- |
| Güvenli kopya (önerilen) | Değişiklikleri `… (Edited).fm` adıyla ayrı bir dosyaya yazar. Ad doluysa numaralı yeni bir kopya oluşturur. |
| Yedek al ve üzerine yaz | Önce `.bak` yedeği alır, sonra asıl kaydı günceller. |

Değişiklikleri görmek için Football Manager'da düzenlenen kaydı yeniden yükleyin.

> Kayıt dosyası düzenlemek her zaman risk taşır. Önemli kariyerlerde güvenli kopya modunu kullanın ve kendi yedeğinizi alın.

### Kayıt yönetimi
- FM 27 ve FM 26 kayıt klasörlerini otomatik tarar.
- Finder'dan dosya ya da klasör seçme, `.fm` dosyasını sürükleyip bırakma.
- **Oto-izleme:** oyunda kaydettiğiniz anda tablo kendiliğinden yenilenir.

## Kaynak koddan çalıştırma

Gereksinimler: macOS 12+, Python 3.12+, Node.js + pnpm, Xcode komut satırı araçları (`swiftc`).

```bash
# Geliştirme: sunucuyu başlatır ve tarayıcıda açar
./run.sh

# .app ve .dmg paketi üretir
./build_dmg.sh
```

`build_dmg.sh` arayüzü derler, Swift ile yerel pencere kabuğunu ve uygulama ikonunu oluşturur, ardından `FM 2027 Scout.app` ile `FM-2027-Scout-Mac.dmg` dosyalarını üretir.

## Mimari

| Katman | Teknoloji | Dosyalar |
| --- | --- | --- |
| Sunucu | Python, FastAPI, Uvicorn, `fmsave` | `backend/app.py` |
| Kayıt okuma ve oto-izleme | | `backend/save_reader.py` |
| Kayıt düzenleme | | `backend/save_editor.py` |
| Rol puanları ve projeksiyon | | `backend/scout_engine.py` |
| Arayüz | React 19, TypeScript, Vite, Tailwind CSS | `frontend/src` |
| macOS kabuğu | Swift (Cocoa + WKWebView), `hdiutil` | `build_dmg.sh` |

Bu proje Sports Interactive ya da SEGA ile bağlantılı değildir.
