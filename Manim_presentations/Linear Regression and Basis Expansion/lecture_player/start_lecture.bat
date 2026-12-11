@echo off
rem Opens the lecture in Chrome.  Keys: Right/PageDown = next, Left/PageUp = back, Space = pause,
rem G = jump to a beat, F = full screen, B = black screen, P = open the presenter window.
rem With a projector: press P, drag THIS (audience) window onto the projector, click it, press F.
cd /d "%~dp0"
set "URL=file:///%CD:\=/%/index.html"
set "CHROME="
for %%P in ("%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" "%LocalAppData%\Google\Chrome\Application\chrome.exe") do if exist %%P set "CHROME=%%~P"
if defined CHROME (
  start "" "%CHROME%" --autoplay-policy=no-user-gesture-required --disable-features=CalculateNativeWinOcclusion --user-data-dir="%TEMP%\lecture_chrome" "%URL%"
) else (
  start "" "%URL%"
)
