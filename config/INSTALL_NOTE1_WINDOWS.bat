@echo off

title RPG Pack v24.31.2 — PvP + Boss RNG + Dungeon XP + Quests Installer

cd /d "%~dp0"

echo ============================================================================

echo   RPG Pack v24.31.2 — Complete Update + FTB Quests (Zero-Python Setup)

echo ============================================================================

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0apply_note1_patches.ps1"

echo.

pause

