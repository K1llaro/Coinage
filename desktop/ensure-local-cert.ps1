$ErrorActionPreference = "Stop"

$dir = $env:CENTURO_TLS_DIR
$password = $env:CENTURO_TLS_PASSWORD
if ([string]::IsNullOrWhiteSpace($dir) -or [string]::IsNullOrWhiteSpace($password)) {
    throw "CENTURO_TLS_DIR and CENTURO_TLS_PASSWORD are required."
}

New-Item -ItemType Directory -Path $dir -Force | Out-Null
$pfx = Join-Path $dir "localhost.pfx"
$cer = Join-Path $dir "root.cer"
if (Test-Path $pfx) {
    Remove-Item $pfx -Force
}
if (Test-Path $cer) {
    Remove-Item $cer -Force
}

$root = $null
$leaf = $null
try {
    $root = New-SelfSignedCertificate `
        -Type Custom `
        -Subject "CN=Centuro Local Root" `
        -KeyAlgorithm RSA `
        -KeyLength 2048 `
        -HashAlgorithm SHA256 `
        -KeyExportPolicy Exportable `
        -KeyUsage CertSign, CRLSign `
        -KeyUsageProperty Sign `
        -TextExtension @("2.5.29.19={text}ca=true&pathlength=1") `
        -CertStoreLocation "Cert:\CurrentUser\My" `
        -NotAfter (Get-Date).AddYears(10)

    $leaf = New-SelfSignedCertificate `
        -Type Custom `
        -Subject "CN=localhost" `
        -DnsName "localhost", "127.0.0.1" `
        -Signer $root `
        -KeyAlgorithm RSA `
        -KeyLength 2048 `
        -HashAlgorithm SHA256 `
        -KeyExportPolicy Exportable `
        -KeyUsage DigitalSignature, KeyEncipherment `
        -TextExtension @("2.5.29.37={text}1.3.6.1.5.5.7.3.1") `
        -CertStoreLocation "Cert:\CurrentUser\My" `
        -NotAfter (Get-Date).AddYears(5)

    $securePassword = ConvertTo-SecureString -String $password -AsPlainText -Force
    Export-PfxCertificate -Cert $leaf -FilePath $pfx -Password $securePassword | Out-Null
    Export-Certificate -Cert $root -FilePath $cer | Out-Null

    $trusted = Get-ChildItem "Cert:\CurrentUser\Root" |
        Where-Object { $_.Thumbprint -eq $root.Thumbprint }
    if (-not $trusted) {
        Import-Certificate -FilePath $cer -CertStoreLocation "Cert:\CurrentUser\Root" | Out-Null
    }

    Write-Output "Created local HTTPS certificate for localhost."
}
finally {
    if ($root) {
        Remove-Item ("Cert:\CurrentUser\My\" + $root.Thumbprint) -Force -ErrorAction SilentlyContinue
    }
    if ($leaf) {
        Remove-Item ("Cert:\CurrentUser\My\" + $leaf.Thumbprint) -Force -ErrorAction SilentlyContinue
    }
}
