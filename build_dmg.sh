#!/bin/bash
set -e

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$DIR"

APP_NAME="FM 2027 Scout"
DMG_NAME="FM-2027-Scout-Mac.dmg"
BUILD_DIR="$DIR/build_macos"
STAGING_DIR="$BUILD_DIR/dmg_staging"
APP_BUNDLE="$STAGING_DIR/$APP_NAME.app"

echo "======================================================="
echo "   📦 FM 2027 SCOUT MAC - .APP & .DMG PAKETLEYİCİ      "
echo "======================================================="

# 1. Clean previous build artifacts
rm -rf "$BUILD_DIR" "$DIR/$DMG_NAME"
mkdir -p "$APP_BUNDLE/Contents/MacOS"
mkdir -p "$APP_BUNDLE/Contents/Resources/app/frontend"

# 2. Ensure frontend is built
if [ ! -d "$DIR/frontend/dist" ]; then
    echo "🔨 Frontend derleniyor..."
    (cd "$DIR/frontend" && (pnpm build || npm run build))
fi

# 3. Copy backend, frontend/dist, and Python site-packages into .app bundle
echo "📂 Uygulama dosyaları ve Python kütüphaneleri paketleniyor..."
cp -R "$DIR/backend" "$APP_BUNDLE/Contents/Resources/app/backend"
cp -R "$DIR/frontend/dist" "$APP_BUNDLE/Contents/Resources/app/frontend/dist"

SITE_PKG=$(find "$DIR/.venv/lib" -type d -name "site-packages" | head -n 1)
if [ -n "$SITE_PKG" ]; then
    cp -R "$SITE_PKG" "$APP_BUNDLE/Contents/Resources/app/site-packages"
fi

# Detect active python executable path from .venv
PYTHON_REAL=$(.venv/bin/python -c "import sys, os; print(os.path.realpath(sys.executable))")

# 4. Create backend launcher script inside Contents/Resources/start_backend.sh
cat << EOF > "$APP_BUNDLE/Contents/Resources/start_backend.sh"
#!/bin/bash
RES_DIR="\$( cd "\$( dirname "\${BASH_SOURCE[0]}" )" && pwd )"
APP_DIR="\$RES_DIR/app"

# Avoid macOS Desktop/Downloads TCC block if /Applications copy exists
if [[ "\$APP_DIR" == "\$HOME/Desktop/"* || "\$APP_DIR" == "\$HOME/Downloads/"* || "\$APP_DIR" == "\$HOME/Documents/"* ]]; then
    if [ -d "/Applications/FM 2027 Scout.app/Contents/Resources/app" ]; then
        APP_DIR="/Applications/FM 2027 Scout.app/Contents/Resources/app"
    fi
fi

cd "\$APP_DIR"

export PYTHONPATH="\$APP_DIR:\$APP_DIR/site-packages"
export PYTHONUNBUFFERED=1

# Choose Python interpreter
for PY_CANDIDATE in "$PYTHON_REAL" "/opt/homebrew/opt/python@3.15/bin/python3.15" "/opt/homebrew/bin/python3" "/usr/local/bin/python3" "/usr/bin/python3"; do
    if [ -x "\$PY_CANDIDATE" ]; then
        PY_BIN="\$PY_CANDIDATE"
        break
    fi
done

exec "\$PY_BIN" -m uvicorn backend.app:app --host 127.0.0.1 --port 7890
EOF
chmod +x "$APP_BUNDLE/Contents/Resources/start_backend.sh"

# 5. Generate AppIcon.icns using Swift CoreGraphics + iconutil
echo "🎨 macOS uygulama ikonu (AppIcon.icns) oluşturuluyor..."
cat << 'EOF' > "$BUILD_DIR/make_icon.swift"
import Cocoa

let size = NSSize(width: 1024, height: 1024)
let image = NSImage(size: size)
image.lockFocus()

guard let ctx = NSGraphicsContext.current?.cgContext else { exit(1) }

// Rounded rect background
let rect = CGRect(x: 40, y: 40, width: 944, height: 944)
let path = CGPath(roundedRect: rect, cornerWidth: 210, cornerHeight: 210, transform: nil)
ctx.addPath(path)
ctx.clip()

