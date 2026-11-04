# ⚽ FM 2027 Scout Mac (v1.1.0)

macOS (Apple Silicon & Intel) için geliştirilmiş, **Football Manager 2027** (ve FM 2026) kayıt dosyalarından (`.fm`) doğrudan ve anlık olarak verileri çeken; **CA (Current Ability), PA (Potential Ability), Tam Potansiyel Özellik Tahmini (Projeksiyon), Gizli Özellikler ve FM Genie Scout tarzı Taktiksel Rol Puanlarını** gösteren yerel macOS scout uygulaması.

---

## 💿 Kurulum (.DMG ile Tek Tıkla)

1. [**Releases**](../../releases) sayfasından en güncel **`FM-2027-Scout-Mac.dmg`** dosyasını indirin.
2. `.dmg` dosyasını açıp **`FM 2027 Scout.app`** uygulamasını **`Applications`** klasörüne sürükleyin.
3. Uygulamayı çalıştırın — kendi yerel macOS penceresinde (Cocoa + `WKWebView`) açılır ve kayıtlarınızı otomatik bulur.

---

## 🌟 Öne Çıkan Özellikler

1. **💾 Kayıtlı Oyun Yükleme & Yönetim Sekmesi:**
   * `~/Library/Application Support/Sports Interactive/Football Manager 27/games/` ve `FM 26` altındaki tüm kayıtları otomatik bulur.
   * **macOS Finder Entegrasyonu:** Bilgisayarınızdaki herhangi bir klasörden `.fm` dosyasını veya kayıt klasörünü doğrudan yerel Finder penceresiyle seçip açabilirsiniz.
   * **Sürükle & Bırak (`.fm` Upload):** İstediğiniz `.fm` kayıt dosyasını uygulama içine sürükleyip bırakarak anında analiz edebilirsiniz.
   * **Otomatik İzleme (Auto-Watch Mode):** Oyun içinde her **Cmd+S** yaptığınızda (3'lü döngüsel kayıtlar dahil), uygulama dosyadaki güncellemeyi algılar ve oyuncu tablosunu arka planda otomatik yeniler.

2. **🚀 3 Modlu Özellik Projeksiyonu & Tam Potansiyel Tahmini:**
   * Oyuncu detay kartında veya tablodaki **Projeksiyon / PA** sütunlarına tıklayarak 3 mod arasında geçiş yapabilirsiniz:
     * **⚡ Mevcut (`CA`)**: Oyuncunun şu anki özellikleri.
     * **🚀 Projeksiyon (`Peak CA`)**: Oyuncunun yaşı, profesyonelliği, hırsı ve sakatlık geçmişine göre zirve yaşında ulaşacağı gerçekçi özellik dağılımı.
     * **🔥 Tam Potansiyel (`Max PA`)**: Oyuncu potansiyel tavanının (`PA`) %100'üne ulaştığında **tüm teknik, zihinsel, fiziksel ve kalecilik özelliklerinin kaç olacağını** (`12→ +5 [17]`), **gelecekteki radar grafiğini** ve **gelecekteki taktiksel rol uyum yüzdelerini** (`Mevcut: %68.2 → %88.5`) tahmin eder.

3. **🎯 FM Genie Scout Tarzı Rol & Mevki Motoru:**
   * 30+ mevkisel taktiksel rol için % uyumluluk puanı (*Inside Forward, Advanced Forward, Ball Playing Defender, Regista, Sweeper Keeper* vb.).
   * Doğal, Yetkin veya Zayıf olduğu mevkileri hesaba katan mevki çarpanı ve 2D **Saha Haritası (Pitch Map)**.
   * 6 ana eksende karşılaştırmalı **Altıgen Radar Grafiği**.

4. **🕵️ Gizli Özellikler & Karakter Sınıflandırması:**
   * **Tutarlılık (Consistency)**, **Önemli Maçlar (Important Matches)**, **Sakatlık Eğilimi (Injury Proneness)**, **Çirkeflik (Dirtiness)**, **Çok Yönlülük (Versatility)**.
   * **Resmi FM Kişilik Analizi:** *Örnek Vatandaş (Model Citizen)*, *Örnek Profesyonel (Model Professional)*, *Mükemmeliyetçi (Perfectionist)*, *Kararlı (Resolute)*, *Çelik İradeli (Iron Willed)* vb.
   * **Türkçe & Aksan Duyarsız Arama:** `leao`, `martin`, `cubarsi`, `vinlof`, `baris` yazarak aksanlı veya Türkçe karakterli oyuncuları anında bulma.
   * **Tam Veritabanı İzleme Listesi (Shortlist):** Yıldızladığınız oyuncuları 26.000+ oyunculuk veritabanı genelinde tek listede filtreleme.

---

## 🛠️ Kaynak Koddan Çalıştırma ve DMG Paketleme

### Geliştirici Modunda Başlatma
```bash
./run.sh
```

### macOS `.app` ve `.dmg` Paketi Oluşturma
```bash
./build_dmg.sh
```
Bu komut:
1. React 19 + TypeScript arayüzünü (`frontend/dist`) derler.
2. Yerel macOS `Cocoa + WKWebView` masaüstü ikilisini (`swiftc`) ve özel `AppIcon.icns` ikonunu oluşturur.
3. **`FM 2027 Scout.app`** ve **`FM-2027-Scout-Mac.dmg`** kurulum kalıbını üretir.

---

## 🧱 Teknik Mimari

* **Backend:** Python 3 + FastAPI + Uvicorn + `fmsave`
* **Scout & Projeksiyon Algoritması:** `backend/scout_engine.py`
* **Kayıt Yöneticisi & Auto-Watch:** `backend/save_reader.py`
* **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS + Lucide Icons
* **macOS Masaüstü Kabuğu:** Native Swift (`Cocoa` & `WebKit`) + `hdiutil` DMG Builder (`build_dmg.sh`)
