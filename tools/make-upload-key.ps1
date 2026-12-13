# Makes the Play Store upload key (Docs/android.md). Run it yourself: it asks for
# the password, and only the key file and android/keystore.properties keep it.
param(
  [string]$KeyDir = 'D:\Dev\keys',
  [string]$Properties = (Join-Path $PSScriptRoot '..\android\keystore.properties'),
  [string]$Keytool = 'D:\Android Studio\jbr\bin\keytool.exe'
)
$ErrorActionPreference = 'Stop'

function Read-Secret([string]$Prompt) {
  $secure = Read-Host $Prompt -AsSecureString
  $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
}

$keyFile = Join-Path $KeyDir 'herotown-upload.jks'
if (-not (Test-Path -LiteralPath $Keytool)) { Write-Host "keytool을 찾을 수 없습니다: $Keytool"; exit 1 }
if (Test-Path -LiteralPath $keyFile) { Write-Host "이미 서명 키가 있어 멈춥니다: $keyFile"; exit 1 }
if (Test-Path -LiteralPath $Properties) { Write-Host "이미 설정 파일이 있어 멈춥니다: $Properties"; exit 1 }

Write-Host '서명 키 비밀번호를 정하세요. 영문, 숫자, ! @ # % ^ * _ - . 로 8자 이상입니다.'
Write-Host '입력하는 글자는 * 로 보입니다.'
$first = $null
while (-not $first) {
  $first = Read-Secret '비밀번호'
  if ($first -notmatch '^[A-Za-z0-9!@#%^*_.\-]{8,}$') { Write-Host '쓸 수 없는 글자가 있거나 8자보다 짧습니다. 다시 정해 주세요.'; $first = $null; continue }
  if ((Read-Secret '비밀번호 한 번 더') -cne $first) { Write-Host '두 비밀번호가 다릅니다. 다시 넣어 주세요.'; $first = $null }
}

New-Item -ItemType Directory -Force -Path $KeyDir | Out-Null
$env:HEROTOWN_KEY_PASS = $first
try {
  & $Keytool -genkeypair -keystore $keyFile -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 -validity 10950 -dname 'CN=Novelsoft, O=Novelsoft, C=KR' '-storepass:env' HEROTOWN_KEY_PASS '-keypass:env' HEROTOWN_KEY_PASS
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $keyFile)) { Write-Host '서명 키를 만들지 못했습니다.'; exit 1 }
} finally {
  Remove-Item Env:HEROTOWN_KEY_PASS
}
# .properties reads a backslash as an escape, so the path uses slashes.
$lines = "storeFile=$($keyFile -replace '\\', '/')", "storePassword=$first", 'keyAlias=upload', "keyPassword=$first"
Set-Content -LiteralPath $Properties -Value $lines -Encoding ascii

Write-Host ''
Write-Host "다 됐습니다. 서명 키: $keyFile"
Write-Host '이 파일과 비밀번호를 다른 곳(USB, 비밀번호 관리자 등)에도 꼭 보관하세요.'