// Gradient fill
let colorSpace = CGColorSpaceCreateDeviceRGB()
let colors = [
    CGColor(red: 0.05, green: 0.08, blue: 0.16, alpha: 1.0),
    CGColor(red: 0.09, green: 0.18, blue: 0.36, alpha: 1.0),
    CGColor(red: 0.03, green: 0.55, blue: 0.72, alpha: 1.0)
] as CFArray
let locations: [CGFloat] = [0.0, 0.55, 1.0]
if let grad = CGGradient(colorsSpace: colorSpace, colors: colors, locations: locations) {
    ctx.drawLinearGradient(grad, start: CGPoint(x: 0, y: 0), end: CGPoint(x: 1024, y: 1024), options: [])
}

// Border glow
ctx.addPath(path)
ctx.setStrokeColor(CGColor(red: 0.15, green: 0.82, blue: 0.96, alpha: 0.85))
ctx.setLineWidth(18)
ctx.strokePath()

// Draw "FM" main title
let paragraph = NSMutableParagraphStyle()
paragraph.alignment = .center

let fmAttrs: [NSAttributedString.Key: Any] = [
    .font: NSFont.systemFont(ofSize: 370, weight: .black),
    .foregroundColor: NSColor.white,
    .paragraphStyle: paragraph
]
let fmStr = NSAttributedString(string: "FM", attributes: fmAttrs)
fmStr.draw(in: CGRect(x: 40, y: 370, width: 944, height: 430))

// Draw "SCOUT 27" subtitle
let subAttrs: [NSAttributedString.Key: Any] = [
    .font: NSFont.systemFont(ofSize: 120, weight: .heavy),
    .foregroundColor: NSColor(calibratedRed: 0.22, green: 0.92, blue: 0.98, alpha: 1.0),
    .paragraphStyle: paragraph
]
let subStr = NSAttributedString(string: "SCOUT 27", attributes: subAttrs)
subStr.draw(in: CGRect(x: 40, y: 175, width: 944, height: 170))

image.unlockFocus()

if let tiff = image.tiffRepresentation,
   let rep = NSBitmapImageRep(data: tiff),
   let png = rep.representation(using: .png, properties: [:]) {
    let outURL = URL(fileURLWithPath: CommandLine.arguments[1])
    try? png.write(to: outURL)
}
EOF

ICONSET_DIR="$BUILD_DIR/AppIcon.iconset"
mkdir -p "$ICONSET_DIR"
BASE_PNG="$BUILD_DIR/icon_1024.png"
swiftc "$BUILD_DIR/make_icon.swift" -o "$BUILD_DIR/make_icon"
"$BUILD_DIR/make_icon" "$BASE_PNG"

for SZ in 16 32 128 256 512; do
    sips -z $SZ $SZ "$BASE_PNG" --out "$ICONSET_DIR/icon_${SZ}x${SZ}.png" >/dev/null
    SZ2=$((SZ * 2))
    sips -z $SZ2 $SZ2 "$BASE_PNG" --out "$ICONSET_DIR/icon_${SZ}x${SZ}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET_DIR" -o "$APP_BUNDLE/Contents/Resources/AppIcon.icns"

# 6. Compile native macOS Cocoa + WKWebView Desktop App binary
echo "⚡ Yerel macOS masaüstü arayüzü (Cocoa + WKWebView) derleniyor..."
cat << 'EOF' > "$BUILD_DIR/main.swift"
import Cocoa
import WebKit

class AppDelegate: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate {
    var window: NSWindow!
    var webView: WKWebView!
    var backendProcess: Process?
    var pollTimer: Timer?
    let serverURL = URL(string: "http://127.0.0.1:7890")!
    let statusURL = URL(string: "http://127.0.0.1:7890/api/status")!

