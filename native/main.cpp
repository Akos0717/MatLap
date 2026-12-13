#ifndef UNICODE
#define UNICODE
#endif
#ifndef _UNICODE
#define _UNICODE
#endif
#define WIN32_LEAN_AND_MEAN

#include <windows.h>
#include <objbase.h>
#include <shlobj.h>
#include <shellapi.h>
#include <commdlg.h>
#include <dwmapi.h>
#include <string>
#include <vector>
#include <algorithm>
#include <atomic>
#include <thread>

// ===== Minimal WebView2 COM Interfaces (ABI-stable since WebView2 1.0) =====
struct ICoreWebView2Settings;
struct ICoreWebView2;
struct ICoreWebView2Controller;
struct ICoreWebView2Environment;
struct ICoreWebView2WebMessageReceivedEventArgs;
struct ICoreWebView2WebMessageReceivedEventHandler;
struct ICoreWebView2CallDevToolsProtocolMethodCompletedHandler;
struct ICoreWebView2CreateCoreWebView2ControllerCompletedHandler;
struct ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler;

static const GUID IID_EnvCompletedHandler =
    {0x4e8a3389, 0xc9d8, 0x4bd2, {0xb6, 0xb5, 0x12, 0x4f, 0xee, 0x6c, 0xc1, 0x4d}};
static const GUID IID_CtrlCompletedHandler =
    {0x6c4819f3, 0xc9b7, 0x4260, {0x81, 0x27, 0xc9, 0xf5, 0xbd, 0xe7, 0xf6, 0x8c}};
static const GUID IID_WebMessageReceivedHandler =
    {0x57213f19, 0x00e6, 0x49fa, {0x8e, 0x07, 0x89, 0x8e, 0xa0, 0x1e, 0xcb, 0xd2}};
static const GUID IID_DevToolsCompletedHandler =
    {0x5c4889f0, 0x5ef6, 0x4c5a, {0x95, 0x2c, 0xd8, 0xf1, 0xb9, 0x2d, 0x05, 0x74}};

struct ICoreWebView2CallDevToolsProtocolMethodCompletedHandler : public IUnknown {
    virtual HRESULT STDMETHODCALLTYPE Invoke(HRESULT errorCode, LPCWSTR returnObjectAsJson) = 0;
};

struct ICoreWebView2WebMessageReceivedEventArgs : public IUnknown {
    virtual HRESULT STDMETHODCALLTYPE get_Source(LPWSTR* source) = 0;
    virtual HRESULT STDMETHODCALLTYPE get_WebMessageAsJson(LPWSTR* webMessageAsJson) = 0;
    virtual HRESULT STDMETHODCALLTYPE TryGetWebMessageAsString(LPWSTR* webMessageAsString) = 0;
};

struct ICoreWebView2WebMessageReceivedEventHandler : public IUnknown {
    virtual HRESULT STDMETHODCALLTYPE Invoke(ICoreWebView2* sender, ICoreWebView2WebMessageReceivedEventArgs* args) = 0;
};

struct ICoreWebView2Settings : public IUnknown {
    virtual HRESULT STDMETHODCALLTYPE get_IsScriptEnabled(BOOL*) = 0;
    virtual HRESULT STDMETHODCALLTYPE put_IsScriptEnabled(BOOL) = 0;
    virtual HRESULT STDMETHODCALLTYPE get_IsWebMessageEnabled(BOOL*) = 0;
    virtual HRESULT STDMETHODCALLTYPE put_IsWebMessageEnabled(BOOL) = 0;
    virtual HRESULT STDMETHODCALLTYPE get_AreDefaultScriptDialogsEnabled(BOOL*) = 0;
    virtual HRESULT STDMETHODCALLTYPE put_AreDefaultScriptDialogsEnabled(BOOL) = 0;
    virtual HRESULT STDMETHODCALLTYPE get_IsStatusBarEnabled(BOOL*) = 0;
    virtual HRESULT STDMETHODCALLTYPE put_IsStatusBarEnabled(BOOL) = 0;
    virtual HRESULT STDMETHODCALLTYPE get_AreDevToolsEnabled(BOOL*) = 0;
    virtual HRESULT STDMETHODCALLTYPE put_AreDevToolsEnabled(BOOL) = 0;
    virtual HRESULT STDMETHODCALLTYPE get_AreDefaultContextMenusEnabled(BOOL*) = 0;
    virtual HRESULT STDMETHODCALLTYPE put_AreDefaultContextMenusEnabled(BOOL) = 0;
};

struct ICoreWebView2 : public IUnknown {
    virtual HRESULT STDMETHODCALLTYPE get_Settings(ICoreWebView2Settings**) = 0;                 // 3
    virtual HRESULT STDMETHODCALLTYPE get_Source(LPWSTR*) = 0;                                   // 4
    virtual HRESULT STDMETHODCALLTYPE Navigate(LPCWSTR uri) = 0;                                 // 5
    virtual HRESULT STDMETHODCALLTYPE NavigateToString(LPCWSTR) = 0;                             // 6
    virtual HRESULT STDMETHODCALLTYPE add_NavigationStarting(IUnknown*, long long*) = 0;         // 7
    virtual HRESULT STDMETHODCALLTYPE remove_NavigationStarting(long long) = 0;                  // 8
    virtual HRESULT STDMETHODCALLTYPE add_ContentLoading(IUnknown*, long long*) = 0;             // 9
    virtual HRESULT STDMETHODCALLTYPE remove_ContentLoading(long long) = 0;                      // 10
    virtual HRESULT STDMETHODCALLTYPE add_SourceChanged(IUnknown*, long long*) = 0;              // 11
    virtual HRESULT STDMETHODCALLTYPE remove_SourceChanged(long long) = 0;                       // 12
    virtual HRESULT STDMETHODCALLTYPE add_HistoryChanged(IUnknown*, long long*) = 0;             // 13
    virtual HRESULT STDMETHODCALLTYPE remove_HistoryChanged(long long) = 0;                      // 14
    virtual HRESULT STDMETHODCALLTYPE add_NavigationCompleted(IUnknown*, long long*) = 0;        // 15
    virtual HRESULT STDMETHODCALLTYPE remove_NavigationCompleted(long long) = 0;                 // 16
    virtual HRESULT STDMETHODCALLTYPE add_FrameNavigationStarting(IUnknown*, long long*) = 0;    // 17
    virtual HRESULT STDMETHODCALLTYPE remove_FrameNavigationStarting(long long) = 0;             // 18
    virtual HRESULT STDMETHODCALLTYPE add_FrameNavigationCompleted(IUnknown*, long long*) = 0;   // 19
    virtual HRESULT STDMETHODCALLTYPE remove_FrameNavigationCompleted(long long) = 0;            // 20
    virtual HRESULT STDMETHODCALLTYPE add_ScriptDialogOpening(IUnknown*, long long*) = 0;        // 21
    virtual HRESULT STDMETHODCALLTYPE remove_ScriptDialogOpening(long long) = 0;                 // 22
    virtual HRESULT STDMETHODCALLTYPE add_PermissionRequested(IUnknown*, long long*) = 0;        // 23
    virtual HRESULT STDMETHODCALLTYPE remove_PermissionRequested(long long) = 0;                 // 24
    virtual HRESULT STDMETHODCALLTYPE add_ProcessFailed(IUnknown*, long long*) = 0;              // 25
    virtual HRESULT STDMETHODCALLTYPE remove_ProcessFailed(long long) = 0;                       // 26
    virtual HRESULT STDMETHODCALLTYPE AddScriptToExecuteOnDocumentCreated(LPCWSTR, IUnknown*) = 0; // 27
    virtual HRESULT STDMETHODCALLTYPE RemoveScriptToExecuteOnDocumentCreated(LPCWSTR) = 0;       // 28
    virtual HRESULT STDMETHODCALLTYPE ExecuteScript(LPCWSTR, IUnknown*) = 0;                     // 29
    virtual HRESULT STDMETHODCALLTYPE CapturePreview(int, IUnknown*, IUnknown*) = 0;             // 30
    virtual HRESULT STDMETHODCALLTYPE Reload() = 0;                                              // 31
    virtual HRESULT STDMETHODCALLTYPE PostWebMessageAsJson(LPCWSTR) = 0;                         // 32
    virtual HRESULT STDMETHODCALLTYPE PostWebMessageAsString(LPCWSTR) = 0;                       // 33
    virtual HRESULT STDMETHODCALLTYPE add_WebMessageReceived(ICoreWebView2WebMessageReceivedEventHandler*, long long*) = 0; // 34
    virtual HRESULT STDMETHODCALLTYPE remove_WebMessageReceived(long long) = 0;                  // 35
    virtual HRESULT STDMETHODCALLTYPE CallDevToolsProtocolMethod(LPCWSTR, LPCWSTR, ICoreWebView2CallDevToolsProtocolMethodCompletedHandler*) = 0; // 36
};

