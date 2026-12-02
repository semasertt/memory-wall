# DevFest Memory Wall · "The Story You Made" 🎬

DevFest Adana 2026 (11 Aralık 2026, Çukurova Üniversitesi Mithat Özsan Amfisi) için katılımcıların fotoğraflarından oluşan, gün sonunda sürpriz olarak oynatılan sinematik özet.

## Sayfalar

| Adres | Kim kullanır | Ne yapar |
|---|---|---|
| `/` | Katılımcılar (QR ile) | "Bugünden bir anı bırak" → kamera → çek → gönder → teşekkür → istersen bir tane daha |
| `/qr` | Perde | Büyük QR kod + davet metni. Etkinlik başında açılır |
| `/admin` | Organizatörler | Gelen fotoğrafları canlı görme, gizleme/gösterme, silme; duvarda öne çıkacak en fazla 6 fotoğrafı sırasıyla seçme |
| `/show` | Organizatörler (perde) | Gün sonu gösterimi: giriş animasyonu (GDG logosu → We created the event… → Generate Memories → mavi ışık dalgası) → akan fotoğraf galerisi (arada bir kare öne gelip büyür) → kapanış cümleleri, THE STORY YOU MADE, DevFest Adana ve GDG Adana logoları. Giriş ve kapanış `js/story.js` içinde ekran çözünürlüğünde çizilir. Yeni yüklenen fotoğraflar duvara canlı eklenir. Giriş yapmadan önizleme: `/show?demo` |

Fotoğraflar gün boyunca katılımcılara **gösterilmez**. Okuma yetkisi yalnızca adminlerde vardır.

## Kurulum

1. **Firebase projesi oluştur:** [console.firebase.google.com](https://console.firebase.google.com)
2. **Web app ekle:** Project settings → Your apps → `</>`. Çıkan config'i [public/js/firebase.js](public/js/firebase.js) içine yapıştır. Proje ID'sini [.firebaserc](.firebaserc) dosyasına yaz.
3. **Authentication:** Sign-in method altında **Anonymous** ve **Google** sağlayıcılarını aç.
4. **Firestore Database:** Oluştur (bölge: `europe-west1` ya da `europe-west3`).
5. **Storage:** Oluştur. ⚠️ Yeni Storage bucket'ları **Blaze** (kullandıkça öde) planı gerektirir. Ücretsiz kota bu etkinlik için fazlasıyla yeterli, ama kart tanımlamak gerekiyor.
6. **Adminleri ekle:** Firestore'da `admins` koleksiyonu oluştur ve her organizatör için **doküman ID'si e-posta adresi olan** bir doküman ekle (içi boş olabilir, ör. `admins/ali@gmail.com`).
7. **Yayınla:**
   ```bash
   npx firebase-tools login
   npx firebase-tools deploy
   ```
   Storage kuralları Firestore'u okuduğu için ilk deploy'da çıkan izin sorusuna **Yes** de.
8. **Müzik (opsiyonel):** `public/assets/music.mp3` olarak koy ya da gösterim ekranında dosya seç. Gösterim temposu müzik süresine göre otomatik ayarlanır.

## Yerelde deneme

Kameranın çalışması için HTTPS ya da `localhost` gerekir:

```bash
npx firebase-tools serve --only hosting
```

Ardından `http://localhost:5000` adresini aç. Telefondan test etmek için deploy edip gerçek adresi kullanmak en kolayı.

## Gösterim günü

- Gösterimi açacağın bilgisayarda `/show` sayfasını önceden açıp Google ile giriş yap. "X anı hazır" yazınca **Gösterimi başlat**'a bas (tam ekran açılır).
- Öncesinde `/admin` üzerinden uygunsuz fotoğrafları gizle. Gizlenenler duvardan kalkar.
- Kısayollar: **Boşluk** duraklat, **R** girişi baştan oynat, **W** doğrudan duvara geç, **O** kapanışa geç.
- Fotoğraf az ise duvarı doldurmak için tekrar edilir. Duvar ayarları (sıra yüksekliği, hız, eğim, öne çıkan kareler): `public/js/wall.js` dosyasının başı.
