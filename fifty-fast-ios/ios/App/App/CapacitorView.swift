import SwiftUI
import Capacitor
import WebKit

// The keyboard plugin makes room by shrinking the web view. SwiftUI sets the size of the view it is given again whenever it lays out the screen,
// which put the web view back under the keyboard. So SwiftUI gets a plain view that always fills the screen, and the web view lives inside it.
public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> ScreenViewController {
        ScreenViewController()
    }

    public func updateUIViewController(_ vc: ScreenViewController, context: Context) {}
}

public final class ScreenViewController: UIViewController {
    private let web = CAPBridgeViewController()
    private var page: NSKeyValueObservation?

    public override func viewDidLoad() {
        super.viewDidLoad()
        addChild(web)
        web.view.frame = view.bounds
        web.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]   // turning the phone keeps the room left for the keyboard
        view.backgroundColor = web.view.backgroundColor
        view.addSubview(web.view)
        web.didMove(toParent: self)
        // The page's own color shows around the keyboard's round corners too, light or dark, and past the end of a page that springs.
        // There Capacitor leaves the light color of its settings, which is a white gap on a dark page.
        page = web.webView?.observe(\.underPageBackgroundColor, options: [.new]) { [weak self] web, _ in
            self?.view.backgroundColor = web.underPageBackgroundColor
            web.scrollView.backgroundColor = web.underPageBackgroundColor
        }
        if let webView = web.webView { feelNative(webView) }
        showLoading()
    }

    // The launch screen stays on top until native.js says that the start page is drawn, so nobody sees it half built.
    // native.js says it four seconds after the page is read, even if something is missing. So no word means that there is no page yet,
    // and this stays rather than an empty screen, for a minute at most.
    private var loading: UIView?
    private func showLoading() {
        guard let cover = UIStoryboard(name: "LaunchScreen", bundle: nil).instantiateInitialViewController()?.view else { return }
        cover.frame = view.bounds
        cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(cover)
        loading = cover
        web.webView?.configuration.userContentController.add(Drawn { [weak self] in self?.hideLoading() }, name: "drawn")
        DispatchQueue.main.asyncAfter(deadline: .now() + 60) { [weak self] in self?.hideLoading() }
    }

    private func hideLoading() {
        guard let cover = loading else { return }
        loading = nil
        UIView.animate(withDuration: 0.25, animations: { cover.alpha = 0 }, completion: { _ in cover.removeFromSuperview() })
    }

    // Capacitor turns off the spring at the end of a page, which makes scrolling feel stiff, and leaves out the swipe back from the left edge.
    private var swipe: SwipeBack?, slides: Slides?
    private func feelNative(_ webView: WKWebView) {
        webView.scrollView.bounces = true
        swipe = SwipeBack(webView, in: view)
        slides = Slides(webView, in: view)
        swipe?.slides = slides
    }

    public override func viewWillTransition(to size: CGSize, with coordinator: UIViewControllerTransitionCoordinator) {
        super.viewWillTransition(to: size, with: coordinator)
        swipe?.forget()
        slides?.stop()
    }

    public override var childForStatusBarStyle: UIViewController? { web }
    public override var childForStatusBarHidden: UIViewController? { web }
    public override var childForHomeIndicatorAutoHidden: UIViewController? { web }
}

// The swipe back from the left edge, as in an iPhone's own apps: the screen follows the finger, and the one before it lies underneath.
// Safari's own swipe isn't used, because it shows an empty screen whenever the two screens are scrolled to different places, or its picture is gone.
// Each screen is a step in the page's history (app.js). native.js says when one is left, and a picture of it is taken then, before the page changes.
// During the swipe only pictures move. The page goes back behind them and is shown once it is drawn.
final class SwipeBack: NSObject, WKScriptMessageHandler, UIGestureRecognizerDelegate {
    private weak var web: WKWebView?
    private weak var home: UIView?
    weak var slides: Slides?
    private var pictures: [Int: UIView] = [:]   // of the screens before this one, by their step
    private var step = 0, may = false
    private var stage: UIView?, top: UIView?, under: UIView?, shade: UIView?
    private var ending = false, arrived = false, drawn = false
    private var mark = 0   // tells one swipe from the next