struct ICoreWebView2Controller : public IUnknown {
    virtual HRESULT STDMETHODCALLTYPE get_IsVisible(BOOL*) = 0;
    virtual HRESULT STDMETHODCALLTYPE put_IsVisible(BOOL) = 0;
    virtual HRESULT STDMETHODCALLTYPE get_Bounds(RECT*) = 0;
    virtual HRESULT STDMETHODCALLTYPE put_Bounds(RECT) = 0;
    virtual HRESULT STDMETHODCALLTYPE get_ZoomFactor(double*) = 0;
    virtual HRESULT STDMETHODCALLTYPE put_ZoomFactor(double) = 0;
    virtual HRESULT STDMETHODCALLTYPE add_ZoomFactorChanged(IUnknown*, void*) = 0;
    virtual HRESULT STDMETHODCALLTYPE remove_ZoomFactorChanged(long long) = 0;
    virtual HRESULT STDMETHODCALLTYPE SetBoundsAndZoomFactor(RECT, double) = 0;
    virtual HRESULT STDMETHODCALLTYPE MoveFocus(int) = 0;
    virtual HRESULT STDMETHODCALLTYPE add_MoveFocusRequested(IUnknown*, void*) = 0;
    virtual HRESULT STDMETHODCALLTYPE remove_MoveFocusRequested(long long) = 0;
    virtual HRESULT STDMETHODCALLTYPE add_GotFocus(IUnknown*, void*) = 0;
    virtual HRESULT STDMETHODCALLTYPE remove_GotFocus(long long) = 0;
    virtual HRESULT STDMETHODCALLTYPE add_LostFocus(IUnknown*, void*) = 0;
    virtual HRESULT STDMETHODCALLTYPE remove_LostFocus(long long) = 0;
    virtual HRESULT STDMETHODCALLTYPE add_AcceleratorKeyPressed(IUnknown*, void*) = 0;
    virtual HRESULT STDMETHODCALLTYPE remove_AcceleratorKeyPressed(long long) = 0;
    virtual HRESULT STDMETHODCALLTYPE get_ParentWindow(HWND*) = 0;
    virtual HRESULT STDMETHODCALLTYPE put_ParentWindow(HWND) = 0;
    virtual HRESULT STDMETHODCALLTYPE NotifyParentWindowPositionChanged() = 0;
    virtual HRESULT STDMETHODCALLTYPE Close() = 0;
    virtual HRESULT STDMETHODCALLTYPE get_CoreWebView2(ICoreWebView2**) = 0;
};

struct ICoreWebView2Environment : public IUnknown {
    virtual HRESULT STDMETHODCALLTYPE CreateCoreWebView2Controller(
        HWND parentWindow,
        ICoreWebView2CreateCoreWebView2ControllerCompletedHandler* handler) = 0;
};

struct ICoreWebView2CreateCoreWebView2ControllerCompletedHandler : public IUnknown {
    virtual HRESULT STDMETHODCALLTYPE Invoke(HRESULT errorCode, ICoreWebView2Controller* createdController) = 0;
};

struct ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler : public IUnknown {
    virtual HRESULT STDMETHODCALLTYPE Invoke(HRESULT errorCode, ICoreWebView2Environment* createdEnvironment) = 0;
};

typedef HRESULT(STDMETHODCALLTYPE* CreateWebViewEnvironmentWithOptionsInternalFn)(
    bool checkRunningInstance,
    int runtimeType,
    PCWSTR userDataFolder,
    IUnknown* environmentOptions,
    ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler* environmentCreatedHandler);

// ===== Global App State =====
static HWND g_hwnd = nullptr;
static ICoreWebView2Controller* g_controller = nullptr;
static ICoreWebView2* g_webview = nullptr;
static std::wstring g_startUrl;
static bool g_isDirty = false;
static std::wstring g_currentFilePath;

// ===== Utility Functions =====
static std::wstring GetExePath() {
    wchar_t buf[MAX_PATH * 2];
    DWORD len = GetModuleFileNameW(nullptr, buf, MAX_PATH * 2);
    return std::wstring(buf, len);
}

static std::wstring GetExeDirectory() {
    std::wstring path = GetExePath();
    size_t slash = path.find_last_of(L"\\/");
    return (slash != std::wstring::npos) ? path.substr(0, slash) : L".";
}

static bool SetRegString(HKEY root, const wchar_t* subkey, const wchar_t* valueName, const std::wstring& data) {
    HKEY hKey = nullptr;
    if (RegCreateKeyExW(root, subkey, 0, nullptr, REG_OPTION_NON_VOLATILE, KEY_WRITE, nullptr, &hKey, nullptr) != ERROR_SUCCESS) {
        return false;
    }
    DWORD bytes = static_cast<DWORD>((data.size() + 1) * sizeof(wchar_t));
    LONG res = RegSetValueExW(hKey, valueName, 0, REG_SZ, reinterpret_cast<const BYTE*>(data.c_str()), bytes);
    RegCloseKey(hKey);
    return res == ERROR_SUCCESS;
}

static std::wstring GetRegString(HKEY root, const wchar_t* subkey, const wchar_t* valueName) {
    HKEY hKey = nullptr;
    if (RegOpenKeyExW(root, subkey, 0, KEY_READ, &hKey) != ERROR_SUCCESS) return L"";
    wchar_t buf[1024];
    DWORD size = sizeof(buf);
    DWORD type = 0;
    std::wstring out;
    if (RegQueryValueExW(hKey, valueName, nullptr, &type, reinterpret_cast<BYTE*>(buf), &size) == ERROR_SUCCESS && type == REG_SZ) {
        out = buf;
    }
    RegCloseKey(hKey);
    return out;
}

static void RegisterMatLapFileAssociation(bool forceNotify) {
    std::wstring exePath = GetExePath();
    std::wstring expectedCmd = L"\"" + exePath + L"\" \"%1\"";
    std::wstring currentCmd = GetRegString(HKEY_CURRENT_USER, L"Software\\Classes\\MatLap.Document\\shell\\open\\command", nullptr);

    if (!forceNotify && currentCmd == expectedCmd) return;

    SetRegString(HKEY_CURRENT_USER, L"Software\\Classes\\.matlap", nullptr, L"MatLap.Document");
    SetRegString(HKEY_CURRENT_USER, L"Software\\Classes\\.matlap", L"Content Type", L"application/x-matlap+json");
    SetRegString(HKEY_CURRENT_USER, L"Software\\Classes\\MatLap.Document", nullptr, L"MatLap Matematikai Jegyzet");
    SetRegString(HKEY_CURRENT_USER, L"Software\\Classes\\MatLap.Document\\DefaultIcon", nullptr, L"\"" + exePath + L"\",0");
    SetRegString(HKEY_CURRENT_USER, L"Software\\Classes\\MatLap.Document\\shell\\open\\command", nullptr, expectedCmd);

    SHChangeNotify(SHCNE_ASSOCCHANGED, SHCNF_IDLIST, nullptr, nullptr);
}

