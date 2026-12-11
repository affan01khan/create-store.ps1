# Run in the VS Code terminal:  .\setup.ps1
# Installs dependencies, creates .env, then starts the store at http://localhost:3000
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "Node.js is not installed. Get the LTS version from https://nodejs.org then re-run." -ForegroundColor Red; exit 1
}
if (-not (Test-Path .env)) { Copy-Item .env.example .env; Write-Host "Created .env (edit JWT_SECRET and admin password)" }
npm install
npm start
