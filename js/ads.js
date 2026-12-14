// Monetization abstraction. No third-party scripts or network requests are made by this file.
// A portal build (CrazyGames / Poki) adds that portal's SDK <script> to its own index.html; this
// module then detects it and routes the calls. Until then every call is a safe no-op.
const none = {
  name: 'none',
  init: async () => {},
  gameplayStart() {}, gameplayStop() {}, happyTime() {},
  interstitial: async () => false,
  rewarded: async () => ({ granted: false, placeholder: true })
};
function crazy(SDK) { // CrazyGames HTML5 SDK v3 (adapter not yet tested against the live SDK)
  return {
    name: 'crazygames',
    init: async () => { if (SDK.init) await SDK.init(); },
    gameplayStart() { try { SDK.game.gameplayStart(); } catch (e) {} },
    gameplayStop() { try { SDK.game.gameplayStop(); } catch (e) {} },
    happyTime() { try { SDK.game.happytime(); } catch (e) {} },
    interstitial: () => new Promise((res) => { try { SDK.ad.requestAd('midgame', { adFinished: () => res(true), adError: () => res(false) }); } catch (e) { res(false); } }),
    rewarded: () => new Promise((res) => { try { SDK.ad.requestAd('rewarded', { adFinished: () => res({ granted: true }), adError: () => res({ granted: false }) }); } catch (e) { res({ granted: false }); } })
  };
}
function poki(P) { // Poki SDK v2 (adapter not yet tested against the live SDK)
  return {
    name: 'poki',
    init: async () => { try { await P.init(); } catch (e) {} },
    gameplayStart() { try { P.gameplayStart(); } catch (e) {} },
    gameplayStop() { try { P.gameplayStop(); } catch (e) {} },
    happyTime() {},
    interstitial: async () => { try { await P.commercialBreak(); return true; } catch (e) { return false; } },
    rewarded: async () => { try { return { granted: !!(await P.rewardedBreak()) }; } catch (e) { return { granted: false }; } }
  };
}
let provider = none;
export async function initAds() {
  try {
    if (window.CrazyGames && window.CrazyGames.SDK) provider = crazy(window.CrazyGames.SDK);
    else if (window.PokiSDK) provider = poki(window.PokiSDK);
    await provider.init();
  } catch (e) { provider = none; }
  return provider.name;
}
export const ads = {
  get name() { return provider.name; },
  gameplayStart: () => provider.gameplayStart(),
  gameplayStop: () => provider.gameplayStop(),
  happyTime: () => provider.happyTime(),
  interstitial: () => provider.interstitial(),
  rewarded: () => provider.rewarded()
};
