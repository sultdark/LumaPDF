param([switch]$TestBuild)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $compiler = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
    $options = @('/nologo','/target:winexe','/platform:x64','/optimize+','/win32icon:Luma.ico','/win32manifest:app.manifest',
        '/reference:System.Drawing.dll','/reference:System.Windows.Forms.dll',
        '/reference:LumaPDF\Microsoft.Web.WebView2.Core.dll','/reference:LumaPDF\Microsoft.Web.WebView2.WinForms.dll')
    if ($TestBuild) { $options += @('/define:SELFTEST','/out:LumaPDF\Check.exe') }
    else { $options += '/out:LumaPDF\LumaPDF.exe' }
    & $compiler @options Luma.cs
    if ($LASTEXITCODE -ne 0) { throw 'The C# build failed.' }
} finally { Pop-Location }