static std::wstring Base64Encode(const std::vector<unsigned char>& bytes) {
    static const wchar_t kTable[] = L"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    std::wstring out;
    out.reserve(((bytes.size() + 2) / 3) * 4);
    size_t i = 0;
    while (i < bytes.size()) {
        unsigned int a = bytes[i++];
        unsigned int b = (i < bytes.size()) ? bytes[i++] : 0;
        unsigned int c = (i < bytes.size()) ? bytes[i++] : 0;
        size_t rem = (i > bytes.size()) ? 0 : 3;
        (void)rem;
        unsigned int triple = (a << 16) | (b << 8) | c;
        out.push_back(kTable[(triple >> 18) & 0x3F]);
        out.push_back(kTable[(triple >> 12) & 0x3F]);
        out.push_back(kTable[(triple >> 6) & 0x3F]);
        out.push_back(kTable[triple & 0x3F]);
    }
    size_t mod = bytes.size() % 3;
    if (mod == 1) {
        out[out.size() - 1] = L'=';
        out[out.size() - 2] = L'=';
    } else if (mod == 2) {
        out[out.size() - 1] = L'=';
    }
    return out;
}

static std::wstring UrlEncodeComponent(const std::wstring& s) {
    // Convert to UTF-8 first, then percent-encode
    int utf8Len = WideCharToMultiByte(CP_UTF8, 0, s.c_str(), static_cast<int>(s.size()), nullptr, 0, nullptr, nullptr);
    std::string utf8(utf8Len, '\0');
    WideCharToMultiByte(CP_UTF8, 0, s.c_str(), static_cast<int>(s.size()), &utf8[0], utf8Len, nullptr, nullptr);

    static const wchar_t hex[] = L"0123456789ABCDEF";
    std::wstring out;
    for (unsigned char ch : utf8) {
        if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') ||
            ch == '-' || ch == '_' || ch == '.' || ch == '~') {
            out.push_back(static_cast<wchar_t>(ch));
        } else {
            out.push_back(L'%');
            out.push_back(hex[(ch >> 4) & 0xF]);
            out.push_back(hex[ch & 0xF]);
        }
    }
    return out;
}

static bool ReadFileBytes(const std::wstring& path, std::vector<unsigned char>& out) {
    HANDLE hFile = CreateFileW(path.c_str(), GENERIC_READ, FILE_SHARE_READ, nullptr, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, nullptr);
    if (hFile == INVALID_HANDLE_VALUE) return false;
    LARGE_INTEGER size;
    if (!GetFileSizeEx(hFile, &size) || size.QuadPart <= 0 || size.QuadPart > 1500000) {
        CloseHandle(hFile);
        return false;
    }
    out.resize(static_cast<size_t>(size.QuadPart));
    DWORD read = 0;
    BOOL ok = ReadFile(hFile, out.data(), static_cast<DWORD>(out.size()), &read, nullptr);
    CloseHandle(hFile);
    if (!ok) return false;
    out.resize(read);
    return true;
}

static std::wstring GetUserDataFolder() {
    wchar_t localAppData[MAX_PATH];
    if (SUCCEEDED(SHGetFolderPathW(nullptr, CSIDL_LOCAL_APPDATA, nullptr, 0, localAppData))) {
        std::wstring dir = std::wstring(localAppData) + L"\\MatLap";
        CreateDirectoryW(dir.c_str(), nullptr);
        dir += L"\\WebView2";
        CreateDirectoryW(dir.c_str(), nullptr);
        return dir;
    }
    return GetExeDirectory() + L"\\MatLapData";
}

static std::wstring FindEmbeddedWebViewDll() {
    std::vector<std::wstring> roots;
    wchar_t buf[MAX_PATH];
    if (GetEnvironmentVariableW(L"ProgramFiles(x86)", buf, MAX_PATH)) {
        roots.push_back(std::wstring(buf) + L"\\Microsoft\\EdgeWebView\\Application");
    }
    if (GetEnvironmentVariableW(L"ProgramFiles", buf, MAX_PATH)) {
        roots.push_back(std::wstring(buf) + L"\\Microsoft\\EdgeWebView\\Application");
    }
    if (GetEnvironmentVariableW(L"LOCALAPPDATA", buf, MAX_PATH)) {
        roots.push_back(std::wstring(buf) + L"\\Microsoft\\EdgeWebView\\Application");
    }

    for (const auto& root : roots) {
        WIN32_FIND_DATAW fd;
        HANDLE hFind = FindFirstFileW((root + L"\\*").c_str(), &fd);
        if (hFind == INVALID_HANDLE_VALUE) continue;

        std::vector<std::wstring> versions;
        do {
            if ((fd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) && fd.cFileName[0] >= L'0' && fd.cFileName[0] <= L'9') {
                versions.push_back(fd.cFileName);
            }
        } while (FindNextFileW(hFind, &fd));
        FindClose(hFind);

        // Pick newest version descending
        std::sort(versions.begin(), versions.end(), std::greater<std::wstring>());
        for (const auto& ver : versions) {
            std::wstring candidate = root + L"\\" + ver + L"\\EBWebView\\x64\\EmbeddedBrowserWebView.dll";
            if (GetFileAttributesW(candidate.c_str()) != INVALID_FILE_ATTRIBUTES) {
                return candidate;
            }
        }
    }
    return L"";
}

static std::wstring FilePathToUri(const std::wstring& path) {
    std::wstring uri = L"file:///";
    for (wchar_t c : path) {
        if (c == L'\\') uri += L'/';
        else if (c == L' ') uri += L"%20";
        else uri += c;
    }
    return uri;
}

static bool IsWindowsDarkMode() {
    HKEY hKey = nullptr;
    DWORD value = 1; // default light
    DWORD size = sizeof(value);
    if (RegOpenKeyExW(HKEY_CURRENT_USER,
                      L"Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize",
                      0, KEY_READ, &hKey) == ERROR_SUCCESS) {
        RegQueryValueExW(hKey, L"AppsUseLightTheme", nullptr, nullptr, reinterpret_cast<LPBYTE>(&value), &size);
        RegCloseKey(hKey);
    }
    return value == 0;
}

static void ApplyWindowsTitleBarTheme(HWND hwnd) {
    if (!hwnd) return;
    BOOL useDark = IsWindowsDarkMode() ? TRUE : FALSE;
    // Attribute 20 = DWMWA_USE_IMMERSIVE_DARK_MODE (Win10 20H1+ / Win11), fallback 19 for older Win10
    if (FAILED(DwmSetWindowAttribute(hwnd, 20, &useDark, sizeof(useDark)))) {
        DwmSetWindowAttribute(hwnd, 19, &useDark, sizeof(useDark));
    }
}

static void ResizeWebView() {
    if (g_controller && g_hwnd) {
        RECT bounds;
        GetClientRect(g_hwnd, &bounds);
        g_controller->put_Bounds(bounds);
    }
}

static bool WriteUtf8File(const std::wstring& path, const std::wstring& content) {
    int utf8Len = WideCharToMultiByte(CP_UTF8, 0, content.c_str(), static_cast<int>(content.size()), nullptr, 0, nullptr, nullptr);
    std::string utf8(utf8Len, '\0');
    WideCharToMultiByte(CP_UTF8, 0, content.c_str(), static_cast<int>(content.size()), &utf8[0], utf8Len, nullptr, nullptr);

    HANDLE hFile = CreateFileW(path.c_str(), GENERIC_WRITE, 0, nullptr, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr);
    if (hFile == INVALID_HANDLE_VALUE) return false;
    DWORD written = 0;
    BOOL ok = WriteFile(hFile, utf8.data(), static_cast<DWORD>(utf8.size()), &written, nullptr);
    CloseHandle(hFile);
    return ok && written == utf8.size();
}

