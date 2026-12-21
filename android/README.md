# Kelime Destesi, Android

Oyun dosyaları burada değil, reponun kökündedir; her derlemede oradan alınır.

- Gerekenler: JDK 17+, Android SDK (platform 37). En kolayı `android` klasörünü Android Studio ile açmak.
- Deneme APK'sı: `.\gradlew.bat assembleDebug`
- Play paketi: `.\gradlew.bat bundleRelease`, ardından `.\imzala.ps1`
- Her Play yüklemesinden önce `app/build.gradle` içindeki `versionCode` bir artırılır.
- İmza anahtarı repoya konmaz. Kullanıcı klasöründeki (`%USERPROFILE%`) `kelime-destesi-anahtar` klasörünü yedekle.
