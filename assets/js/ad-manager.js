/**
 * =============================================
 *  AD-MANAGER.JS — Pure Adsterra High-RPM Engine (V3.1)
 * =============================================
 *  - 100% dedicated to Adsterra (Monetag removed to stop Popunder click stealing)
 *  - Floating Telegram overlay removed so Adsterra Social Bar gets unobstructed visibility
 *  - Lazy-loads only high-viewability banner slots via IntersectionObserver (250px margin)
 *  - Ready for optional Adsterra Direct Link & Native Banner expansion
 * =============================================
 */

(function () {
    'use strict';

    const isMobile = window.innerWidth <= 768;

    const CONFIG = {
        banners: {
            'adBannerHeader': isMobile ? { key: 'b4098414038eec40a67a510f705d522d', w: 320, h: 50 } : { key: 'a22a095a961b0e9bf7dca3a14c69934c', w: 728, h: 90 },
            'adBannerContent': { key: '7b1a83c331bba9ffca5578fa5f7e56c7', w: 300, h: 250 },
            'adBannerIngrid': isMobile ? { key: '7b1a83c331bba9ffca5578fa5f7e56c7', w: 300, h: 250 } : { key: 'a22a095a961b0e9bf7dca3a14c69934c', w: 728, h: 90 },
            'playerAdSide': { key: '7b1a83c331bba9ffca5578fa5f7e56c7', w: 300, h: 250 }
        },
        scripts: {
            popunder: ['https://sufae.com/1/c47178ac0d23a0bd87322accefde9fc7'],
            socialbar: ['https://carwheelcn.com/14/88d720634f18389c613c9ccab28cea5f']
        },
        directLink: '',
        nativeBanner: { script: '', containerId: '' }
    };

    function loadAdsterraDeferred(containerId, key, width, height) {
        const container = document.getElementById(containerId);
        if (!container) return;

        container.innerHTML = '';
        container.style.cssText = 'display:flex; justify-content:center; align-items:center; min-height:' + height + 'px; width:100%; overflow:hidden;';

        const iframe = document.createElement('iframe');
        iframe.style.cssText = 'width:' + width + 'px; height:' + height + 'px; max-width:100%; border:none; overflow:hidden; display:block;';
        iframe.src = '/ad-wrapper?key=' + encodeURIComponent(key) + '&width=' + width + '&height=' + height + '&format=iframe&v=206';
        iframe.title = 'Advertisement';
        container.appendChild(iframe);
    }

    function initNativeBanner() {
        const nb = CONFIG.nativeBanner;
        const host = document.getElementById('adNativeSlot');
        if (!host || !nb.script || !nb.containerId) return;
        const div = document.createElement('div');
        div.id = nb.containerId;
        host.appendChild(div);
        const s = document.createElement('script');
        s.async = true;
        s.setAttribute('data-cfasync', 'false');
        s.src = nb.script;
        host.appendChild(s);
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