static std::wstring GetDefaultNotebooksRoot() {
    wchar_t docsPath[MAX_PATH];
    if (SUCCEEDED(SHGetFolderPathW(nullptr, CSIDL_MYDOCUMENTS, nullptr, 0, docsPath))) {
        std::wstring root = std::wstring(docsPath) + L"\\MatLap";
        CreateDirectoryW(root.c_str(), nullptr);
        return root;
    }
    std::wstring fallback = GetExeDirectory() + L"\\Fuzetek";
    CreateDirectoryW(fallback.c_str(), nullptr);
    return fallback;
}

static std::wstring GetNotebooksRoot() {
    std::wstring saved = GetRegString(HKEY_CURRENT_USER, L"Software\\MatLap", L"NotebooksRoot");
    if (!saved.empty()) {
        CreateDirectoryW(saved.c_str(), nullptr);
        if (GetFileAttributesW(saved.c_str()) != INVALID_FILE_ATTRIBUTES) {
            return saved;
        }
    }
    return GetDefaultNotebooksRoot();
}

static void SetNotebooksRoot(const std::wstring& path) {
    if (!path.empty()) {
        CreateDirectoryW(path.c_str(), nullptr);
        SetRegString(HKEY_CURRENT_USER, L"Software\\MatLap", L"NotebooksRoot", path);
    }
}

static std::wstring JsonEscape(const std::wstring& s) {
    std::wstring out;
    out.reserve(s.size() + 8);
    for (wchar_t c : s) {
        switch (c) {
            case L'"': out += L"\\\""; break;
            case L'\\': out += L"\\\\"; break;
            case L'\n': out += L"\\n"; break;
            case L'\r': out += L"\\r"; break;
            case L'\t': out += L"\\t"; break;
            default: out.push_back(c); break;
        }
    }
    return out;
}

static std::wstring SanitizeName(const std::wstring& name) {
    std::wstring out;
    for (wchar_t c : name) {
        if (c == L'<' || c == L'>' || c == L':' || c == L'"' || c == L'/' || c == L'\\' || c == L'|' || c == L'?' || c == L'*') {
            continue;
        }
        out.push_back(c);
    }
    while (!out.empty() && (out.back() == L' ' || out.back() == L'.')) out.pop_back();
    while (!out.empty() && out.front() == L' ') out.erase(out.begin());
    return out;
}

static void SendNotebooksState() {
    if (!g_webview) return;
    std::wstring root = GetNotebooksRoot();
    CreateDirectoryW(root.c_str(), nullptr);

    std::wstring json = L"{\"root\":\"" + JsonEscape(root) + L"\",\"notebooks\":[";

    WIN32_FIND_DATAW fd;
    HANDLE hFind = FindFirstFileW((root + L"\\*").c_str(), &fd);
    std::vector<std::wstring> nbNames;
    if (hFind != INVALID_HANDLE_VALUE) {
        do {
            if ((fd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) &&
                wcscmp(fd.cFileName, L".") != 0 && wcscmp(fd.cFileName, L"..") != 0) {
                nbNames.push_back(fd.cFileName);
            }
        } while (FindNextFileW(hFind, &fd));
        FindClose(hFind);
    }
    std::sort(nbNames.begin(), nbNames.end());

    for (size_t i = 0; i < nbNames.size(); i++) {
        if (i > 0) json += L",";
        std::wstring nbPath = root + L"\\" + nbNames[i];
        json += L"{\"name\":\"" + JsonEscape(nbNames[i]) + L"\",\"path\":\"" + JsonEscape(nbPath) + L"\",\"files\":[";

        WIN32_FIND_DATAW ffd;
        HANDLE hF = FindFirstFileW((nbPath + L"\\*.matlap").c_str(), &ffd);
        std::vector<std::wstring> files;
        if (hF != INVALID_HANDLE_VALUE) {
            do {
                if (!(ffd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY)) {
                    files.push_back(ffd.cFileName);
                }
            } while (FindNextFileW(hF, &ffd));
            FindClose(hF);
        }
        std::sort(files.begin(), files.end());

        for (size_t j = 0; j < files.size(); j++) {
            if (j > 0) json += L",";
            std::wstring fPath = nbPath + L"\\" + files[j];
            json += L"{\"name\":\"" + JsonEscape(files[j]) + L"\",\"path\":\"" + JsonEscape(fPath) + L"\"}";
        }
        json += L"]}";
    }

    json += L"]}";
    std::wstring msg = L"NOTEBOOKS_STATE:" + json;
    g_webview->PostWebMessageAsString(msg.c_str());
}

static void HandlePickNotebooksRoot() {
    BROWSEINFOW bi = {};
    bi.hwndOwner = g_hwnd;
    bi.lpszTitle = L"V\u00E1laszd ki a MatLap f\u00FCzetek alap\u00E9rtelmezett mapp\u00E1j\u00E1t:";
    bi.ulFlags = BIF_RETURNONLYFSDIRS | BIF_NEWDIALOGSTYLE;
    PIDLIST_ABSOLUTE pidl = SHBrowseForFolderW(&bi);
    if (pidl) {
        wchar_t path[MAX_PATH];
        if (SHGetPathFromIDListW(pidl, path)) {
            SetNotebooksRoot(path);
            SendNotebooksState();
        }
        CoTaskMemFree(pidl);
    }
}

static bool MovePathToRecycleBin(const std::wstring& path) {
    // SHFileOperationW requires double-null-terminated string
    std::wstring doubleNull = path;
    doubleNull.push_back(L'\0');
    doubleNull.push_back(L'\0');

    SHFILEOPSTRUCTW op = {};
    op.hwnd = g_hwnd;
    op.wFunc = FO_DELETE;
    op.pFrom = doubleNull.c_str();
    op.fFlags = FOF_ALLOWUNDO | FOF_NOCONFIRMATION | FOF_SILENT;
    return SHFileOperationW(&op) == 0 && !op.fAnyOperationsAborted;
}

static void HandleDeletePath(const std::wstring& targetPath, bool isNotebook) {
    if (targetPath.empty()) return;
    // Safety check: only allow deleting inside NotebooksRoot
    std::wstring root = GetNotebooksRoot();
    if (targetPath.size() <= root.size() || targetPath.rfind(root, 0) != 0) return;

    if (MovePathToRecycleBin(targetPath)) {
        if (!g_currentFilePath.empty() &&
            (g_currentFilePath == targetPath || (isNotebook && g_currentFilePath.rfind(targetPath + L"\\", 0) == 0))) {
            g_currentFilePath.clear();
            SetWindowTextW(g_hwnd, L"MatLap — Matematikai jegyzetel\u0151");
        }
        if (g_webview) {
            std::wstring resp = L"DELETED:" + targetPath;
            g_webview->PostWebMessageAsString(resp.c_str());
        }
        SendNotebooksState();
    } else if (g_webview) {
        g_webview->PostWebMessageAsString(L"ERROR:Nem siker\u00FClt a t\u00F6rl\u00E9s.");
    }
}

static void HandleCreateNotebook(const std::wstring& rawName) {
    std::wstring clean = SanitizeName(rawName);
    if (clean.empty()) return;
    std::wstring nbPath = GetNotebooksRoot() + L"\\" + clean;
    CreateDirectoryW(nbPath.c_str(), nullptr);
    SendNotebooksState();
}

static void HandleOpenPath(const std::wstring& openPath) {
    std::vector<unsigned char> bytes;
    if (ReadFileBytes(openPath, bytes)) {
        g_currentFilePath = openPath;
        g_isDirty = false;
        size_t slash = openPath.find_last_of(L"\\/");
        std::wstring fileName = (slash != std::wstring::npos) ? openPath.substr(slash + 1) : openPath;
        std::wstring title = fileName + L" — MatLap";
        SetWindowTextW(g_hwnd, title.c_str());
        if (g_webview) {
            std::wstring resp = L"OPENED:" + openPath + L"\n" + fileName + L"\n" + Base64Encode(bytes);
            g_webview->PostWebMessageAsString(resp.c_str());
        }
    } else if (g_webview) {
        g_webview->PostWebMessageAsString(L"ERROR:Nem siker\u00FClt megnyitni a f\u00E1jlt.");
    }
}

