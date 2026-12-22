# NOCTIS · Ders Dağıtım Stüdyosu

Neon gece temalı, modern haftalık ders dağıtım uygulaması. Eski **Progmatic** (2005-2006, Delphi) programının işlevlerini sıfırdan, özgün ve lüks bir arayüzle yeniden yorumlar. Orijinal programa hiç dokunulmamıştır.

## Neler var?

- **Tanımlar:** Dersler, öğretmenler, sınıflar, derslikler (tam ekle / düzenle / sil)
- **Atamalar:** Sınıf–ders–öğretmen–derslik atamaları, ortak ders (çoklu sınıf) desteği
- **Ders Programı:** Haftalık ızgara, sürükle-bırak yerleştirme, sınıf / öğretmen / derslik görünümleri
- **Otomatik Planlama:** Kısıt tabanlı dağıtım motoru (öğretmen, sınıf, derslik çakışması; günlük limitler; blok dersler)
- **Raporlar:** Sınıf / öğretmen / derslik el programları, ek ders çizelgesi, genel özet, yazdırma
- **Ayarlar:** Kurum bilgileri, gün ve saat yapısı, neon paletler, JSON yedekleme / geri yükleme

## Çalıştırma

Geliştirme:

```powershell
npm install
npm start
```

Test:

```powershell
npm run smoke
```

Paketleme:

```powershell
npm run package    # klasör çıktısı: dist/Noctis-win32-x64/Noctis.exe
npm run portable   # tek dosya: dist-portable/Noctis-Portable-1.0.0.exe
```

## Teknoloji

- Electron (masaüstü kabuk, yerel dosya kaydı)
- Vanilla HTML / CSS / JavaScript (derleme adımı yok)
- Yerel veri: `%APPDATA%\Noctis\noctis-data.json`

## Notlar

- Uygulama tamamen çevrimdışı çalışır; veriler bilgisayarınızdan çıkmaz.
- Orijinal Progmatic verileri (`.ydk` / `.PRG`) içe aktarılmaz; yeni uygulama temiz bir çalışma alanıyla başlar ve örnek veri içerir.
- Masaüstündeki `Noctis.exe` taşınabilir sürümdür; çift tıklayarak çalıştırabilirsiniz.
