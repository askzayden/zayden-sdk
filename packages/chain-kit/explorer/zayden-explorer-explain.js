/*! Zayden Explain for block explorers 0.1.2 | MIT | https://docs.askzayden.xyz/explorers/ */
// One script tag adds an "Explain" button to transaction, address and token pages of a block explorer
// (Blockscout, Gully Explorer, or any explorer with /tx/<hash>, /address/<address>, /token/<address> pages).
//   <script src="…/zayden-explorer-explain.js" integrity="…" crossorigin="anonymous" data-chain="base" data-chain-id="8453" defer></script>
// data-mode="link" (default) opens the answer on askzayden.xyz. data-mode="inline" shows it on your page: your site's
// origin must be listed with Zayden first (the siteOrigins field of your chain adapter).
// data-target="<css selector>" puts the button inside your own element; without it the button floats bottom right.
(function () {
  'use strict';
  var me = document.currentScript;
  if (!me || window.__zaydenExplorerExplain) return;
  window.__zaydenExplorerExplain = true;
  var cfg = me.dataset;
  var WIDGET = { src: 'https://docs.askzayden.xyz/hosted/widget/0.1.2/zayden-widget.js', integrity: 'sha384-CIvNoyDOrE9vrw4D5sB0zELb0liJCAxeuBjLaun+LVRlGiO6t4S8NmWWcrUGLmFm' };
  var ROUTES = [[/\/tx\/(0x[0-9a-fA-F]{64})(?:[/?#]|$)/, 'Explain this transaction'], [/\/(?:address|token)\/(0x[0-9a-fA-F]{40})(?:[/?#]|$)/, 'Explain this address']];
  var host = null, last = '';

  function subject() {
    var path = location.pathname + location.hash.replace(/^#/, '');
    for (var i = 0; i < ROUTES.length; i++) { var m = ROUTES[i][0].exec(path); if (m) return { input: m[1], label: cfg.label || ROUTES[i][1] }; }
    return null;
  }
  function loadWidget() {
    if (window.ZaydenWidget || document.querySelector('script[data-zayden-widget]')) return;
    var s = document.createElement('script');
    s.src = cfg.widgetSrc || WIDGET.src; if (!cfg.widgetSrc) { s.integrity = WIDGET.integrity; s.crossOrigin = 'anonymous'; }
    s.defer = true; s.setAttribute('data-zayden-widget', '');
    document.head.appendChild(s);
  }
  function place() {
    var s = subject();
    var key = s ? s.input : '';
    if (key === last && (!host || host.isConnected)) return;
    last = key;
    if (host) { host.remove(); host = null; }
    if (!s) return;
    loadWidget();
    var b = document.createElement('zayden-explain-button');
    b.setAttribute('input', s.input); b.setAttribute('label', s.label);
    if (cfg.chain) b.setAttribute('chain', cfg.chain);
    if (cfg.chainId) b.setAttribute('chain-id', cfg.chainId);
    b.setAttribute('mode', cfg.mode === 'inline' ? 'inline' : 'link');
    b.setAttribute('theme', cfg.theme || 'auto');
    if (cfg.baseUrl) b.setAttribute('base-url', cfg.baseUrl);
    var target = cfg.target ? document.querySelector(cfg.target) : null;
    host = document.createElement('div');
    host.setAttribute('data-zayden-explain', '');
    if (!target) host.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483000;max-width:min(420px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto';
    host.appendChild(b);
    (target || document.body).appendChild(host);
  }
  // explorers are single-page apps: watch address changes
  ['pushState', 'replaceState'].forEach(function (k) {
    var orig = history[k];
    history[k] = function () { var r = orig.apply(this, arguments); setTimeout(place, 0); return r; };
  });
  addEventListener('popstate', place); addEventListener('hashchange', place);
  if (cfg.target) new MutationObserver(function () { if (subject() && (!host || !host.isConnected)) { last = ''; place(); } }).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', place); else place();
})();