static void HandleSaveDirect(const std::wstring& targetPath, const std::wstring& jsonContent, bool closeAfterSave) {
    if (WriteUtf8File(targetPath, jsonContent)) {
        g_currentFilePath = targetPath;
        g_isDirty = false;
        size_t slash = targetPath.find_last_of(L"\\/");
        std::wstring fileName = (slash != std::wstring::npos) ? targetPath.substr(slash + 1) : targetPath;
        std::wstring title = fileName + L" — MatLap";
        SetWindowTextW(g_hwnd, title.c_str());
        if (closeAfterSave) {
            DestroyWindow(g_hwnd);
            return;
        }
        if (g_webview) {
            std::wstring resp = L"SAVED:" + targetPath + L"\n" + fileName;
            g_webview->PostWebMessageAsString(resp.c_str());
            SendNotebooksState();
        }
    } else if (g_webview) {
        g_webview->PostWebMessageAsString(L"ERROR:Nem siker\u00FClt a f\u00E1jl ment\u00E9se.");
    }
}

static void HandleNativeSaveDialog(const std::wstring& defaultName, const std::wstring& initialDir, const std::wstring& jsonContent, bool closeAfterSave) {
    wchar_t fileBuf[MAX_PATH * 2] = {};
    wcsncpy(fileBuf, defaultName.c_str(), MAX_PATH * 2 - 1);

    std::wstring initDir = initialDir.empty() ? GetNotebooksRoot() : initialDir;

    OPENFILENAMEW ofn = {};
    ofn.lStructSize = sizeof(ofn);
    ofn.hwndOwner = g_hwnd;
    ofn.lpstrFilter = L"MatLap Jegyzet (*.matlap)\0*.matlap\0Minden f\u00E1jl (*.*)\0*.*\0";
    ofn.lpstrFile = fileBuf;
    ofn.nMaxFile = MAX_PATH * 2;
    ofn.lpstrInitialDir = initDir.c_str();
    ofn.lpstrDefExt = L"matlap";
    ofn.lpstrTitle = L"Jegyzet ment\u00E9se";
    ofn.Flags = OFN_OVERWRITEPROMPT | OFN_PATHMUSTEXIST | OFN_NOCHANGEDIR;

    if (GetSaveFileNameW(&ofn)) {
        HandleSaveDirect(fileBuf, jsonContent, closeAfterSave);
    }
}

static void HandleNativeOpenDialog() {
    wchar_t fileBuf[MAX_PATH * 2] = {};
    std::wstring initDir = GetNotebooksRoot();

    OPENFILENAMEW ofn = {};
    ofn.lStructSize = sizeof(ofn);
    ofn.hwndOwner = g_hwnd;
    ofn.lpstrFilter = L"MatLap Jegyzet (*.matlap;*.json)\0*.matlap;*.json\0Minden f\u00E1jl (*.*)\0*.*\0";
    ofn.lpstrFile = fileBuf;
    ofn.nMaxFile = MAX_PATH * 2;
    ofn.lpstrInitialDir = initDir.c_str();
    ofn.lpstrTitle = L"MatLap jegyzet megnyit\u00E1sa";
    ofn.Flags = OFN_FILEMUSTEXIST | OFN_PATHMUSTEXIST | OFN_NOCHANGEDIR;

    if (GetOpenFileNameW(&ofn)) {
        HandleOpenPath(fileBuf);
    }
}

static std::vector<unsigned char> Base64DecodeAscii(const std::wstring& b64) {
    static const int T[256] = {
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,62,-1,-1,-1,63,52,53,54,55,56,57,58,59,60,61,-1,-1,-1,-1,-1,-1,
        -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,-1,-1,-1,-1,-1,
        -1,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1
    };
    std::vector<unsigned char> out;
    out.reserve((b64.size() * 3) / 4);
    int val = 0, valb = -8;
    for (wchar_t wc : b64) {
        if (wc > 127) continue;
        int d = T[static_cast<unsigned char>(wc)];
        if (d == -1) continue;
        val = (val << 6) + d;
        valb += 6;
        if (valb >= 0) {
            out.push_back(static_cast<unsigned char>((val >> valb) & 0xFF));
            valb -= 8;
        }
    }
    return out;
}

class PdfExportCompletedHandler : public ICoreWebView2CallDevToolsProtocolMethodCompletedHandler {
    std::atomic<ULONG> m_ref{1};
    std::wstring m_destPath;
public:
    explicit PdfExportCompletedHandler(const std::wstring& destPath) : m_destPath(destPath) {}
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppv) override {
        if (riid == IID_IUnknown || riid == IID_DevToolsCompletedHandler) {
            *ppv = static_cast<ICoreWebView2CallDevToolsProtocolMethodCompletedHandler*>(this);
            AddRef();
            return S_OK;
        }
        *ppv = nullptr;
        return E_NOINTERFACE;
    }
    ULONG STDMETHODCALLTYPE AddRef() override { return ++m_ref; }
    ULONG STDMETHODCALLTYPE Release() override {
        ULONG r = --m_ref;
        if (r == 0) delete this;
        return r;
    }
    HRESULT STDMETHODCALLTYPE Invoke(HRESULT errorCode, LPCWSTR returnJson) override {
        bool ok = false;
        if (SUCCEEDED(errorCode) && returnJson) {
            std::wstring json(returnJson);
            size_t keyPos = json.find(L"\"data\"");
            size_t q1 = (keyPos != std::wstring::npos) ? json.find(L'"', keyPos + 6) : std::wstring::npos;
            size_t q2 = (q1 != std::wstring::npos) ? json.find(L'"', q1 + 1) : std::wstring::npos;
            if (q1 != std::wstring::npos && q2 != std::wstring::npos) {
                std::vector<unsigned char> pdfBytes = Base64DecodeAscii(json.substr(q1 + 1, q2 - q1 - 1));
                if (!pdfBytes.empty()) {
                    HANDLE hFile = CreateFileW(m_destPath.c_str(), GENERIC_WRITE, 0, nullptr, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr);
                    if (hFile != INVALID_HANDLE_VALUE) {
                        DWORD written = 0;
                        ok = WriteFile(hFile, pdfBytes.data(), static_cast<DWORD>(pdfBytes.size()), &written, nullptr) && written == pdfBytes.size();
                        CloseHandle(hFile);
                    }
                }
            }
        }
        if (g_webview) {
            if (ok) {
                size_t slash = m_destPath.find_last_of(L"\\/");
                std::wstring fname = (slash != std::wstring::npos) ? m_destPath.substr(slash + 1) : m_destPath;
                std::wstring resp = L"PDF_DONE:OK:" + fname;
                g_webview->PostWebMessageAsString(resp.c_str());
            } else {
                g_webview->PostWebMessageAsString(L"PDF_DONE:ERR:Nem siker\u00FClt a PDF l\u00E9trehoz\u00E1sa.");
            }
        }
        return S_OK;
    }
};

