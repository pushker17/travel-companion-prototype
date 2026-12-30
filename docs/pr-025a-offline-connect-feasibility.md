# PR-025A — Travel Together / technical feasibility
**Decision: isolated feasibility only; conditional proceed to physical research, NOT permission to ship PR-025B.** Baseline main: 36e6347b3ef6343a2cdea493f02fda14f1f14a3c (PR #60). 30 December 2026.
The current PWA remains unchanged. No SDK, native build, radio permissions, remote endpoint, accounts, app navigation, storage migration, telemetry or production security policy change. No live Mappls interaction. The model is Node-only, synthetic and intentionally not deployed as an application capability.

## Product / first acceptance scope
One optional trip-scoped entry later, foreground only. Share short plain text (e.g. meet here, I am okay, where are you?, need help) between two mutually trusted nearby devices. Connection state and pending/received/expired status; a receiver ACK confirms the peer app received a message, not that a human read it or help is coming. No messages to strangers, mesh relay, always-on background tracking, voice/video/file transfer, emergency rescue, public location sharing or reliance on guaranteed range. No new tab. No real personal trip data for experimental tests.

## Options and evidence
| Option | Fit / constraints | Decision |
|---|---|---|
| Existing PWA + Web Bluetooth | Browser support is uneven and APIs focus on BLE peripheral interaction. No general cross-platform phone-to-phone guarantee. | Reject as standalone transport, not production-ready. |
| Local network WebRTC data channel | Encrypted transport via DTLS, but peers still need out-of-band signalling/ICE exchange, connectivity on a common local network and browser/OS support. Without shared network or a way to exchange signalling, no guaranteed link. No internet servers necessary for a local-only experiment. | Keep as bounded experimental fallback; require independent device data and authenticated binding before proceeding. |
| Google Nearby Connections (Android/iOS native SDK) | Official docs describe peer discovery and encrypted offline connections over available Bluetooth / Wi-Fi transports and mutual acceptance. Android needs supported Play services/permissions; Swift integration needs Xcode plus appropriate local-network/Bluetooth/location capabilities. Usage analytics/devices metrics may be collected; review SDK distribution, licence, telemetry and consent before adopting. Physical behaviour varies across devices. | Leading candidate. Build and validate a separate signed Android test app only after approval. No SDK installed today; iOS follows proven Android experiment. |
| Custom native BLE/Wi-Fi networking | High protocol, identity, platform, battery and troubleshooting burden; no need to invent crypto or mesh. | Defer unless measured requirements cannot be met by supported SDK. |

Sources (official technical docs reviewed 30 Dec 2026):
- https://developers.google.com/nearby/connections/overview (offline media, encrypted transport, diagnostics)
- https://developers.google.com/nearby/connections/android/get-started (permissions / Play services)
- https://developers.google.com/nearby/connections/swift/get-started (iOS permissions / capabilities)
- https://developers.google.com/nearby/connections/android/manage-connections and https://developers.google.com/nearby/connections/swift/manage-connections (verification)
- https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API (browser scope)
- https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Connectivity and https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Using_data_channels (signalling / encrypted data)
- https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy (local network access)
No vendor licence, telemetry opt-out enforcement, production service compatibility, native package size, sustained battery use, actual range or cross-device latency has been verified.

## Proposed architecture, subject to implementation review
```
Existing PWA (unchanged; no local data migration)
        |
        | future opt-in trip coordination UI and minimal capability API
        | (not present in public app)
        v
Native adapter / permission + session lifecycle
        | -> OS keystore / keychain as appropriate; no secrets in web bundle
        | -> approved transport, verified peer identity + encrypted session
        | -> bounded local message memory/store (separate from trip data)
        v
Trusted peer adapter (same rules)
```
Fallback: no adapter, user refuses permissions or session cannot pair => current PWA remains normal. No cloud relay/auto transfer. Continue to existing offline shell. Do not run remote web content or arbitrary bridge commands in a privileged WebView. Native shell and browser often have separate storage; reuse UI only after isolated pilot proves safe and user approves a separately designed transfer strategy. Do not assume protected exports can be restored, or force switching to native. Do not add backend or loosen current CSP. App bundle, 10 offline assets and existing storage untouched at this stage.

## Trust boundary and lifecycle
- Discovery explicitly started only in foreground by the user; ephemeral identifiers, no travel details or personal names advertised. Time-bound permissions, failure and disconnect states; stop scanning when inactive/denied/expired. No connection to strangers/automatic unknown peer pairing.
- Verify the transport-provided authentication code on BOTH screens through an explicit comparison; never auto accept. For WebRTC, authenticate out-of-band signalling and bind identity to the negotiated transport. Encrypted channel alone is not identity verification. Platform crypto and secure key storage; independent review, no bespoke encryption. For the model only, peer identity is a harness parameter, not established by code.
- Versioned short-text messages, strict schema, max byte length, time-bounded session, unique ID scoped to peer/session, exact duplicate handling, invalid/replayed/oversized packets rejected. ACK bound to authenticated peer/session/message after receiver acceptance. Pending only on timeout or lost connection; bounded manual reconnect/retry. Received does not imply read.
- No automatic upload; default transient in-memory messages; session close clears records; if disk storage approved later, use OS secure protection, explicit retention/delete, backup exclusion and no content diagnostics. Review trace/log/SDK network activity on real devices.
- No HTML injection: plain text rendering, strict bridge operation allowlist, origin validation, payload limits, no arbitrary scripts, URL opens, file access, or raw storage access. Deny unknown actions; reject malformed/oversized input before processing.
- Session/queue defaults below are experimental, not final product requirements. Rate limiting, actual transport revocation, random session identity, cryptographic key management, real secure expiry clock and lifecycle tests remain required before native implementation.

## Executable isolated lab
`node tests/pr025a-offline-connect-smoke-test.js`: 14 deterministic synthetic scenarios in a Node process; no external connection, no files written, no production imports. `tests/qa/pr025a-model.cjs` models two mutually consenting roles, pending vs received, retry/dedupe, wrong identity/session and payload checks, 240 UTF-8 bytes, max 32 records per direction in a 10-minute synthetic session, 60-second pending expiry. The values are proposed engineering caps, not tested range/latency. An authenticated transport is ASSUMED. Synthetic code is not real cryptography, legitimate peer deceit is not prevented, and no transport can promise receipt by a human. Do not use the model in production or expose it via a browser bridge. The smoke suite is run by both existing CI workflows. Existing native/PWA code is never modified.

`node tests/qa/pr025a-webrtc-probe.cjs` is an OPTIONAL disposable browser probe with two local peers inside one browser page, empty ICE server list and in-process SDP exchange. No external signalling, app HTML or stored profile. This helps verify browser data-channel plumbing only; it does not prove two phones, shared-LAN setup, permission, authenticated peer identity or offline radio. Run with installed isolated Playwright/Chromium; record pass/fail separately. If browser unavailable record BLOCKED, not a pass. This optional experiment is not required for the documentation/QA-only merge, but is required for a WebRTC transport decision.

## Next physical experiment (not performed)
Only after owner approves isolated native test build and provider due diligence. Android: two spare phones or synthetic profiles, tested Android OS and Play services; no user records, no existing browser storage access. Native AP test with Wi-Fi/Bluetooth available and data/Internet unavailable: turn airplane mode on and selectively re-enable needed radios; verify internet cannot be reached from devices. For WebRTC, two spare phones on a local hotspot/LAN with no upstream internet, authenticated out-of-band offer/answer exchange (e.g. manually compare verification code / transfer bounded SDP privately); no STUN/TURN or server. If shared LAN unavailable, record unsupported. iOS test later with signed Xcode build; no attempt to bypass OS permissions.

| Test | Evidence / criterion |
|---|---|
| Explicit pairing, mismatch, refusal | Both confirm the same authenticated code; wrong code, denial, unknown peer, revoked session fail; no packet before verification |
| Internet unavailable | All selected devices can't reach internet; peer link and ACK at agreed nearby distance if supported; logs show no forced cloud relay |
| Range and environment | 1m/5m/10m/20m clear and obstructed; record device type, radio modes, observed range, latency distribution and fail rate; no guaranteed range |
| Reconnect / lifecycle | Close/lock/suspend, radio toggle, move apart, reconnect, terminate process; pending remains truthful, no stale replay, no background scanning by default |
| Abuse, bounds, logs | Oversize, malicious text, forged identity/ACK on actual authenticated transport, malformed protocol, duplicate/replay, denied permissions and SDK telemetry; no private payload in logs or diagnostic requests |
| Size and battery | Measure same device, clean baseline vs test build; record package/install bytes, cold start, 30-minute idle+active battery; set owner-approved non-regression budgets before choosing SDK |
| Saved records | Existing PWA version, offline pack, real/synthetic saved trip/priority/budget unchanged. App remains usable if native absent; no restore assumption |
| Acceptance | Pre-agreed foreground nearby matrix: target >=95% acknowledged within 5 seconds (report denominator, exceptions, no reliability guarantee); no critical privacy/security/data defect, no unacceptable size/battery cost |

For each arm use 20 synthetic messages at each agreed condition per direction; count all attempts including drops/expiry, report p50/p95 for delivered samples and failures separately. Stop on privacy, safety, data loss or permission issue. Record outcomes privately, no passenger details. No pilot feature launch until native/device/security evidence meets gate; test iOS interoperability before a cross-platform promise. No production provider enablement or new feature starts just because docs merge.
