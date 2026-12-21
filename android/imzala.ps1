# Play'e yüklenecek AAB'yi imzalar. İlk çalıştırmada imza anahtarını da oluşturur.
# Şifreyi keytool ve jarsigner sorar; hiçbir yere kaydedilmez.
$ErrorActionPreference = 'Stop'
$java = if ($env:JAVA_HOME) { $env:JAVA_HOME } else { (Get-ChildItem 'C:\Program Files\Java' -Directory -Filter 'jdk*' | Sort-Object Name | Select-Object -Last 1).FullName }
$aab = Join-Path $PSScriptRoot 'app\build\outputs\bundle\release\app-release.aab'
$cikti = Join-Path $PSScriptRoot 'KelimeDestesi-imzali.aab'
$klasor = Join-Path $env:USERPROFILE 'kelime-destesi-anahtar' # Belgeler'i Windows'un fidye yazılımı koruması kilitleyebilir
$anahtar = Join-Path $klasor 'yukleme-anahtari.jks'
if (-not (Test-Path $aab)) { throw "Önce derle: .\gradlew.bat bundleRelease" }
if (-not (Test-Path $anahtar)) {
    New-Item -ItemType Directory -Force $klasor | Out-Null
    Write-Host "Yeni imza anahtarı oluşturuluyor. Bir şifre belirle ve sakla (en az 6 karakter)."
    & "$java\bin\keytool.exe" -genkeypair -keystore $anahtar -alias yukleme -keyalg RSA -keysize 4096 -validity 10000 -dname 'CN=Kelime Destesi'
    if ($LASTEXITCODE) { throw 'Anahtar oluşturulamadı.' }
}
& "$java\bin\jarsigner.exe" -keystore $anahtar -sigalg SHA256withRSA -digestalg SHA-256 -signedjar $cikti $aab yukleme
if ($LASTEXITCODE) { throw 'İmzalanamadı.' }
Write-Host "Hazır: $cikti"
Write-Host "Anahtarı yedekle: $anahtar"
