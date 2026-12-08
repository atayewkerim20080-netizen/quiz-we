# Auto-start the quiz server and the public tunnel.
# Registered via Startup folder shortcut QuizWebAutoStart.cmd

Set-Location $PSScriptRoot

function Test-Port([int]$port) {
  try {
    $client = New-Object System.Net.Sockets.TcpClient
    $client.Connect('127.0.0.1', $port)
    $client.Close()
    return $true
  } catch {
    return $false
  }
}

if (-not (Test-Port 3000)) {
  Start-Process -FilePath 'cmd.exe' -ArgumentList '/c npm start' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden
}

Start-Sleep -Seconds 3

$tunnelRunning = Get-CimInstance Win32_Process | Where-Object {
  $_.CommandLine -like '*localtunnel*--port*3000*'
}

if (-not $tunnelRunning) {
  Start-Process `
    -FilePath 'cmd.exe' `
    -ArgumentList '/c npx --yes localtunnel --port 3000 --subdomain quiz-vad-2026-final' `
    -WorkingDirectory $PSScriptRoot `
    -WindowStyle Hidden `
    -RedirectStandardOutput "$PSScriptRoot\public-url.txt"
}

Start-Sleep -Seconds 6
Write-Output 'Server and tunnel are up.'
if (Test-Path "$PSScriptRoot\public-url.txt") {
  Get-Content "$PSScriptRoot\public-url.txt" -Tail 3
}