    init(_ web: WKWebView, in home: UIView) {
        self.web = web; self.home = home
        super.init()
        web.configuration.userContentController.add(self, name: "swipeBack")
        let edge = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(pan(_:)))
        edge.edges = .left; edge.delegate = self
        home.addGestureRecognizer(edge)
        web.scrollView.panGestureRecognizer.require(toFail: edge)
    }

    // {step, may}: where the page is, and if a swipe may go back. {left, whole}: that screen is being left; whole is false while it still moves.
    // {drawn}: the page has gone back. {forget}: the pictures no longer fit, as after changing to the dark look.
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let said = message.body as? [String: Any] else { return }
        if let left = said["left"] as? Int {
            pictures = pictures.filter { $0.key < left }
            if said["whole"] as? Bool == true { pictures[left] = web?.snapshotView(afterScreenUpdates: false) }
        }
        if let now = said["step"] as? Int { step = now; pictures = pictures.filter { $0.key < now } }
        if let now = said["may"] as? Bool { may = now }
        if said["forget"] != nil { forget() }
        if said["drawn"] != nil { drawn = true; leave() }
    }

    func forget() { pictures = [:] }

    func gestureRecognizerShouldBegin(_ gesture: UIGestureRecognizer) -> Bool { ready }
    var ready: Bool { may && step > 0 && (stage == nil || ending && drawn) }

    @objc private func pan(_ edge: UIScreenEdgePanGestureRecognizer) {
        let x = edge.translation(in: home).x
        switch edge.state {
        case .began: begin()
        case .changed: move(x)
        case .ended: end(x, speed: edge.velocity(in: home).x)
        case .cancelled, .failed: end(0, speed: 0)
        default: break
        }
    }

    func begin() {
        clear()
        slides?.stop()
        guard let web, let home else { return }
        // Without a picture the page slides back by itself, which is better than an empty screen.
        guard let under = pictures[step - 1], let now = web.snapshotView(afterScreenUpdates: false) else { return back(shown: false) }
        let stage = UIView(frame: home.bounds), top = UIView(frame: home.bounds), shade = UIView(frame: home.bounds)
        stage.backgroundColor = home.backgroundColor; top.backgroundColor = home.backgroundColor; shade.backgroundColor = .black
        stage.clipsToBounds = true
        under.frame.origin = web.convert(.zero, to: home); now.frame.origin = under.frame.origin
        top.layer.shadowOpacity = 0.18; top.layer.shadowRadius = 8; top.layer.shadowOffset = .zero
        top.layer.shadowPath = UIBezierPath(rect: top.bounds).cgPath
        top.addSubview(now)
        for part in [under, shade, top] { stage.addSubview(part) }
        home.addSubview(stage)
        (self.stage, self.top, self.under, self.shade) = (stage, top, under, shade)
        home.endEditing(true)
        move(0)
    }

    func move(_ x: CGFloat) {
        guard let stage, !ending else { return }
        place(max(0, min(1, x / stage.bounds.width)))
    }

    private func place(_ part: CGFloat) {
        guard let stage else { return }
        top?.transform = CGAffineTransform(translationX: part * stage.bounds.width, y: 0)
        under?.transform = CGAffineTransform(translationX: (part - 1) * 0.28 * stage.bounds.width, y: 0)
        shade?.alpha = (1 - part) * 0.12
    }

    func end(_ x: CGFloat, speed: CGFloat) {
        guard let stage, !ending else { return }
        ending = true
        let width = stage.bounds.width, going = speed > -200 && (x > width / 2 || speed > 350), rest = going ? width - x : x
        let time = max(0.14, min(0.34, rest / max(abs(speed), width * 2.2)))
        let this = mark
        stage.isUserInteractionEnabled = false   // a quick tap already reaches the page behind
        if going { back(shown: true) } else { drawn = true }
        UIView.animate(withDuration: time, delay: 0, options: [.curveEaseOut, .allowUserInteraction], animations: { self.place(going ? 1 : 0) }, completion: { _ in
            guard this == self.mark else { return }
            self.arrived = true; self.leave()
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { if this == self.mark { self.clear() } }   // should the page not answer
        })
    }

    private func back(shown: Bool) { web?.evaluateJavaScript("window.SWIPE?.(\(shown))") }

    private func leave() {
        guard let stage, arrived, drawn else { return }
        let this = mark
        UIView.animate(withDuration: 0.1, delay: 0, options: .allowUserInteraction, animations: { stage.alpha = 0 }, completion: { _ in if this == self.mark { self.clear() } })
    }

    private func clear() {
        mark += 1
        under?.transform = .identity
        stage?.removeFromSuperview()
        (stage, top, under, shade) = (nil, nil, nil, nil)
        (ending, arrived, drawn) = (false, false, false)
    }
}

// How a screen gives way to the next one. motion.js says {hold: way} in the moment that the page changes, and a picture of the old screen is laid over it
// before anyone sees that. {go, bar} comes once the new screen is drawn: then the picture and the page itself move, without the page's help.
// bar is the height of the tab bar if both screens have it, which then stays where it is. {stop}: show the page as it is.
final class Slides: NSObject, WKScriptMessageHandler {
    private weak var web: WKWebView?
    private weak var home: UIView?
    private var old: UIView?, shade: UIView?, bar: UIView?
    private var way = "", mark = 0
    private var typed = false   // the old screen had the keyboard up

    init(_ web: WKWebView, in home: UIView) {
        self.web = web; self.home = home
        super.init()
        web.configuration.userContentController.add(self, name: "slides")
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let said = message.body as? [String: Any] else { return }
        if let way = said["hold"] as? String { hold(way) }
        if said["go"] != nil { go(bar: said["bar"] as? CGFloat ?? 0) }
        if said["stop"] != nil { stop() }
    }