    func applicationDidFinishLaunching(_ notification: Notification) {
        setupMainMenu()

        let screenRect = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        let width = min(1480, screenRect.width * 0.92)
        let height = min(920, screenRect.height * 0.90)
        let winRect = NSRect(
            x: screenRect.origin.x + (screenRect.width - width) / 2,
            y: screenRect.origin.y + (screenRect.height - height) / 2,
            width: width,
            height: height
        )

        window = NSWindow(
            contentRect: winRect,
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.title = "FM 2027 Scout Mac"
        window.appearance = NSAppearance(named: .darkAqua)
        window.backgroundColor = NSColor(calibratedRed: 0.04, green: 0.05, blue: 0.08, alpha: 1.0)
        window.minSize = NSSize(width: 1024, height: 680)

        let config = WKWebViewConfiguration()
        webView = WKWebView(frame: window.contentView!.bounds, configuration: config)
        webView.autoresizingMask = [.width, .height]
        webView.uiDelegate = self
        webView.navigationDelegate = self
        webView.setValue(false, forKey: "drawsBackground")

        window.contentView?.addSubview(webView)
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)

        loadSplashHTML()
        ensureBackendRunningAndConnect()
    }

    func loadSplashHTML() {
        let html = """
        <!DOCTYPE html>
        <html>
        <head>
        <meta charset="utf-8">
        <style>
          body {
            margin: 0; height: 100vh; display: flex; flex-direction: column;
            align-items: center; justify-content: center;
            background: #0a0d14; color: #f1f5f9;
            font-family: -apple-system, BlinkMacSystemFont, sans-serif;
            user-select: none;
          }
          .logo {
            width: 76px; height: 76px; border-radius: 20px;
            background: linear-gradient(135deg, #06b6d4, #6366f1, #a855f7);
            display: flex; align-items: center; justify-content: center;
            font-size: 32px; font-weight: 900; color: white;
            box-shadow: 0 12px 32px rgba(6, 182, 212, 0.28);
            margin-bottom: 20px;
          }
          h1 { margin: 0 0 8px 0; font-size: 20px; font-weight: 800; letter-spacing: 0.5px; }
          p { margin: 0; font-size: 13px; color: #94a3b8; }
          .spinner {
            margin-top: 24px; width: 28px; height: 28px;
            border: 3px solid rgba(6, 182, 212, 0.2);
            border-top-color: #06b6d4; border-radius: 50%;
            animation: spin 0.8s linear infinite;
          }
          @keyframes spin { to { transform: rotate(360deg); } }
        </style>
        </head>
        <body>
          <div class="logo">FM</div>
          <h1>FM 2027 SCOUT MAC</h1>
          <p>Scout motoru ve oyuncu veritabanı hazırlanıyor...</p>
          <div class="spinner"></div>
        </body>
        </html>
        """
        webView.loadHTMLString(html, baseURL: nil)
    }