static void HandleNativeExportPdf(const std::wstring& payload) {
    size_t nl = payload.find(L'\n');
    std::wstring defaultName = (nl != std::wstring::npos) ? payload.substr(0, nl) : payload;
    std::wstring customParams = (nl != std::wstring::npos) ? payload.substr(nl + 1) : L"";

    wchar_t fileBuf[MAX_PATH * 2] = {};
    wcsncpy(fileBuf, defaultName.c_str(), MAX_PATH * 2 - 1);

    OPENFILENAMEW ofn = {};
    ofn.lStructSize = sizeof(ofn);
    ofn.hwndOwner = g_hwnd;
    ofn.lpstrFilter = L"PDF Dokumentum (*.pdf)\0*.pdf\0";
    ofn.lpstrFile = fileBuf;
    ofn.nMaxFile = MAX_PATH * 2;
    ofn.lpstrDefExt = L"pdf";
    ofn.lpstrTitle = L"Export\u00E1l\u00E1s PDF-be";
    ofn.Flags = OFN_OVERWRITEPROMPT | OFN_PATHMUSTEXIST | OFN_NOCHANGEDIR;

    if (!GetSaveFileNameW(&ofn)) {
        if (g_webview) g_webview->PostWebMessageAsString(L"PDF_DONE:CANCEL");
        return;
    }

    if (g_webview) {
        std::wstring params = customParams.empty()
            ? L"{\"landscape\":false,\"displayHeaderFooter\":false,\"printBackground\":true,"
              L"\"preferCSSPageSize\":false,\"paperWidth\":8.27,\"paperHeight\":11.69,"
              L"\"marginTop\":0.59,\"marginBottom\":0.59,\"marginLeft\":0.59,\"marginRight\":0.59}"
            : customParams;
        auto* handler = new PdfExportCompletedHandler(fileBuf);
        HRESULT hr = g_webview->CallDevToolsProtocolMethod(L"Page.printToPDF", params.c_str(), handler);
        handler->Release();
        if (FAILED(hr)) {
            g_webview->PostWebMessageAsString(L"PDF_DONE:ERR:A PDF export\u00E1l\u00E1s sikertelen volt.");
        }
    }
}

static void HandleNativeExportFile(const std::wstring& ext, const std::wstring& defaultName, const std::wstring& content) {
    wchar_t fileBuf[MAX_PATH * 2] = {};
    wcsncpy(fileBuf, defaultName.c_str(), MAX_PATH * 2 - 1);

    OPENFILENAMEW ofn = {};
    ofn.lStructSize = sizeof(ofn);
    ofn.hwndOwner = g_hwnd;
    if (ext == L"md") {
        ofn.lpstrFilter = L"Markdown Dokumentum (*.md)\0*.md\0Minden f\u00E1jl (*.*)\0*.*\0";
        ofn.lpstrDefExt = L"md";
        ofn.lpstrTitle = L"Export\u00E1l\u00E1s Markdown f\u00E1jlba";
    } else if (ext == L"tex") {
        ofn.lpstrFilter = L"LaTeX Dokumentum (*.tex)\0*.tex\0Minden f\u00E1jl (*.*)\0*.*\0";
        ofn.lpstrDefExt = L"tex";
        ofn.lpstrTitle = L"Export\u00E1l\u00E1s LaTeX f\u00E1jlba";
    } else {
        ofn.lpstrFilter = L"Sz\u00F6veges f\u00E1jl (*.txt)\0*.txt\0Minden f\u00E1jl (*.*)\0*.*\0";
        ofn.lpstrDefExt = L"txt";
        ofn.lpstrTitle = L"Export\u00E1l\u00E1s f\u00E1jlba";
    }
    ofn.lpstrFile = fileBuf;
    ofn.nMaxFile = MAX_PATH * 2;
    ofn.Flags = OFN_OVERWRITEPROMPT | OFN_PATHMUSTEXIST | OFN_NOCHANGEDIR;

    if (!GetSaveFileNameW(&ofn)) {
        if (g_webview) g_webview->PostWebMessageAsString(L"EXPORT_FILE_DONE:CANCEL");
        return;
    }

    if (WriteUtf8File(fileBuf, content)) {
        if (g_webview) {
            std::wstring fullPath(fileBuf);
            size_t slash = fullPath.find_last_of(L"\\/");
            std::wstring fname = (slash != std::wstring::npos) ? fullPath.substr(slash + 1) : fullPath;
            std::wstring resp = L"EXPORT_FILE_DONE:OK:" + fname;
            g_webview->PostWebMessageAsString(resp.c_str());
        }
    } else if (g_webview) {
        g_webview->PostWebMessageAsString(L"EXPORT_FILE_DONE:ERR:Nem siker\u00FClt a f\u00E1jl ment\u00E9se.");
    }
}

static constexpr UINT WM_UPDATE_CHECK_DONE = WM_APP + 43;

static void HandleCheckUpdateAsync() {
    std::wstring appDir = GetExeDirectory();
    std::wstring script = appDir + L"\\installer\\updater.ps1";
    if (GetFileAttributesW(script.c_str()) == INVALID_FILE_ATTRIBUTES) {
        if (g_webview) g_webview->PostWebMessageAsString(L"UPDATE_STATUS:ERR:Az updater.ps1 nem tal\u00E1lhat\u00F3.");
        return;
    }

    std::wstring cmd = L"powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"" + script + L"\" -Action check -AppDir \"" + appDir + L"\"";
    std::thread([cmd]() {
        SECURITY_ATTRIBUTES sa = { sizeof(sa), nullptr, TRUE };
        HANDLE hRead = nullptr, hWrite = nullptr;
        std::wstring result = L"ERR:Nem siker\u00FClt ellen\u0151rizni a friss\u00EDt\u00E9seket.";

        if (CreatePipe(&hRead, &hWrite, &sa, 0)) {
            SetHandleInformation(hRead, HANDLE_FLAG_INHERIT, 0);
            STARTUPINFOW si = {};
            si.cb = sizeof(si);
            si.dwFlags = STARTF_USESTDHANDLES | STARTF_USESHOWWINDOW;
            si.wShowWindow = SW_HIDE;
            si.hStdOutput = hWrite;
            si.hStdError = hWrite;

            PROCESS_INFORMATION pi = {};
            std::wstring mutableCmd = cmd;
            if (CreateProcessW(nullptr, &mutableCmd[0], nullptr, nullptr, TRUE, CREATE_NO_WINDOW, nullptr, nullptr, &si, &pi)) {
                CloseHandle(hWrite);
                hWrite = nullptr;
                std::string output;
                char buf[512];
                DWORD rd = 0;
                while (ReadFile(hRead, buf, sizeof(buf), &rd, nullptr) && rd > 0) output.append(buf, rd);
                WaitForSingleObject(pi.hProcess, 15000);
                CloseHandle(pi.hProcess);
                CloseHandle(pi.hThread);
                while (!output.empty() && (output.back() == '\r' || output.back() == '\n')) output.pop_back();
                if (!output.empty()) {
                    int wlen = MultiByteToWideChar(CP_UTF8, 0, output.c_str(), static_cast<int>(output.size()), nullptr, 0);
                    if (wlen > 0) {
                        result.assign(wlen, L'\0');
                        MultiByteToWideChar(CP_UTF8, 0, output.c_str(), static_cast<int>(output.size()), &result[0], wlen);
                    }
                }
            }
            if (hWrite) CloseHandle(hWrite);
            CloseHandle(hRead);
        }
        PostMessageW(g_hwnd, WM_UPDATE_CHECK_DONE, 0, reinterpret_cast<LPARAM>(new std::wstring(result)));
    }).detach();
}

static void HandleStartUpdateInstall() {
    std::wstring appDir = GetExeDirectory();
    std::wstring script = appDir + L"\\installer\\updater.ps1";
    if (GetFileAttributesW(script.c_str()) == INVALID_FILE_ATTRIBUTES) return;

    DWORD pid = GetCurrentProcessId();
    std::wstring cmd = L"powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"" + script +
        L"\" -Action install -AppDir \"" + appDir + L"\" -WaitPid " + std::to_wstring(pid);

    STARTUPINFOW si = {};
    si.cb = sizeof(si);
    si.dwFlags = STARTF_USESHOWWINDOW;
    si.wShowWindow = SW_HIDE;
    PROCESS_INFORMATION pi = {};
    if (CreateProcessW(nullptr, &cmd[0], nullptr, nullptr, FALSE, CREATE_NO_WINDOW, nullptr, nullptr, &si, &pi)) {
        CloseHandle(pi.hProcess);
        CloseHandle(pi.hThread);
        g_isDirty = false;
        DestroyWindow(g_hwnd);
    } else {
        if (g_webview) {
            g_webview->PostWebMessageAsString(L"UPDATE_STATUS:ERR:Nem siker\u00FClt elind\u00EDtani a friss\u00EDt\u0151t.");
        }
    }
}

