# FM 2027 Scout (macOS) — v1.3.3

**Football Manager 2027** ve **2026** kayıt dosyalarını (`.fm`) doğrudan okuyan yerel macOS uygulaması. Oyuncuların CA/PA değerlerini, gizli özelliklerini, taktiksel rol uyumlarını ve zirve projeksiyonlarını gösterir; kayıt dosyasını düzenleyip yeniden paketleyebilir.

![Oyuncu keşfi](docs/oyuncu-kesfi.png)

## Kurulum

1. [Releases](../../releases) sayfasından `FM-2027-Scout-Mac.dmg` dosyasını indirin.
2. DMG'yi açıp `FM 2027 Scout.app` uygulamasını `Applications` klasörüne sürükleyin. Eski bir sürüm kuruluysa üzerine yazın.
3. Uygulamayı açın. Bulunan en yeni kayıt otomatik yüklenir. Gerekirse **Kayıtlar** sekmesinden dosyayı seçin.

Uygulama Apple tarafından imzalanmamıştır (yalnızca yerel ad-hoc imza). macOS ilk açılışta engellerse uygulamaya sağ tıklayıp **Aç**'ı seçin.

Yerel paketin derlendiği Python sürümünün (ana ve alt sürüm) ve mimarinin çalıştırılan Mac’te de bulunması gerekir. Python paketleri uygulamanın içindedir.

## v1.1.0'dan bu yana yenilikler

- **Yeni görsel kimlik.** Koyu çim yeşili zemin, saha çizgisi beyazı vurgular, Barlow yazı ailesi. Fontlar uygulamaya gömülüdür; internet gerekmez.
- **Pencereler artık ekrana sığıyor.** Kulüp Kasası, Bellek ve oyuncu kartı pencereleri taşmıyor; Esc ile ya da dışına tıklayınca kapanıyor.
- **Üst bar ve tablo dar pencerede bozulmuyor.** Oyuncu isimleri tam görünüyor, düğmeler birbirinin üstüne binmiyor.
- **Kayıt editörü ve Kulüp Kasası.** v1.1.0'dan beri eklenen en büyük özellik: oyuncu özelliklerini, sakatlıkları, sözleşmeleri ve kulüp bakiyesini kayıt dosyasında düzenleyebilirsiniz.

## Özellikler

### Oyuncu keşfi
- 27.000+ oyunculuk veritabanında isim, kulüp, mevki, yaş, CA, PA, rol uyumu ve gizli özelliklere göre filtreleme.
- Hazır filtreler: harika çocuklar, kelepir yetenekler, demir adamlar, büyük maç oyuncuları, boştakiler, sakatlar ve kiralık oyuncular.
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
- Kondisyon, maç keskinliği ve ayak kullanımı.
- Düzenlenebilir sözleşmelerde maaş, başlangıç ve bitiş tarihleri, kadro statüsü, sözleşme türü ve mevcut sözleşme maddeleri.
- Aktif kiralık sözleşmelerde kiralık maaşı ve bitiş tarihi.
- Aktif sakatlığı iyileştirme.
- **Kulüp Kasası:** yönettiğiniz kulübün ya da başka bir kulübün kasa bakiyesini değiştirme.
- Tek tıkla işlemler: tam kondisyon, tam potansiyele ulaştır, tüm özellikler +2 ve benzerleri.

### Transfer, takas ve kiralık

- Oyuncu kartında **Editör → Transfer & Kiralık** sekmesinden uygun bir hedef kulüp seçin. Kalıcı transferde maaş, kadro statüsü, sözleşme bitişi ve bonservis düzenlenebilir. Bire bir takasta ayrıca hedef kulübün kiralık olmayan, düzenlenebilir sözleşmeli oyuncularından birini seçin.
- **Kiralık Gönder & Takibe Al**, ana kulübün sözleşmesini koruyarak oyun içi kiralık kaydı açar. Kiralık bitişi oyun tarihinden sonra ve ana sözleşmenin bitişini aşmayacak şekilde seçilir. Varsayılan tarih bir sonraki 30 Haziran’dır.
- Üst çubuktaki **Kiralık Merkezi**, editörle gönderilen oyuncuların CA gelişimini ve yönetilen kulübün gelen veya giden oyun içi kiralıklarını gösterir. Takipten kaldırma yalnızca yerel takip kaydını siler.
- Geri çağırma, tanınan editör kiralıklarını ana kulübe hemen döndürebilir. Diğer desteklenen kayıtlarda kiralık bitişi oyun tarihinden bir gün sonrasına alınır.
- **Kadroda Görünmeyenleri Onar**, doğrulanabilen kadro dizisine eksik oyuncu kaydını yeniden ekler. Birden fazla kadro dizisi eşleştiğinde uygulama düzenlemeyi durdurur.

### Düzenlenen kaydı yazma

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
# Sunucuyu başlatın ve tarayıcıda açın.
PYTHON_BIN=python3.12 ./run.sh

# Worktree veya proje dizininde yerel .app ve .dmg üretin.
PYTHON_BIN=python3.12 ./build_dmg.sh
```

`PYTHON_BIN` belirtilmezse betikler `python3` kullanır. `build_dmg.sh` arayüz bağımlılıklarını kilit dosyasından kurar, Swift ile yerel pencere kabuğunu ve simgeyi derler, ardından `FM 2027 Scout.app` ile `FM-2027-Scout-Mac.dmg` dosyalarını üretir. Bunlar yerel derleme çıktılarıdır.

### Doğrulama

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt httpx
.venv/bin/python -m unittest discover -s tests -v
(cd frontend && pnpm install --frozen-lockfile && pnpm exec tsc -b && pnpm build)
```

Backend testleri sentetik verilerle REST akışlarını, sözleşme ve kadro düzenlemelerini, yedeklemeyi ve FMF dosyasını yeniden paketleme kontrollerini sınar.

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
