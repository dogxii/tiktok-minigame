// OMG TikTok Native Runtime v1
(function () {
    if (typeof TTMinis === 'undefined' || !TTMinis.game ||
        typeof TTMinis.game.createCanvas !== 'function') {
        throw new Error('[TikTok Native] Native Runtime unavailable. Open this package in TikTok DevTool.');
    }
    // Leave the first canvas and WebGL initialization to the Creator adapter.
    try {
        var info = TTMinis.game.getSystemInfoSync();
        if (!info.windowWidth || !info.windowHeight) console.warn('[TikTok Native] invalid viewport');
    } catch (_) { console.warn('[TikTok Native] system information unavailable'); }
})();