class WebMessageHandler : public ICoreWebView2WebMessageReceivedEventHandler {
    std::atomic<ULONG> m_ref{1};
public:
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppv) override {
        if (riid == IID_IUnknown || riid == IID_WebMessageReceivedHandler) {
            *ppv = static_cast<ICoreWebView2WebMessageReceivedEventHandler*>(this);
            AddRef();
            return S_OK;
        }
        *ppv = nullptr;
        return E_NOINTERFACE;
    }
    ULONG STDMETHODCALLTYPE AddRef() override { return ++m_ref; }
    ULONG STDMETHODCALLTYPE Release() override {
        ULONG r = --m_ref;
        if (r == 0) delete this;
        return r;
    }
    HRESULT STDMETHODCALLTYPE Invoke(ICoreWebView2*, ICoreWebView2WebMessageReceivedEventArgs* args) override {
        if (!args) return S_OK;
        LPWSTR rawMsg = nullptr;
        if (SUCCEEDED(args->TryGetWebMessageAsString(&rawMsg)) && rawMsg) {
            std::wstring msg(rawMsg);
            CoTaskMemFree(rawMsg);

            if (msg == L"DIRTY:1") {
                g_isDirty = true;
            } else if (msg == L"DIRTY:0") {
                g_isDirty = false;
            } else if (msg == L"FORCE_CLOSE") {
                g_isDirty = false;
                DestroyWindow(g_hwnd);
            } else if (msg == L"CLEAR_PATH") {
                g_currentFilePath.clear();
                SetWindowTextW(g_hwnd, L"MatLap — Matematikai jegyzetel\u0151");
            } else if (msg == L"GET_NOTEBOOKS") {
                SendNotebooksState();
            } else if (msg == L"PICK_NOTEBOOKS_ROOT") {
                HandlePickNotebooksRoot();
            } else if (msg.rfind(L"CREATE_NOTEBOOK:", 0) == 0) {
                HandleCreateNotebook(msg.substr(16));
            } else if (msg.rfind(L"DELETE_NOTEBOOK:", 0) == 0) {
                HandleDeletePath(msg.substr(16), true);
            } else if (msg.rfind(L"DELETE_FILE:", 0) == 0) {
                HandleDeletePath(msg.substr(12), false);
            } else if (msg.rfind(L"OPEN_PATH:", 0) == 0) {
                HandleOpenPath(msg.substr(10));
            } else if (msg.rfind(L"OPEN_EXPLORER:", 0) == 0) {
                std::wstring dir = msg.substr(14);
                if (dir.empty()) dir = GetNotebooksRoot();
                ShellExecuteW(g_hwnd, L"open", dir.c_str(), nullptr, nullptr, SW_SHOWNORMAL);
            } else if (msg.rfind(L"SAVE_DIRECT:", 0) == 0) {
                std::wstring payload = msg.substr(12);
                size_t nl = payload.find(L'\n');
                if (nl != std::wstring::npos) {
                    HandleSaveDirect(payload.substr(0, nl), payload.substr(nl + 1), false);
                }
            } else if (msg.rfind(L"SAVE_DIRECT_CLOSE:", 0) == 0) {
                std::wstring payload = msg.substr(18);
                size_t nl = payload.find(L'\n');
                if (nl != std::wstring::npos) {
                    HandleSaveDirect(payload.substr(0, nl), payload.substr(nl + 1), true);
                }
            } else if (msg.rfind(L"SAVE_CLOSE:", 0) == 0) {
                std::wstring payload = msg.substr(11);
                size_t nl1 = payload.find(L'\n');
                size_t nl2 = (nl1 != std::wstring::npos) ? payload.find(L'\n', nl1 + 1) : std::wstring::npos;
                if (nl1 != std::wstring::npos && nl2 != std::wstring::npos) {
                    HandleNativeSaveDialog(payload.substr(0, nl1), payload.substr(nl1 + 1, nl2 - nl1 - 1), payload.substr(nl2 + 1), true);
                }
            } else if (msg.rfind(L"SAVE:", 0) == 0) {
                std::wstring payload = msg.substr(5);
                size_t nl1 = payload.find(L'\n');
                size_t nl2 = (nl1 != std::wstring::npos) ? payload.find(L'\n', nl1 + 1) : std::wstring::npos;
                if (nl1 != std::wstring::npos && nl2 != std::wstring::npos) {
                    HandleNativeSaveDialog(payload.substr(0, nl1), payload.substr(nl1 + 1, nl2 - nl1 - 1), payload.substr(nl2 + 1), false);
                }
            } else if (msg.rfind(L"EXPORT_PDF:", 0) == 0) {
                HandleNativeExportPdf(msg.substr(11));
            } else if (msg.rfind(L"EXPORT_FILE:", 0) == 0) {
                std::wstring payload = msg.substr(12);
                size_t nl1 = payload.find(L'\n');
                size_t nl2 = (nl1 != std::wstring::npos) ? payload.find(L'\n', nl1 + 1) : std::wstring::npos;
                if (nl1 != std::wstring::npos && nl2 != std::wstring::npos) {
                    HandleNativeExportFile(payload.substr(0, nl1), payload.substr(nl1 + 1, nl2 - nl1 - 1), payload.substr(nl2 + 1));
                }
            } else if (msg == L"CHECK_UPDATE") {
                HandleCheckUpdateAsync();
            } else if (msg == L"DO_UPDATE") {
                HandleStartUpdateInstall();
            } else if (msg == L"OPEN") {
                HandleNativeOpenDialog();
            }
        }
        return S_OK;
    }
};

// ===== COM Completion Handlers =====
class ControllerCompletedHandler : public ICoreWebView2CreateCoreWebView2ControllerCompletedHandler {
    std::atomic<ULONG> m_ref{1};
public:
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppv) override {
        if (riid == IID_IUnknown || riid == IID_CtrlCompletedHandler) {
            *ppv = static_cast<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler*>(this);
            AddRef();
            return S_OK;
        }
        *ppv = nullptr;
        return E_NOINTERFACE;
    }
    ULONG STDMETHODCALLTYPE AddRef() override { return ++m_ref; }
    ULONG STDMETHODCALLTYPE Release() override {
        ULONG r = --m_ref;
        if (r == 0) delete this;
        return r;
    }
    HRESULT STDMETHODCALLTYPE Invoke(HRESULT result, ICoreWebView2Controller* controller) override {
        if (FAILED(result) || !controller) {
            MessageBoxW(g_hwnd, L"Nem sikerült inicializálni a WebView2 vezérlőt.", L"MatLap hiba", MB_ICONERROR);
            return result;
        }
        g_controller = controller;
        g_controller->AddRef();
        g_controller->get_CoreWebView2(&g_webview);

        if (g_webview) {
            ICoreWebView2Settings* settings = nullptr;
            if (SUCCEEDED(g_webview->get_Settings(&settings)) && settings) {
                settings->put_IsStatusBarEnabled(FALSE);
                settings->put_IsWebMessageEnabled(TRUE);
                settings->put_AreDefaultScriptDialogsEnabled(TRUE);
                settings->Release();
            }
            long long token = 0;
            auto* msgHandler = new WebMessageHandler();
            g_webview->add_WebMessageReceived(msgHandler, &token);
            msgHandler->Release();

            ResizeWebView();
            g_controller->put_IsVisible(TRUE);
            g_webview->Navigate(g_startUrl.c_str());
        }
        return S_OK;
    }
};

