@echo off
title Sinhala Story Voice Studio
cd /d "%~dp0"
echo Starting Sinhala Story Voice Studio on http://localhost:3000...
start http://localhost:3000
node server/index.js
