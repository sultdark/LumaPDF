# Build a signed APK with a user-local certificate and a Windows-protected password.
$ErrorActionPreference = 'Stop'
$folder = Join-Path $env:LOCALAPPDATA 'LumaPDF\AndroidSigning'
$keystore = Join-Path $folder 'luma.p12'
$secret = Join-Path $folder 'password.dpapi'
$tool = Join-Path $env:JAVA_HOME 'bin\keytool.exe'
if (-not (Test-Path -LiteralPath $tool)) { throw 'Set JAVA_HOME to a JDK 17 installation first.' }
if (-not (Test-Path -LiteralPath $folder)) {
    New-Item -ItemType Directory -Path $folder | Out-Null
}
if ((Test-Path -LiteralPath $keystore) -and -not (Test-Path -LiteralPath $secret)) {
    throw 'Signing password missing. Restore the original signing credentials.'
}
if (-not (Test-Path -LiteralPath $secret)) {
    $random = [byte[]]::new(32)
    $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
    $generator.GetBytes($random)
    $generator.Dispose()
    $secure = ConvertTo-SecureString ([Convert]::ToBase64String($random)) -AsPlainText -Force
    ConvertFrom-SecureString $secure | Set-Content -LiteralPath $secret -Encoding ASCII -NoNewline
    [Array]::Clear($random,0,$random.Length)
}
$protectedPassword = Get-Content -LiteralPath $secret -Raw | ConvertTo-SecureString
$env:LUMA_STORE_PASS = [Net.NetworkCredential]::new('', $protectedPassword).Password
$env:LUMA_KEYSTORE = $keystore
$env:LUMA_KEY_ALIAS = 'luma'
try {
    if (-not (Test-Path -LiteralPath $keystore)) {
        & $tool -genkeypair -alias luma -keyalg RSA -keysize 3072 -validity 12000 -storetype PKCS12 -dname 'CN=Luma PDF, O=Sult' -keystore $keystore -storepass:env LUMA_STORE_PASS -keypass:env LUMA_STORE_PASS
        if ($LASTEXITCODE -ne 0) { throw 'Could not create the signing certificate.' }
    }
    & python (Join-Path $PSScriptRoot 'build.py')
    if ($LASTEXITCODE -ne 0) { throw 'Android build failed.' }
} finally {
    $env:LUMA_STORE_PASS = $null
    $env:LUMA_KEYSTORE = $null
    $env:LUMA_KEY_ALIAS = $null
}
