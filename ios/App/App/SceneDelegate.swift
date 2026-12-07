import UIKit
import AVFoundation
import Capacitor
import WebKit

private final class GameViewController: CAPBridgeViewController {
    private var requestedLandscape = false

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)

        guard !requestedLandscape, traitCollection.userInterfaceIdiom == .pad,
              let scene = view.window?.windowScene else { return }
        requestedLandscape = true

        if view.bounds.width < view.bounds.height {
            scene.requestGeometryUpdate(.iOS(interfaceOrientations: .landscape))
        }
    }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private var mediaSuspended = false

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        do {
            try AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: .mixWithOthers)
        } catch {
            NSLog("Seed Sling could not configure the audio session: %@", error.localizedDescription)
        }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = GameViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func sceneWillResignActive(_ scene: UIScene) {
        setMediaSuspended(true)
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        setMediaSuspended(false)
    }

    private func setMediaSuspended(_ suspended: Bool) {
        guard mediaSuspended != suspended,
              let webView = (window?.rootViewController as? GameViewController)?.webView else { return }
        mediaSuspended = suspended
        webView.setAllMediaPlaybackSuspended(suspended)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
