# Obsidian Engine — Start Both Servers
Write-Host "Engine Starting" -ForegroundColor Cyan

# Start FastAPI backend
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\backend'; python -m uvicorn main:app --reload --port 8000" -WindowStyle Normal

# Wait a moment for backend to boot
Start-Sleep -Seconds 3

# Start Vite frontend
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\frontend'; npm run dev" -WindowStyle Normal

Write-Host ""
Write-Host "✅ Both servers starting up!" -ForegroundColor Green
Write-Host "   Backend  → http://localhost:8000" -ForegroundColor Magenta
Write-Host "   Frontend → http://localhost:5173" -ForegroundColor Magenta
Write-Host ""
Write-Host "⚠  Remember to add your TMDB API key to backend\.env" -ForegroundColor Yellow
