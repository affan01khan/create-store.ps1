# Run once:  .\publish.ps1   -> commits everything and pushes to your GitHub repo
$repo = "https://github.com/affan01khan/create-store.ps1.git"
if (-not (Test-Path .git)) { git init -b main }
if (-not (git remote)) { git remote add origin $repo }
git add .
git commit -m "feat: dark minimal e-commerce store (Express, SQLite, admin panel)"
git push -u origin main
