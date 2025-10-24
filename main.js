// ==UserScript==
// @name         FF ID Scraper
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Uses FairFight score to scrape potential target IDs. Does not include those in Federal Jail.
// @author       Kenny G Scott <https://github.com/soodohcool>
// @match        https://www.torn.com/*
// @match        https://torn.com/*
// @grant        none
// @run-at       document-idle

// @homepageURL  https://github.com/soodohcool/ff-user-scraper
// @supportURL   https://github.com/soodohcool/ff-user-scraper/issues
// @license      MIT
// ==/UserScript==

(function() {
    'use strict';

    const STORAGE_KEY = 'torn_user_ids_scraper';
    let filterThreshold = 100;
    let filterMode = 'below';

    const css = `
        #tornScraperPanel{position:fixed;top:100px;right:20px;width:320px;background:#1a1a1a;border:1px solid #2d2d2d;border-radius:12px;z-index:999999;box-shadow:0 8px 32px rgba(0,0,0,0.6);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#e0e0e0}
        #tornScraperPanel .hdr{background:#222;padding:16px 20px;display:flex;justify-content:space-between;align-items:center;cursor:move;border-radius:12px 12px 0 0;border-bottom:1px solid #2d2d2d}
        #tornScraperPanel .title{font-weight:600;font-size:15px;margin:0;color:#e0e0e0;letter-spacing:0.3px}
        #tornScraperPanel .min{background:transparent;border:1px solid #3d3d3d;color:#999;width:28px;height:28px;border-radius:6px;cursor:pointer;font-size:18px;font-weight:400;transition:all 0.2s}
        #tornScraperPanel .min:hover{background:#2d2d2d;color:#e0e0e0;border-color:#4d4d4d}
        #tornScraperPanel .cnt{padding:20px}
        #tornScraperPanel .info{font-size:12px;color:#999;text-align:center;margin-bottom:16px;padding:10px;background:#222;border-radius:8px;border:1px solid #2d2d2d}
        #tornScraperPanel .fbox{margin-bottom:16px;padding:16px;background:#222;border-radius:8px;border:1px solid #2d2d2d}
        #tornScraperPanel .ftitle{font-size:13px;font-weight:600;color:#e0e0e0;margin-bottom:12px;text-align:center;letter-spacing:0.3px}
        #tornScraperPanel .slw { position: relative; height: 35px; background: linear-gradient(to right, #4a9eff 0%, #4a9eff 33%, #00d084 33%, #00d084 66%, #ff4757 66%, #ff4757 100%); border-radius: 20px; padding: 5px 5px 0px 5px; margin: 10px 0; }
        #tornScraperPanel .sl{width:100%;background:transparent;-webkit-appearance:none;cursor:pointer;position:relative}
        #tornScraperPanel .sl::-webkit-slider-thumb{-webkit-appearance:none;width:28px;height:28px;background:#e0e0e0;border:3px solid #1a1a1a;border-radius:50%;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.4)}
        #tornScraperPanel .sl::-moz-range-thumb{width:28px;height:28px;background:#e0e0e0;border:3px solid #1a1a1a;border-radius:50%;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.4)}
        #tornScraperPanel .slv{text-align:center;font-size:15px;font-weight:600;margin:8px 0;color:#e0e0e0}
        #tornScraperPanel .sll{display:flex;justify-content:space-between;font-size:11px;color:#666}
        #tornScraperPanel .mb{display:flex;gap:8px;margin-top:12px}
        #tornScraperPanel .mbtn{flex:1;padding:8px;border:1px solid #3d3d3d;border-radius:6px;background:#2d2d2d;color:#999;cursor:pointer;font-size:11px;font-weight:600;transition:all 0.2s}
        #tornScraperPanel .mbtn:hover{background:#3d3d3d;color:#e0e0e0}
        #tornScraperPanel .mbtn.act{background:#4a9eff;color:#fff;border-color:#4a9eff}
        #tornScraperPanel .sr{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;padding:14px 16px;background:#222;border-radius:8px;border:1px solid #2d2d2d}
        #tornScraperPanel .sl{font-weight:500;color:#999;font-size:13px}
        #tornScraperPanel .sv{font-weight:700;font-size:24px;color:#e0e0e0}
        #tornScraperPanel .btn{width:100%;padding:12px;border:none;border-radius:8px;font-weight:600;cursor:pointer;font-size:13px;margin-bottom:8px;color:#fff;transition:all 0.2s;letter-spacing:0.3px}
        #tornScraperPanel .bp{background:#00d084}
        #tornScraperPanel .bp:hover{background:#00b872;transform:translateY(-1px);box-shadow:0 4px 12px rgba(0,208,132,0.3)}
        #tornScraperPanel .bs{background:#4a9eff}
        #tornScraperPanel .bs:hover{background:#3d8fef;transform:translateY(-1px);box-shadow:0 4px 12px rgba(74,158,255,0.3)}
        #tornScraperPanel .bd{background:#ff4757}
        #tornScraperPanel .bd:hover{background:#ef3747;transform:translateY(-1px);box-shadow:0 4px 12px rgba(255,71,87,0.3)}
        #tornScraperPanel .st{font-size:12px;text-align:center;padding:10px;background:#222;border-radius:8px;margin-top:10px;color:#00d084;min-height:40px;border:1px solid #2d2d2d}
        #tornScraperPanel .st.err{color:#ff4757}
    `;

    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);

    /**
     * Extracts user IDs from the current page
     * @returns {string[]} Array of unique user IDs that pass the current filters
     * @description Scans all user profile links on the page, checks for Federal jail status,
     * retrieves Fair Fight percentage, and applies the active filter threshold
     */
    function getUserIdsFromPage() {
        const ids = new Map();
        const anchors = document.querySelectorAll('a.user.name, a[href*="/profiles.php?XID="]');

        anchors.forEach(anchor => {
            const match = anchor.href?.match(/XID=(\d+)/);
            if (match && match[1]) {
                const userId = match[1];
                const li = anchor.closest('li');

                if (li) {
                    // Check for Federal jail
                    let inJail = false;
                    const icons = li.querySelectorAll('ul#iconTray li[title]');
                    icons.forEach(icon => {
                        const title = icon.getAttribute('title');
                        if (title && title.includes('Federal jail')) inJail = true;
                    });

                    if (inJail) {
                        console.log(`[Scraper] Skipping ${userId} - Federal jail`);
                        return;
                    }
                }

                // Get FF percentage
                let bandPercent = null;
                const ffInd = anchor.querySelector('.ff-scouter-indicator');
                if (ffInd) {
                    const styleAttr = ffInd.getAttribute('style');
                    const bpMatch = styleAttr?.match(/--band-percent:\s*([\d.]+)/);
                    if (bpMatch) bandPercent = parseFloat(bpMatch[1]);
                }

                // Apply filter
                if (passesFilter(bandPercent)) {
                    ids.set(userId, bandPercent);
                }
            }
        });

        return Array.from(ids.keys());
    }

    /**
     * Checks if a Fair Fight percentage passes the current filter
     * @param {number|null} bp - The Fair Fight band percentage (0-100)
     * @returns {boolean} True if the percentage passes the filter criteria
     */
    function passesFilter(bp) {
        if (bp === null) return true;
        if (filterThreshold >= 100) return true;
        return filterMode === 'below' ? bp <= filterThreshold : bp >= filterThreshold;
    }

    /**
     * Saves new user IDs to localStorage, merging with existing data
     * @param {string[]} newIds - Array of user IDs to save
     * @returns {{newCount: number, totalCount: number, duplicates: number}} Statistics about the save operation
     */
    function saveIds(newIds) {
        const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        const combined = new Set([...existing, ...newIds]);
        const arr = Array.from(combined);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
        return {
            newCount: newIds.length,
            totalCount: arr.length,
            duplicates: newIds.length - (arr.length - existing.length)
        };
    }

    /**
     * Updates the displayed total count in the UI
     * @param {number} n - The number to display
     */
    function updateCount(n) {
        const el = document.querySelector('#tornScraperPanel .sv');
        if (el) el.textContent = n;
    }

    /**
     * Updates the status message in the UI
     * @param {string} txt - The status message to display
     * @param {boolean} [err=false] - Whether this is an error message
     */
    function updateStatus(txt, err = false) {
        const el = document.querySelector('#tornScraperPanel .st');
        if (el) {
            el.textContent = txt;
            el.className = err ? 'st err' : 'st';
        }
    }

    /**
     * Updates the slider display to show current filter value and appropriate color
     * @description Changes the displayed text and color based on the slider position
     */
    function updateSlider() {
        const sl = document.querySelector('#tornScraperPanel .sl');
        const dsp = document.querySelector('#tornScraperPanel .slv');
        if (!sl || !dsp) return;

        const v = parseInt(sl.value);
        let c;
        if (v <= 33) c = '#4a9eff';
        else if (v <= 66) c = '#00d084';
        else c = '#ff4757';

        dsp.style.color = c;
        dsp.textContent = v === 100 ? 'All Users' : `${v}% FF`;
    }

    /**
     * Initiates the scraping process for the current page
     * @description Collects user IDs, saves them to storage, and updates the UI with results
     */
    function scrape() {
        const btn = document.querySelector('#tornScraperPanel .bp');
        if (!btn) return;

        btn.disabled = true;
        btn.textContent = '⏳ Scraping...';
        updateStatus('Scanning...');

        setTimeout(() => {
            const newIds = getUserIdsFromPage();

            if (newIds.length === 0) {
                updateStatus('❌ No matching IDs found', true);
            } else {
                const r = saveIds(newIds);
                updateCount(r.totalCount);
                let msg = `✓ Found ${r.newCount} ID${r.newCount !== 1 ? 's' : ''}`;
                if (r.duplicates > 0) msg += ` (${r.duplicates} dup${r.duplicates !== 1 ? 's' : ''})`;
                updateStatus(msg);
            }

            btn.disabled = false;
            btn.textContent = '🎯 Get Users';
        }, 300);
    }

    /**
     * Opens a modal dialog for exporting stored user IDs
     * @description Creates a modal with comma-separated and line-separated formats
     * with copy-to-clipboard functionality
     */
    function exportData() {
        const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        if (data.length === 0) {
            alert('❌ No data to export!');
            return;
        }

        const comma = data.join(',');
        const lines = data.join('\n');

        const modal = document.createElement('div');
        modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.85);z-index:9999999;display:flex;align-items:center;justify-content:center;';
        modal.innerHTML = `
            <div style="background:#1a1a1a;padding:30px;border-radius:12px;width:90%;max-width:600px;border:1px solid #2d2d2d;">
                <h2 style="margin-top:0;color:#e0e0e0;text-align:center;font-weight:600;">�Export ${data.length} IDs</h2>
                <label style="display:block;margin-bottom:8px;font-weight:600;color:#999;font-size:13px;">Comma-separated:</label>
                <textarea readonly style="width:100%;height:100px;padding:12px;border:1px solid #2d2d2d;border-radius:8px;font-family:monospace;background:#222;color:#e0e0e0;margin-bottom:20px;font-size:12px;">${comma}</textarea>
                <label style="display:block;margin-bottom:8px;font-weight:600;color:#999;font-size:13px;">Line-separated:</label>
                <textarea readonly style="width:100%;height:100px;padding:12px;border:1px solid #2d2d2d;border-radius:8px;font-family:monospace;background:#222;color:#e0e0e0;margin-bottom:20px;font-size:12px;">${lines}</textarea>
                <div style="text-align:center;">
                    <button class="cc" style="background:#4a9eff;color:white;border:none;padding:10px 20px;border-radius:8px;cursor:pointer;margin:5px;font-weight:600;font-size:13px;transition:all 0.2s;">📋 Copy Comma</button>
                    <button class="cl" style="background:#00d084;color:white;border:none;padding:10px 20px;border-radius:8px;cursor:pointer;margin:5px;font-weight:600;font-size:13px;transition:all 0.2s;">📋 Copy Lines</button>
                    <button class="cx" style="background:#3d3d3d;color:#e0e0e0;border:none;padding:10px 20px;border-radius:8px;cursor:pointer;margin:5px;font-weight:600;font-size:13px;transition:all 0.2s;">✕ Close</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        modal.querySelector('.cc').onclick = () => {
            navigator.clipboard.writeText(comma);
            alert('✓ Copied!');
        };
        modal.querySelector('.cl').onclick = () => {
            navigator.clipboard.writeText(lines);
            alert('✓ Copied!');
        };
        modal.querySelector('.cx').onclick = () => modal.remove();
        modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
    }

    /**
     * Clears all stored user IDs from localStorage
     * @description Prompts for confirmation before clearing all data
     */
    function clearData() {
        if (confirm('⚠️ Clear all data?')) {
            localStorage.removeItem(STORAGE_KEY);
            updateCount(0);
            updateStatus('🗑️ Cleared');
        }
    }

    /**
     * Sets the filter mode and updates UI state
     * @param {string} m - The mode to set ('below' or 'above')
     */
    function setMode(m) {
        filterMode = m;
        document.querySelectorAll('#tornScraperPanel .mbtn').forEach(b => {
            b.classList.toggle('act', b.dataset.mode === m);
        });
    }

    /**
     * Toggles the panel between expanded and minimized states
     */
    function toggle() {
        const c = document.querySelector('#tornScraperPanel .cnt');
        const b = document.querySelector('#tornScraperPanel .min');
        if (c.style.display === 'none') {
            c.style.display = 'block';
            b.textContent = '−';
        } else {
            c.style.display = 'none';
            b.textContent = '+';
        }
    }

    /**
     * Makes an element draggable by its header
     * @param {HTMLElement} el - The element to make draggable
     */
    function makeDrag(el) {
        const h = el.querySelector('.hdr');
        let x1=0,y1=0,x2=0,y2=0;
        h.onmousedown = (e) => {
            e.preventDefault();
            x2=e.clientX;y2=e.clientY;
            document.onmouseup = () => {document.onmouseup=null;document.onmousemove=null;};
            document.onmousemove = (e) => {
                e.preventDefault();
                x1=x2-e.clientX;y1=y2-e.clientY;
                x2=e.clientX;y2=e.clientY;
                el.style.top=(el.offsetTop-y1)+'px';
                el.style.left=(el.offsetLeft-x1)+'px';
                el.style.right='auto';
            };
        };
    }

    /**
     * Initializes the scraper panel and attaches event handlers
     * @description Creates the UI panel, sets up all event listeners, and loads stored data
     */
    function init() {
        const panel = document.createElement('div');
        panel.id = 'tornScraperPanel';
        panel.innerHTML = `
            <div class="hdr">
                <h3 class="title">FF ID Scraper</h3>
                <button class="min">−</button>
            </div>
            <div class="cnt">
                <div class="info">Click "Get Users" to scrape visible IDs</div>
                <div class="fbox">
                    <div class="ftitle">Fair Fight Filter</div>
                    <div class="slw">
                        <input type="range" min="0" max="100" value="100" class="sl">
                    </div>
                    <div class="slv">All Users</div>
                    <div class="sll">
                        <span>0%</span>
                        <span style="color:#4a9eff">Blue</span>
                        <span style="color:#00d084">Green</span>
                        <span style="color:#ff4757">Red</span>
                        <span>100%</span>
                    </div>
                    <div class="mb">
                        <button class="mbtn act" data-mode="below">≤ Below</button>
                        <button class="mbtn" data-mode="above">≥ Above</button>
                    </div>
                </div>
                <div class="sr">
                    <span class="sl">Total IDs:</span>
                    <span class="sv">0</span>
                </div>
                <button class="btn bp">Get Users</button>
                <button class="btn bs">Export IDs</button>
                <button class="btn bd">Clear Data</button>
                <div class="st">Ready!</div>
            </div>
        `;

        document.body.appendChild(panel);

        panel.querySelector('.min').onclick = toggle;
        panel.querySelector('.bp').onclick = scrape;
        panel.querySelector('.bs').onclick = exportData;
        panel.querySelector('.bd').onclick = clearData;

        const slider = panel.querySelector('.sl');
        slider.oninput = (e) => {
            filterThreshold = parseInt(e.target.value);
            updateSlider();
        };
        updateSlider();

        panel.querySelectorAll('.mbtn').forEach(b => {
            b.onclick = () => setMode(b.dataset.mode);
        });

        makeDrag(panel);

        const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        updateCount(stored.length);
    }

    setTimeout(init, 2000);
    console.log('[Scraper] Loaded');

})();