    func ensureBackendRunningAndConnect() {
        checkServerReady { [weak self] ready in
            guard let self = self else { return }
            if ready {
                DispatchQueue.main.async {
                    self.webView.load(URLRequest(url: self.serverURL))
                }
            } else {
                self.startBackendSubprocess()
                DispatchQueue.main.async {
                    self.pollTimer = Timer.scheduledTimer(withTimeInterval: 0.4, repeats: true) { [weak self] timer in
                        guard let self = self else { return }
                        self.checkServerReady { isUp in
                            if isUp {
                                DispatchQueue.main.async {
                                    timer.invalidate()
                                    self.webView.load(URLRequest(url: self.serverURL))
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    func checkServerReady(completion: @escaping (Bool) -> Void) {
        var req = URLRequest(url: statusURL)
        req.timeoutInterval = 0.8
        URLSession.shared.dataTask(with: req) { _, response, error in
            if let http = response as? HTTPURLResponse, http.statusCode == 200, error == nil {
                completion(true)
            } else {
                completion(false)
            }
        }.resume()
    }

    func startBackendSubprocess() {
        guard let resPath = Bundle.main.resourcePath else { return }
        let scriptPath = (resPath as NSString).appendingPathComponent("start_backend.sh")
        let proc = Process()
        proc.executableURL = URL(fileURLWithPath: "/bin/bash")
        proc.arguments = [scriptPath]
        try? proc.run()
        self.backendProcess = proc
    }

    // Native file upload dialog support for <input type="file"> inside WKWebView
    func webView(
        _ webView: WKWebView,
        runOpenPanelWith parameters: WKOpenPanelParameters,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping ([URL]?) -> Void
    ) {
        let panel = NSOpenPanel()
        panel.canChooseFiles = true
        panel.canChooseDirectories = false
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.beginSheetModal(for: window) { result in
            if result == .OK {
                completionHandler(panel.urls)
            } else {
                completionHandler(nil)
            }
        }
    }

    func setupMainMenu() {
        let mainMenu = NSMenu()

        // App Menu
        let appMenuItem = NSMenuItem()
        mainMenu.addItem(appMenuItem)
        let appMenu = NSMenu()
        appMenuItem.submenu = appMenu
        appMenu.addItem(withTitle: "FM 2027 Scout Hakkında", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        appMenu.addItem(NSMenuItem.separator())
        appMenu.addItem(withTitle: "Yenile", action: #selector(reloadWebView), keyEquivalent: "r")
        appMenu.addItem(NSMenuItem.separator())
        appMenu.addItem(withTitle: "FM 2027 Scout'tan Çık", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")

        // Edit Menu (enables Cmd+C, Cmd+V, Cmd+A in inputs)
        let editMenuItem = NSMenuItem()
        mainMenu.addItem(editMenuItem)
        let editMenu = NSMenu(title: "Düzen")
        editMenuItem.submenu = editMenu
        editMenu.addItem(withTitle: "Geri Al", action: Selector(("undo:")), keyEquivalent: "z")
        editMenu.addItem(withTitle: "Kes", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        editMenu.addItem(withTitle: "Kopyala", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "Yapıştır", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(withTitle: "Tümünü Seç", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")

        NSApp.mainMenu = mainMenu
    }

    @objc func reloadWebView() {
        webView.reload()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return true
    }

    func applicationWillTerminate(_ notification: Notification) {
        if let proc = backendProcess, proc.isRunning {
            proc.terminate()
        }
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.regular)
let delegate = AppDelegate()
app.delegate = delegate
app.run()
EOF

swiftc -O "$BUILD_DIR/main.swift" -framework Cocoa -framework WebKit -o "$APP_BUNDLE/Contents/MacOS/FM2027Scout"

# 7. Create Info.plist
cat << EOF > "$APP_BUNDLE/Contents/Info.plist"
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleExecutable</key>
    <string>FM2027Scout</string>
    <key>CFBundleIconFile</key>
    <string>AppIcon</string>
    <key>CFBundleIdentifier</key>
    <string>com.fm2027.scout.mac</string>
    <key>CFBundleName</key>
    <string>FM 2027 Scout</string>
    <key>CFBundleDisplayName</key>
    <string>FM 2027 Scout</string>
    <key>CFBundlePackageType</key>
    <string>APPL</string>
    <key>CFBundleShortVersionString</key>
    <string>1.1.0</string>
    <key>CFBundleVersion</key>
    <string>110</string>
    <key>LSMinimumSystemVersion</key>
    <string>12.0</string>
    <key>NSHighResolutionCapable</key>
    <true/>
    <key>NSAppTransportSecurity</key>
    <dict>
        <key>NSAllowsArbitraryLoads</key>
        <true/>
    </dict>
</dict>
</plist>
EOF

# Ad-hoc codesign the .app bundle so macOS launches it cleanly
codesign --force --deep --sign - "$APP_BUNDLE" 2>/dev/null || true

# Copy .app to project root as well for direct convenience
rm -rf "$DIR/$APP_NAME.app"
cp -R "$APP_BUNDLE" "$DIR/$APP_NAME.app"

# 8. Add /Applications symlink to DMG staging folder and build .dmg
ln -s /Applications "$STAGING_DIR/Applications"

echo "💿 Disk kalıbı ($DMG_NAME) oluşturuluyor..."
hdiutil create \
    -volname "FM 2027 Scout Mac" \
    -srcfolder "$STAGING_DIR" \
    -ov \
    -format UDZO \
    "$DIR/$DMG_NAME" >/dev/null

rm -rf "$BUILD_DIR"

echo "======================================================="
echo "✅ TAMAMLANDI!"
echo "   • Uygulama Paketi : $DIR/$APP_NAME.app"
echo "   • Kurulum İmajı   : $DIR/$DMG_NAME"
echo "======================================================="

