/**
 * =============================================
 *  AD-MANAGER.JS — Pure Adsterra High-RPM Engine (V3.2)
 * =============================================
 *  - 100% dedicated to Adsterra (Popunder + Social Bar + Native Banner 4:1 + Smartlink + 300x250 Banners)
 *  - Zero low-CTR header banners (#adBannerHeader removed to prevent CPM dilution)
 *  - Lazy-loads only high-viewability 300x250 slots via IntersectionObserver (250px margin)
 *  - Guards against duplicate Native Banner injection when already pre-rendered in static HTML
 * =============================================
 */

(function () {
    'use strict';

    const CONFIG = {
        banners: {
            'adBannerContent': { key: '7b1a83c331bba9ffca5578fa5f7e56c7', w: 300, h: 250 },
            'playerAdSide': { key: '7b1a83c331bba9ffca5578fa5f7e56c7', w: 300, h: 250 }
        },
        scripts: {
            popunder: ['https://sufae.com/1/c47178ac0d23a0bd87322accefde9fc7'],
            socialbar: ['https://carwheelcn.com/14/88d720634f18389c613c9ccab28cea5f']
        },
        directLink: 'https://apiguinee.org/4/e1c2395d627677a3e5c9287579e151ea',
        nativeBanner: {
            script: 'https://carwheelcn.com/21/cd0dbf842c5869c64f306518743c7bad',
            containerId: 'container-cd0dbf842c5869c64f306518743c7bad'
        }
    };

    function loadAdsterraDeferred(containerId, key, width, height) {
        const container = document.getElementById(containerId);
        if (!container) return;

        container.innerHTML = '';
        container.style.cssText = 'display:flex; justify-content:center; align-items:center; min-height:' + height + 'px; width:100%; overflow:hidden;';

        const iframe = document.createElement('iframe');
        iframe.style.cssText = 'width:' + width + 'px; height:' + height + 'px; max-width:100%; border:none; overflow:hidden; display:block; background:#111115; color-scheme:dark;';
        iframe.src = '/ad-wrapper?key=' + encodeURIComponent(key) + '&width=' + width + '&height=' + height + '&format=iframe&v=212';
        iframe.title = 'Advertisement';
        container.appendChild(iframe);
    }

    function initNativeBanner() {
        const nb = CONFIG.nativeBanner;
        if (!nb.script || !nb.containerId) return;
        // Never double-inject if Native Banner 4:1 is already pre-rendered in static HTML
        if (document.getElementById(nb.containerId)) return;
        const host = document.getElementById('adNativeSlot');
        if (!host) return;
        const s = document.createElement('script');
        s.async = true;
        s.setAttribute('fetchpriority', 'high');
        s.setAttribute('data-cfasync', 'false');
        s.src = nb.script;
        host.appendChild(s);
        const div = document.createElement('div');
        div.id = nb.containerId;
        host.appendChild(div);
    }

    let adObserver = null;

    function initLazyAds() {
        const ids = Object.keys(CONFIG.banners);
        if (!('IntersectionObserver' in window)) {
            ids.forEach(function (id) {
                const conf = CONFIG.banners[id];
                if (document.getElementById(id)) loadAdsterraDeferred(id, conf.key, conf.w, conf.h);
            });
            return;
        }

        adObserver = new IntersectionObserver(function (entries, observer) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    const container = entry.target;
                    const conf = CONFIG.banners[container.id];
                    if (conf && !container.dataset.adLoaded) {
                        container.dataset.adLoaded = 'true';
                        loadAdsterraDeferred(container.id, conf.key, conf.w, conf.h);
                    }
                    observer.unobserve(container);
                }
            });
        }, {
            rootMargin: '250px 0px',
            threshold: 0.01
        });

        ids.forEach(function (id) {
            const el = document.getElementById(id);
            if (el) adObserver.observe(el);
        });
    }

    window.LusthubAds = {
        observe: function (containerId) {
            const el = document.getElementById(containerId);
            const conf = CONFIG.banners[containerId];
            if (!el || !conf) return;
            if (el.dataset.adLoaded) {
                el.dataset.adLoaded = '';
                el.innerHTML = '';
            }
            if (adObserver) adObserver.observe(el);
            else loadAdsterraDeferred(containerId, conf.key, conf.w, conf.h);
        },
        loadImmediate: loadAdsterraDeferred,
        config: CONFIG
    };

    function init() {
        initLazyAds();
        initNativeBanner();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
