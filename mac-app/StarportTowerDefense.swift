import Cocoa
import WebKit

final class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate {
  private var window: NSWindow!
  private var webView: WKWebView!

  func applicationDidFinishLaunching(_ notification: Notification) {
    let configuration = WKWebViewConfiguration()
    configuration.websiteDataStore = .default()
    configuration.preferences.javaScriptCanOpenWindowsAutomatically = false

    webView = WKWebView(frame: .zero, configuration: configuration)
    webView.navigationDelegate = self

    window = NSWindow(
      contentRect: NSRect(x: 0, y: 0, width: 1280, height: 760),
      styleMask: [.titled, .closable, .miniaturizable, .resizable],
      backing: .buffered,
      defer: false
    )
    window.center()
    window.title = "星港塔防"
    window.minSize = NSSize(width: 1024, height: 640)
    window.contentView = webView
    window.makeKeyAndOrderFront(nil)

    NSApp.activate(ignoringOtherApps: true)
    loadGame()
  }

  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
    true
  }

  private func loadGame() {
    guard let resourceURL = Bundle.main.resourceURL else {
      showLoadError("找不到 App 资源目录。")
      return
    }

    let webRoot = resourceURL.appendingPathComponent("web", isDirectory: true)
    let indexURL = webRoot.appendingPathComponent("index.html")

    if FileManager.default.fileExists(atPath: indexURL.path) {
      webView.loadFileURL(indexURL, allowingReadAccessTo: webRoot)
    } else {
      showLoadError("找不到 index.html。请重新运行构建脚本。")
    }
  }

  private func showLoadError(_ message: String) {
    let html = """
    <!doctype html>
    <html lang="zh-CN">
      <meta charset="utf-8" />
      <body style="font: 16px -apple-system; padding: 32px; background: #10131a; color: white;">
        <h1>星港塔防加载失败</h1>
        <p>\(message)</p>
      </body>
    </html>
    """
    webView.loadHTMLString(html, baseURL: nil)
  }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