class EnvironmentCompletedHandler : public ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler {
    std::atomic<ULONG> m_ref{1};
public:
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppv) override {
        if (riid == IID_IUnknown || riid == IID_EnvCompletedHandler) {
            *ppv = static_cast<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler*>(this);
            AddRef();
            return S_OK;
        }
        *ppv = nullptr;
        return E_NOINTERFACE;
    }
    ULONG STDMETHODCALLTYPE AddRef() override { return ++m_ref; }
    ULONG STDMETHODCALLTYPE Release() override {
        ULONG r = --m_ref;
        if (r == 0) delete this;
        return r;
    }
    HRESULT STDMETHODCALLTYPE Invoke(HRESULT result, ICoreWebView2Environment* env) override {
        if (FAILED(result) || !env) {
            MessageBoxW(g_hwnd, L"Nem sikerült létrehozni a WebView2 környezetet.", L"MatLap hiba", MB_ICONERROR);
            return result;
        }
        auto* ctrlHandler = new ControllerCompletedHandler();
        env->CreateCoreWebView2Controller(g_hwnd, ctrlHandler);
        ctrlHandler->Release();
        return S_OK;
    }
};

// ===== Win32 Window Procedure =====
static LRESULT CALLBACK WndProc(HWND hwnd, UINT msg, WPARAM wParam, LPARAM lParam) {
    switch (msg) {
        case WM_UPDATE_CHECK_DONE: {
            auto* res = reinterpret_cast<std::wstring*>(lParam);
            if (res) {
                if (g_webview) {
                    std::wstring msg = L"UPDATE_STATUS:" + *res;
                    g_webview->PostWebMessageAsString(msg.c_str());
                }
                delete res;
            }
            return 0;
        }
        case WM_SETTINGCHANGE:
            if (lParam && wcscmp(reinterpret_cast<LPCWSTR>(lParam), L"ImmersiveColorSet") == 0) {
                ApplyWindowsTitleBarTheme(hwnd);
            }
            return 0;
        case WM_SIZE:
            ResizeWebView();
            return 0;
        case WM_MOVE:
        case WM_MOVING:
            if (g_controller) g_controller->NotifyParentWindowPositionChanged();
            return 0;
        case WM_SETFOCUS:
            if (g_controller) g_controller->MoveFocus(0);
            return 0;
        case WM_CLOSE:
            if (g_isDirty && g_webview) {
                g_webview->PostWebMessageAsString(L"CONFIRM_CLOSE");
                return 0;
            }
            DestroyWindow(hwnd);
            return 0;
        case WM_DESTROY:
            if (g_webview) { g_webview->Release(); g_webview = nullptr; }
            if (g_controller) { g_controller->Close(); g_controller->Release(); g_controller = nullptr; }
            PostQuitMessage(0);
            return 0;
    }
    return DefWindowProcW(hwnd, msg, wParam, lParam);
}

int WINAPI wWinMain(HINSTANCE hInstance, HINSTANCE, PWSTR, int nCmdShow) {
    CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);

    // Parse command line arguments
    int argc = 0;
    LPWSTR* argv = CommandLineToArgvW(GetCommandLineW(), &argc);
    std::wstring openFilePath;
    bool registerOnly = false;
    if (argv) {
        for (int i = 1; i < argc; i++) {
            std::wstring arg = argv[i];
            if (arg == L"--register") {
                registerOnly = true;
            } else if (openFilePath.empty() && GetFileAttributesW(arg.c_str()) != INVALID_FILE_ATTRIBUTES) {
                openFilePath = arg;
            }
        }
        LocalFree(argv);
    }

    // Ensure .matlap file association is registered in HKCU (no admin required)
    RegisterMatLapFileAssociation(registerOnly);
    if (registerOnly) {
        CoUninitialize();
        return 0;
    }

    // Build start URL pointing to index.html beside MatLap.exe
    std::wstring indexPath = GetExeDirectory() + L"\\index.html";
    if (GetFileAttributesW(indexPath.c_str()) == INVALID_FILE_ATTRIBUTES) {
        MessageBoxW(nullptr, L"Nem található az index.html a MatLap.exe mellett!", L"MatLap", MB_ICONERROR);
        return 1;
    }
    g_startUrl = FilePathToUri(indexPath);

    std::wstring windowTitle = L"MatLap — Matematikai jegyzetelő";
    if (!openFilePath.empty()) {
        std::vector<unsigned char> fileBytes;
        if (ReadFileBytes(openFilePath, fileBytes)) {
            g_currentFilePath = openFilePath;
            size_t slash = openFilePath.find_last_of(L"\\/");
            std::wstring fileName = (slash != std::wstring::npos) ? openFilePath.substr(slash + 1) : openFilePath;
            std::wstring b64 = Base64Encode(fileBytes);
            g_startUrl += L"#open=" + UrlEncodeComponent(b64) + L"&file=" + UrlEncodeComponent(fileName) + L"&path=" + UrlEncodeComponent(openFilePath);
            windowTitle = fileName + L" — MatLap";
        }
    }

    // Register Win32 window class
    WNDCLASSEXW wc = {};
    wc.cbSize = sizeof(wc);
    wc.style = CS_HREDRAW | CS_VREDRAW;
    wc.lpfnWndProc = WndProc;
    wc.hInstance = hInstance;
    wc.hIcon = LoadIconW(hInstance, MAKEINTRESOURCEW(101));
    wc.hIconSm = LoadIconW(hInstance, MAKEINTRESOURCEW(101));
    wc.hCursor = LoadCursorW(nullptr, IDC_ARROW);
    wc.hbrBackground = CreateSolidBrush(IsWindowsDarkMode() ? RGB(17, 20, 26) : RGB(244, 245, 247));
    wc.lpszClassName = L"MatLapDesktopWindowClass";
    RegisterClassExW(&wc);

    // Center window on primary monitor
    int screenW = GetSystemMetrics(SM_CXSCREEN);
    int screenH = GetSystemMetrics(SM_CYSCREEN);
    int winW = std::min(1320, screenW - 80);
    int winH = std::min(860, screenH - 80);
    int winX = (screenW - winW) / 2;
    int winY = (screenH - winH) / 2;

    g_hwnd = CreateWindowExW(
        0,
        wc.lpszClassName,
        windowTitle.c_str(),
        WS_OVERLAPPEDWINDOW,
        winX, winY, winW, winH,
        nullptr, nullptr, hInstance, nullptr);

    if (!g_hwnd) return 1;

    ApplyWindowsTitleBarTheme(g_hwnd);
    ShowWindow(g_hwnd, nCmdShow);
    UpdateWindow(g_hwnd);

    // Locate & load Microsoft Edge WebView2 Runtime
    std::wstring dllPath = FindEmbeddedWebViewDll();
    if (dllPath.empty()) {
        MessageBoxW(
            g_hwnd,
            L"A Microsoft Edge WebView2 futtatókörnyezet nem található ezen a gépen.\n"
            L"Telepítsd a Microsoft WebView2 Runtime-ot, vagy nyisd meg az index.html fájlt böngészőben.",
            L"MatLap",
            MB_ICONWARNING);
        return 1;
    }

    HMODULE hWebView = LoadLibraryW(dllPath.c_str());
    if (!hWebView) {
        MessageBoxW(g_hwnd, L"Nem sikerült betölteni a WebView2 DLL-t.", L"MatLap hiba", MB_ICONERROR);
        return 1;
    }

    auto createEnv = reinterpret_cast<CreateWebViewEnvironmentWithOptionsInternalFn>(
        GetProcAddress(hWebView, "CreateWebViewEnvironmentWithOptionsInternal"));
    if (!createEnv) {
        MessageBoxW(g_hwnd, L"Nem található a WebView2 belépési pont.", L"MatLap hiba", MB_ICONERROR);
        return 1;
    }

    std::wstring userData = GetUserDataFolder();
    auto* envHandler = new EnvironmentCompletedHandler();
    HRESULT hr = createEnv(true, 0, userData.c_str(), nullptr, envHandler);
    envHandler->Release();

    if (FAILED(hr)) {
        MessageBoxW(g_hwnd, L"A WebView2 inicializálása sikertelen.", L"MatLap hiba", MB_ICONERROR);
        return 1;
    }

    MSG msg;
    while (GetMessageW(&msg, nullptr, 0, 0) > 0) {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }

    CoUninitialize();
    return static_cast<int>(msg.wParam);
}