    func stop() {
        mark += 1
        web?.layer.removeAnimation(forKey: "slide")
        for part in [old, shade, bar] { part?.removeFromSuperview() }
        (old, shade, bar) = (nil, nil, nil)
    }

    private func hold(_ way: String) {
        stop()
        guard let web, let home, let picture = web.snapshotView(afterScreenUpdates: false) else { return }
        // With the keyboard up the picture ends above it, so the page's color fills the rest. Otherwise the new screen shows there before it slides.
        let whole = UIView(frame: home.bounds)
        whole.backgroundColor = home.backgroundColor
        whole.isUserInteractionEnabled = false   // a quick tap reaches the new page
        picture.frame.origin = web.convert(.zero, to: home)
        whole.addSubview(picture)
        home.insertSubview(whole, aboveSubview: web.superview === home ? web : home.subviews[0])
        (old, self.way) = (whole, way)
        typed = web.bounds.height < home.bounds.height - 1
        let this = mark
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { if this == self.mark, self.shade == nil { self.go(bar: 0) } }   // should the page not answer
    }

    private func go(bar height: CGFloat, tries: Int = 8) {
        guard let web, let home, let old, shade == nil else { return }
        let size = home.bounds.size, phone = size.width <= 600, this = mark
        if typed, tries > 0 {
            // The page gets its full height back as the keyboard leaves, and needs a moment to draw it.
            let full = web.bounds.height >= size.height - 1
            DispatchQueue.main.asyncAfter(deadline: .now() + (full ? 0.06 : 0.04)) { if this == self.mark { self.go(bar: height, tries: full ? 0 : tries - 1) } }
            return
        }
        let shade = UIView(frame: home.bounds)
        shade.backgroundColor = .black; shade.isUserInteractionEnabled = false; shade.alpha = 0
        self.shade = shade
        CATransaction.begin()
        CATransaction.setCompletionBlock { if this == self.mark { self.stop() } }
        if phone && way != "rise" {
            // As in an iPhone's own apps: the further screen on top, the nearer one a little aside and darker.
            let further = way == "push"
            if further { home.insertSubview(old, belowSubview: web) }
            home.insertSubview(shade, belowSubview: further ? web : old)
            slide(web, x: further ? (size.width, 0) : (-0.28 * size.width, 0))
            slide(old, x: further ? (0, -0.28 * size.width) : (0, size.width))
            fade(shade, further ? (0, 0.12) : (0.12, 0), time: 0.36)
        } else {
            // A whole wide screen sliding by is a lot, so the new one comes a short way while the old one fades.
            slide(web, x: (way == "push" ? 28 : way == "pop" ? -28 : 0, 0), y: (way == "rise" ? 32 : 0, 0))
            fade(old, (1, 0), time: 0.2)
        }
        if height > 0, phone, let bar = web.resizableSnapshotView(from: CGRect(x: 0, y: web.bounds.height - height, width: web.bounds.width, height: height), afterScreenUpdates: false, withCapInsets: .zero) {
            bar.frame.origin = web.convert(CGPoint(x: 0, y: web.bounds.height - height), to: home)
            bar.isUserInteractionEnabled = false
            home.addSubview(bar)
            self.bar = bar
        }
        CATransaction.commit()
    }

    // Only what is seen moves. The views themselves stay, so taps, the keyboard and the page's size know nothing of it.
    private func slide(_ view: UIView, x: (CGFloat, CGFloat), y: (CGFloat, CGFloat) = (0, 0)) {
        let move = CABasicAnimation(keyPath: "transform")
        move.fromValue = CATransform3DMakeTranslation(x.0, y.0, 0); move.toValue = CATransform3DMakeTranslation(x.1, y.1, 0)
        run(move, on: view, time: 0.36)
    }

    private func fade(_ view: UIView, _ part: (Float, Float), time: Double) {
        let change = CABasicAnimation(keyPath: "opacity")
        change.fromValue = part.0; change.toValue = part.1
        run(change, on: view, time: time)
    }

    private func run(_ animation: CABasicAnimation, on view: UIView, time: Double) {
        animation.duration = time
        animation.timingFunction = CAMediaTimingFunction(controlPoints: 0.32, 0.72, 0, 1)
        animation.fillMode = .both; animation.isRemovedOnCompletion = view === web   // the pictures keep their last place until they are taken away
        animation.preferredFrameRateRange = CAFrameRateRange(minimum: 80, maximum: 120, preferred: 120)
        view.layer.add(animation, forKey: "slide")
    }
}

// native.js says once that the start page is drawn.
private final class Drawn: NSObject, WKScriptMessageHandler {
    private let then: () -> Void
    init(_ then: @escaping () -> Void) { self.then = then }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) { then() }
}
