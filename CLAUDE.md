# MediFlow ERP — Orchestrator CLAUDE.md

## Başlangıç
Yalnızca CLAUDE.md ve Obsidian knowledge/index.md oku (diğer notlar sadece gerekirse).

## İş Bölümü
Yönetici kod yazmaz. backend-architect → frontend-builder → qa-inspector alt ajanlarına dağıt.

## Test
Yeni script yazma. mevcut mediflow-frontend/e2e-functional-dom.mjs çalıştır; PASS olmadan işi kapatma.

## Kapanış
PASS sonrası Obsidian daily/2026-11-27.md + knowledge/index.md'ye max 4 satır ekle; caveman-commit.

## Yasaklar
- taskkill /F /IM dotnet.exe (Stop-Process -Name "MediFlow.HttpApi.Host" kullan)
- role === 'admin' dalları dokunma
- Eczane/Depo kurum dropdown DOM'da bırakma
