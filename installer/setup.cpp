#ifndef UNICODE
#define UNICODE
#endif
#ifndef _UNICODE
#define _UNICODE
#endif
#define WIN32_LEAN_AND_MEAN

#include <windows.h>
#include <shlobj.h>
#include <string>

static std::wstring GetExeDir() {
    wchar_t buf[MAX_PATH * 2];
    DWORD len = GetModuleFileNameW(nullptr, buf, MAX_PATH * 2);
    std::wstring path(buf, len);
    size_t slash = path.find_last_of(L"\\/");
    return (slash != std::wstring::npos) ? path.substr(0, slash) : L".";
}

static bool FileExists(const std::wstring& path) {
    DWORD attr = GetFileAttributesW(path.c_str());
    return attr != INVALID_FILE_ATTRIBUTES && !(attr & FILE_ATTRIBUTE_DIRECTORY);
}

static bool WriteTempScript(const std::wstring& path, const std::string& content) {
    HANDLE h = CreateFileW(path.c_str(), GENERIC_WRITE, 0, nullptr, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr);
    if (h == INVALID_HANDLE_VALUE) return false;
    DWORD written = 0;
    BOOL ok = WriteFile(h, content.data(), static_cast<DWORD>(content.size()), &written, nullptr);
    CloseHandle(h);
    return ok && written == content.size();
}

int WINAPI wWinMain(HINSTANCE, HINSTANCE, PWSTR, int) {
    int ans = MessageBoxW(
        nullptr,
        L"Üdvözöl a MatLap Telepítő!\n\n"
        L"A program telepítésre kerül a következő mappába:\n"
        L"%LOCALAPPDATA%\\MatLap\\App\n\n"
        L"Létrehozza az Asztal és Start Menü parancsikonokat, beállítja a .matlap fájltársítást és az automatikus frissítőt.\n\n"
        L"Elindítod a telepítést?",
        L"MatLap Telepítő (v1.2.0)",
        MB_YESNO | MB_ICONQUESTION | MB_DEFBUTTON1);

    if (ans != IDYES) return 0;

    std::wstring exeDir = GetExeDir();
    std::wstring localInstallScript = exeDir + L"\\installer\\Install-MatLap.ps1";

    wchar_t tmpDir[MAX_PATH];
    GetTempPathW(MAX_PATH, tmpDir);
    std::wstring psPath = std::wstring(tmpDir) + L"matlap_web_install.ps1";

    std::wstring cmd;
    if (FileExists(localInstallScript) && FileExists(exeDir + L"\\MatLap.exe")) {
        // Offline / local install from repo folder
        cmd = L"powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"" + localInstallScript + L"\"";
    } else {
        // Standalone web installer: downloads latest MatLap from GitHub and runs Install-MatLap.ps1
        const std::string script =
            "$ErrorActionPreference = 'Stop'\r\n"
            "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12\r\n"
            "$tmp = Join-Path $env:TEMP ('matlap_setup_' + [guid]::NewGuid().ToString('N'))\r\n"
            "New-Item -ItemType Directory -Path $tmp -Force | Out-Null\r\n"
            "$zip = Join-Path $tmp 'matlap.zip'\r\n"
            "Invoke-WebRequest -Uri 'https://github.com/Akos0717/MatLap/archive/refs/heads/main.zip' -OutFile $zip -UseBasicParsing -TimeoutSec 60\r\n"
            "Expand-Archive -Path $zip -DestinationPath $tmp -Force\r\n"
            "$src = (Get-ChildItem -Path $tmp -Directory | Select-Object -First 1).FullName\r\n"
            "& (Join-Path $src 'installer\\Install-MatLap.ps1')\r\n"
            "Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue\r\n";

        if (!WriteTempScript(psPath, script)) {
            MessageBoxW(nullptr, L"Nem sikerült előkészíteni a telepítőt.", L"MatLap Telepítő", MB_ICONERROR);
            return 1;
        }
        cmd = L"powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"" + psPath + L"\"";
    }

    STARTUPINFOW si = {};
    si.cb = sizeof(si);
    si.dwFlags = STARTF_USESHOWWINDOW;
    si.wShowWindow = SW_HIDE;
    PROCESS_INFORMATION pi = {};

    if (!CreateProcessW(nullptr, &cmd[0], nullptr, nullptr, FALSE, CREATE_NO_WINDOW, nullptr, nullptr, &si, &pi)) {
        MessageBoxW(nullptr, L"Nem sikerült elindítani a telepítési folyamatot.", L"MatLap Telepítő", MB_ICONERROR);
        return 1;
    }

    WaitForSingleObject(pi.hProcess, INFINITE);
    DWORD exitCode = 1;
    GetExitCodeProcess(pi.hProcess, &exitCode);
    CloseHandle(pi.hProcess);
    CloseHandle(pi.hThread);
    DeleteFileW(psPath.c_str());

    if (exitCode == 0) {
        MessageBoxW(
            nullptr,
            L"A MatLap sikeresen telepítve lett!\nElérheted az Asztalról, a Start Menüből, és a .matlap fájlokra duplán kattintva.",
            L"MatLap Telepítő",
            MB_OK | MB_ICONINFORMATION);
        return 0;
    } else {
        MessageBoxW(
            nullptr,
            L"Hiba történt a telepítés során. Ellenőrizd az internetkapcsolatot, majd próbáld újra.",
            L"MatLap Telepítő",
            MB_OK | MB_ICONERROR);
        return 1;
    }
}
