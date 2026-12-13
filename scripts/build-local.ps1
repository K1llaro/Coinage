$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$release = Join-Path $root "release"
$stage = Join-Path $release "Centuro"
$zip = Join-Path $release "Centuro-Windows.zip"
$webView = Join-Path $root "desktop\webview2"
$csc = Join-Path $env:WINDIR "Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $csc)) {
    $csc = Join-Path $env:WINDIR "Microsoft.NET\Framework\v4.0.30319\csc.exe"
}
if (-not (Test-Path $csc)) {
    throw "The .NET Framework C# compiler was not found."
}

Write-Host "1/5 Building the Next.js standalone app..."
$env:CENTURO_STANDALONE = "1"
Push-Location $root
try {
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) {
        throw "next build failed with exit code $LASTEXITCODE."
    }
} finally {
    Pop-Location
}

if (-not (Test-Path (Join-Path $root ".next\standalone\server.js"))) {
    throw "The standalone server was not created. Check next.config.ts."
}

Write-Host "2/5 Staging the app..."
if (Test-Path $stage) {
    Remove-Item -Path $stage -Recurse -Force
}
New-Item -ItemType Directory -Path (Join-Path $stage "app") -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $stage "node") -Force | Out-Null

Copy-Item -Path (Join-Path $root ".next\standalone\*") `
    -Destination (Join-Path $stage "app") -Recurse -Force
New-Item -ItemType Directory -Path (Join-Path $stage "app\.next\static") -Force | Out-Null
Copy-Item -Path (Join-Path $root ".next\static\*") `
    -Destination (Join-Path $stage "app\.next\static") -Recurse -Force
Copy-Item -Path (Join-Path $root "public") `
    -Destination (Join-Path $stage "app\public") -Recurse -Force
Copy-Item -Path (Join-Path $root "desktop\callback-relay.js") `
    -Destination (Join-Path $stage "app\callback-relay.js") -Force
Copy-Item -Path (Join-Path $root "desktop\ensure-local-cert.ps1") `
    -Destination (Join-Path $stage "ensure-local-cert.ps1") -Force
Copy-Item -Path (Join-Path $root "desktop\README-WINDOWS.txt") `
    -Destination (Join-Path $stage "README.txt") -Force

$node = (Get-Command node.exe -ErrorAction Stop).Source
Copy-Item -Path $node -Destination (Join-Path $stage "node\node.exe") -Force

$webViewFiles = @(
    "Microsoft.Web.WebView2.Core.dll",
    "Microsoft.Web.WebView2.WinForms.dll",
    "WebView2Loader.dll"
)
foreach ($file in $webViewFiles) {
    $source = Join-Path $webView $file
    if (-not (Test-Path $source)) {
        throw "The WebView2 SDK file $file is missing from desktop\webview2."
    }
    Copy-Item -Path $source -Destination (Join-Path $stage $file) -Force
}
Copy-Item -Path (Join-Path $webView "LICENSE.txt") `
    -Destination (Join-Path $stage "WEBVIEW2-LICENSE.txt") -Force
Copy-Item -Path (Join-Path $webView "NOTICE.txt") `
    -Destination (Join-Path $stage "WEBVIEW2-NOTICE.txt") -Force

$notice = @"
Centuro includes the Node.js runtime.

Node.js is licensed under the MIT license.
https://github.com/nodejs/node/blob/main/LICENSE

Centuro uses the Microsoft WebView2 SDK. See WEBVIEW2-LICENSE.txt and
WEBVIEW2-NOTICE.txt in this folder.

Centuro itself is a private, local application.
"@
Set-Content -Path (Join-Path $stage "THIRD_PARTY_NOTICES.txt") `
    -Value $notice -Encoding UTF8

Write-Host "3/5 Copying the app icon..."
$iconPath = Join-Path $stage "Centuro.ico"
$sourceIcon = Join-Path $root "desktop\Centuro.ico"
if (-not (Test-Path $sourceIcon)) {
    throw "The Centuro icon is missing. Run npm run icons first."
}
Copy-Item -Path $sourceIcon -Destination $iconPath -Force

Write-Host "4/5 Building the launcher..."
$exePath = Join-Path $stage "Centuro.exe"
$sourcePath = Join-Path $root "desktop\CenturoLauncher.cs"
$windowPath = Join-Path $root "desktop\CenturoWindow.cs"
$compilerArgs = @(
    "/nologo",
    "/target:winexe",
    "/platform:x64",
    "/out:$exePath",
    "/win32icon:$iconPath",
    "/reference:System.dll",
    "/reference:System.Core.dll",
    "/reference:System.Drawing.dll",
    "/reference:System.Windows.Forms.dll",
    "/reference:$(Join-Path $webView "Microsoft.Web.WebView2.Core.dll")",
    "/reference:$(Join-Path $webView "Microsoft.Web.WebView2.WinForms.dll")",
    $sourcePath,
    $windowPath
)
& $csc $compilerArgs
if ($LASTEXITCODE -ne 0 -or -not (Test-Path $exePath)) {
    throw "The Centuro launcher did not compile."
}

Write-Host "5/5 Creating the ZIP..."
if (Test-Path $zip) {
    Remove-Item -Path $zip -Force
}
Compress-Archive -Path (Join-Path $stage "*") -DestinationPath $zip `
    -CompressionLevel Optimal
if (-not (Test-Path $zip)) {
    throw "The ZIP was not created."
}

$size = [math]::Round((Get-Item $zip).Length / 1MB, 1)
Write-Host ""
Write-Host "Done: $zip ($size MB)"
Write-Host "Unzip it and double-click Centuro.exe."
