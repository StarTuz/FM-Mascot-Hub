/* FMMascot Studio <-> Local Unity 6000.0.51f1 .bundle Builder & 4-Angle URP Preview Bridge */
(function () {
    'use strict';

    function inferBundleName() {
        if (typeof window.getActiveBundleName === 'function') {
            const custom = window.getActiveBundleName();
            if (custom) return String(custom).toLowerCase();
        }
        // Extract exact filename from page's exportGLB() if available
        if (typeof exportGLB === 'function') {
            const m = exportGLB.toString().match(/['"]([A-Za-z0-9_\-]+)\.glb['"]/);
            if (m) return m[1].toLowerCase();
        }
        const path = (window.location.pathname || '').split('/').pop() || 'mascot';
        return path.replace(/\.html$/i, '').toLowerCase() + '_zeropose';
    }

    function formatBytes(bytes) {
        if (!bytes) return '0 B';
        const mb = bytes / (1024 * 1024);
        return mb >= 1 ? `${mb.toFixed(2)} MB` : `${(bytes / 1024).toFixed(1)} KB`;
    }

    function compileZeroPoseGLBArrayBuffer() {
        return new Promise((resolve, reject) => {
            if (typeof THREE === 'undefined' || typeof mascotRoot === 'undefined') {
                reject(new Error('Three.js mascotRoot not found on this page.'));
                return;
            }
            const savedPose = typeof currentPose !== 'undefined' ? currentPose : 'cheer';
            const savedAnim = typeof isAnimating !== 'undefined' ? isAnimating : true;
            if (typeof isAnimating !== 'undefined') isAnimating = false;
            if (typeof applyZeroBindPose === 'function') applyZeroBindPose();

            const savedBumpMaps = new Map();
            if (typeof materials !== 'undefined') {
                Object.values(materials).forEach(mat => {
                    if (mat && mat.bumpMap) {
                        savedBumpMaps.set(mat, mat.bumpMap);
                        mat.bumpMap = null;
                        mat.needsUpdate = true;
                    }
                });
            }

            setTimeout(() => {
                try {
                    const exporter = new THREE.GLTFExporter();
                    exporter.parse(
                        mascotRoot,
                        function (result) {
                            savedBumpMaps.forEach((bMap, mat) => {
                                mat.bumpMap = bMap;
                                mat.needsUpdate = true;
                            });
                            if (typeof isAnimating !== 'undefined') isAnimating = savedAnim;
                            if (typeof setMascotPose === 'function') setMascotPose(savedPose);
                            resolve(result);
                        },
                        { binary: true }
                    );
                } catch (err) {
                    savedBumpMaps.forEach((bMap, mat) => {
                        mat.bumpMap = bMap;
                        mat.needsUpdate = true;
                    });
                    if (typeof isAnimating !== 'undefined') isAnimating = savedAnim;
                    if (typeof setMascotPose === 'function') setMascotPose(savedPose);
                    reject(err);
                }
            }, 60);
        });
    }

    function injectModalAndButtons() {
        const exportGlbBtn = document.getElementById('btn-export-glb');
        if (!exportGlbBtn || document.getElementById('btn-build-bundle')) return;

        // 1. Add Unity .bundle Build & Preview Buttons right inside Section 4
        const btnGrid = exportGlbBtn.parentElement;

        const buildBtn = document.createElement('button');
        buildBtn.id = 'btn-build-bundle';
        buildBtn.className = 'bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 px-3 rounded-xl text-xs shadow-lg flex items-center justify-center gap-2 transition cursor-pointer border border-emerald-300/40';
        buildBtn.innerHTML = `
            <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"></path>
            </svg>
            <span>Build &amp; Preview Unity .bundle</span>
        `;

        const previewBtn = document.createElement('button');
        previewBtn.id = 'btn-open-bundle-modal';
        previewBtn.className = 'bg-indigo-950/90 hover:bg-indigo-900 text-indigo-200 border border-indigo-400/40 font-semibold py-2 px-3 rounded-xl text-xs shadow-lg flex items-center justify-center gap-1.5 transition cursor-pointer';
        previewBtn.innerHTML = `
            <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path>
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path>
            </svg>
            <span>Unity .bundle Previewer</span>
        `;

        // Insert right after #btn-export-glb
        exportGlbBtn.insertAdjacentElement('afterend', previewBtn);
        exportGlbBtn.insertAdjacentElement('afterend', buildBtn);

        // Also add Unity .bundle + Studio Hub quick buttons in the top header
        const headerButtons = document.querySelector('header button[onclick*="toggleTextureModal"]');
        if (headerButtons && !document.getElementById('btn-header-bundle-preview')) {
            const topBtn = document.createElement('button');
            topBtn.id = 'btn-header-bundle-preview';
            topBtn.className = 'px-3 py-1.5 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 text-emerald-200 text-xs font-semibold border border-emerald-400/45 transition flex items-center gap-1.5 cursor-pointer';
            topBtn.innerHTML = '<span>Unity .bundle</span>';
            topBtn.onclick = () => openUnityBundleModal();

            const hubLink = document.createElement('a');
            hubLink.id = 'btn-header-studio-hub';
            hubLink.href = '/#mapping-manager';
            hubLink.className = 'px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-600/70 transition flex items-center gap-1.5';
            hubLink.innerHTML = '<span>Hub &amp; FM27 Mapper</span>';

            headerButtons.insertAdjacentElement('afterend', hubLink);
            headerButtons.insertAdjacentElement('afterend', topBtn);
        }

        // 2. Inject Unity URP Bundle Preview & Export Modal
        const modal = document.createElement('div');
        modal.id = 'unity-bundle-modal';
        modal.className = 'fixed inset-0 z-50 hidden items-center justify-center bg-black/85 backdrop-blur-md p-4';
        modal.innerHTML = `
            <div class="glass-panel rounded-2xl max-w-5xl w-full p-5 border border-emerald-400/40 flex flex-col max-h-[92vh]">
                <div class="flex items-center justify-between pb-3 border-b border-slate-700 gap-3">
                    <div>
                        <h3 class="font-display font-bold text-lg text-white flex items-center gap-2">
                            <span>Unity 6000.0.51f1 URP .bundle Verifier &amp; Exporter</span>
                            <span id="ubm-verdict-pill" class="px-2 py-0.5 text-[11px] rounded-full bg-slate-800 text-slate-300 border border-slate-600 font-mono">Idle</span>
                        </h3>
                        <p class="text-xs text-slate-400">Live AssetBundle.LoadFromFile() + Win64 DXBC shader check + 4-angle URP render (Front / 3/4 / Side / Back)</p>
                    </div>
                    <button id="ubm-close" class="p-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer">✕</button>
                </div>

                <!-- Controls Row -->
                <div class="flex flex-wrap items-center gap-2 py-3 border-b border-slate-800">
                    <select id="ubm-bundle-select" class="bg-slate-900 border border-slate-700 text-slate-100 text-xs rounded-lg px-2.5 py-1.5 min-w-[230px] font-mono"></select>
                    <button id="ubm-render-selected" class="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer">
                        Re-Render Selected
                    </button>
                    <button id="ubm-build-current" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer">
                        Build Current Mascot
                    </button>
                    <label id="ubm-upload-glb-label" class="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer">
                        Build External .glb...
                        <input id="ubm-upload-glb-input" type="file" accept=".glb" class="hidden" />
                    </label>
                    <label id="ubm-upload-bundle-label" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 text-xs font-medium cursor-pointer">
                        Inspect External .bundle...
                        <input id="ubm-upload-input" type="file" accept=".bundle" class="hidden" />
                    </label>
                    <div class="ml-auto flex items-center gap-2">
                        <a id="ubm-map-bundle" href="/#mapping-manager" target="_blank" class="hidden px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 border border-emerald-400/45 text-xs font-semibold cursor-pointer">
                            Map in FM27 →
                        </a>
                        <a id="ubm-download-bundle" href="#" download class="hidden px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer">
                            ⬇ Download .bundle
                        </a>
                    </div>
                </div>

                <!-- Main Body: 4-Angle Preview Image + Audit Log -->
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 my-3 overflow-y-auto flex-1 min-h-0">
                    <div class="lg:col-span-7 bg-slate-950 rounded-xl border border-slate-800 p-2 flex flex-col items-center justify-center min-h-[340px] overflow-hidden">
                        <div id="ubm-spinner" class="hidden flex-col items-center gap-2 text-center p-6">
                            <div class="w-8 h-8 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin"></div>
                            <p id="ubm-spinner-text" class="text-xs text-emerald-300 font-medium">Running Unity 6000.0.51f1...</p>
                        </div>
                        <img id="ubm-preview-img" class="hidden max-w-full max-h-[56vh] object-contain rounded-lg border border-slate-700" alt="Unity 4-Angle Bundle Preview" />
                        <p id="ubm-empty-hint" class="text-xs text-slate-400 text-center px-6">
                            Click <b>Build Current Mascot</b>, upload any external <b>.glb</b> file, or choose an existing .bundle above.
                        </p>
                    </div>
                    <div class="lg:col-span-5 flex flex-col gap-2 min-h-0">
                        <div class="flex items-center justify-between">
                            <span class="text-xs font-bold uppercase tracking-wider text-emerald-400">Binary &amp; Unity Runtime Audit</span>
                            <span id="ubm-meta" class="text-[11px] font-mono text-slate-400"></span>
                        </div>
                        <pre id="ubm-log" class="flex-1 bg-slate-950 border border-slate-800 rounded-xl p-3 text-[11px] font-mono text-slate-300 overflow-auto whitespace-pre-wrap break-words leading-relaxed min-h-[260px]">Waiting for bundle build or preview...</pre>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const closeBtn = document.getElementById('ubm-close');
        const selectEl = document.getElementById('ubm-bundle-select');
        const renderSelBtn = document.getElementById('ubm-render-selected');
        const buildCurBtn = document.getElementById('ubm-build-current');
        const uploadGlbInput = document.getElementById('ubm-upload-glb-input');
        const uploadInput = document.getElementById('ubm-upload-input');
        const mapLink = document.getElementById('ubm-map-bundle');
        const dlLink = document.getElementById('ubm-download-bundle');
        const spinner = document.getElementById('ubm-spinner');
        const spinnerText = document.getElementById('ubm-spinner-text');
        const imgEl = document.getElementById('ubm-preview-img');
        const emptyHint = document.getElementById('ubm-empty-hint');
        const logEl = document.getElementById('ubm-log');
        const metaEl = document.getElementById('ubm-meta');
        const pillEl = document.getElementById('ubm-verdict-pill');

        let cachedBundles = [];

        function setBusy(busy, message) {
            [buildBtn, previewBtn, renderSelBtn, buildCurBtn].forEach(b => {
                b.disabled = busy;
                b.style.opacity = busy ? '0.6' : '1';
            });
            if (busy) {
                spinner.classList.remove('hidden');
                spinner.classList.add('flex');
                spinnerText.textContent = message || 'Working in Unity 6000.0.51f1...';
                imgEl.classList.add('hidden');
                emptyHint.classList.add('hidden');
                pillEl.textContent = 'Running...';
                pillEl.className = 'px-2 py-0.5 text-[11px] rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40 font-mono';
            } else {
                spinner.classList.add('hidden');
                spinner.classList.remove('flex');
            }
        }

        function setVerdict(ok, label) {
            pillEl.textContent = label || (ok ? 'PASS' : 'FAIL');
            pillEl.className = ok
                ? 'px-2 py-0.5 text-[11px] rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 font-mono'
                : 'px-2 py-0.5 text-[11px] rounded-full bg-rose-500/20 text-rose-300 border border-rose-400/40 font-mono';
        }

        function showBundleItem(item, logText) {
            if (!item) return;
            metaEl.textContent = `${item.file} (${formatBytes(item.size)})`;
            dlLink.href = item.bundleUrl;
            dlLink.download = item.file;
            dlLink.classList.remove('hidden');
            if (mapLink) {
                mapLink.href = `/?map=${encodeURIComponent(item.file)}#mapping-manager`;
                mapLink.classList.remove('hidden');
            }
            if (item.previewUrl) {
                imgEl.src = item.previewUrl;
                imgEl.classList.remove('hidden');
                emptyHint.classList.add('hidden');
            } else {
                imgEl.classList.add('hidden');
                emptyHint.classList.remove('hidden');
                emptyHint.innerHTML = `No preview PNG yet for <b>${item.file}</b>. Click <b>Re-Render Selected</b> to inspect it in Unity 6000.0.51f1.`;
            }
            if (logText) logEl.textContent = logText;
        }

        function populateBundleSelect(bundles, preferName) {
            cachedBundles = bundles || [];
            selectEl.innerHTML = '';
            if (cachedBundles.length === 0) {
                const opt = document.createElement('option');
                opt.value = '';
                opt.textContent = '(No compiled .bundle files yet)';
                selectEl.appendChild(opt);
                return;
            }
            const targetName = preferName || inferBundleName();
            cachedBundles.forEach(b => {
                const opt = document.createElement('option');
                opt.value = b.name;
                opt.textContent = `${b.file} (${formatBytes(b.size)})`;
                if (b.name === targetName) opt.selected = true;
                selectEl.appendChild(opt);
            });
            const sel = cachedBundles.find(b => b.name === selectEl.value) || cachedBundles[0];
            if (sel && sel.previewUrl && imgEl.classList.contains('hidden')) {
                showBundleItem(sel);
                setVerdict(true, 'Preview Ready');
            }
        }

        async function refreshBundles(preferName) {
            try {
                const res = await fetch('/api/health');
                if (!res.ok) throw new Error('HTTP ' + res.status);
                const data = await res.json();
                populateBundleSelect(data.bundles || [], preferName);
                return data;
            } catch (err) {
                setVerdict(false, 'Server Offline');
                logEl.textContent = 'Unity bundle bridge requires studio_server.py.\nStart it from the project folder with:\n  python3 studio_server.py';
                return null;
            }
        }

        async function openUnityBundleModal() {
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            await refreshBundles();
        }

        function closeUnityBundleModal() {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        }

        async function buildFromGlbBuffer(bundleName, glbBuffer) {
            const status = document.getElementById('export-status');
            setBusy(true, `Compiling ${bundleName}.bundle & rendering 4-angle URP preview (~35s)...`);
            logEl.textContent = `Uploaded ${(glbBuffer.byteLength / (1024 * 1024)).toFixed(2)} MB GLB ('${bundleName}') to local Unity 6000.0.51f1 builder...\nWaiting for AssetBundle compilation + AssetBundle.LoadFromFile() URP preview...`;

            try {
                const res = await fetch(`/api/build-bundle?name=${encodeURIComponent(bundleName)}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/octet-stream' },
                    body: glbBuffer
                });
                const data = await res.json();
                setBusy(false);

                if (!res.ok || !data.ok) {
                    setVerdict(false, 'BUILD FAILED');
                    logEl.textContent = (data.error || 'Unknown build error') + '\n\n' + (data.log || data.buildLog || data.previewLog || '');
                    if (status) status.textContent = '✗ Unity .bundle build failed (see modal)';
                    return;
                }

                populateBundleSelect(data.bundles, data.bundleName);
                const fullLog = `=== Built & Verified in ${data.elapsedSec}s ===\n\n` +
                    (data.previewLog || data.buildLog || '');
                showBundleItem({
                    file: data.bundleFile,
                    size: data.bundleSize,
                    bundleUrl: data.bundleUrl,
                    previewUrl: data.previewUrl
                }, fullLog);
                setVerdict(true, `PASS (${data.elapsedSec}s)`);
                if (status) {
                    status.textContent = `✓ ${data.bundleFile} built & verified!`;
                    setTimeout(() => status.classList.add('hidden'), 5000);
                }
            } catch (err) {
                setBusy(false);
                setVerdict(false, 'ERROR');
                logEl.textContent = `Failed to reach studio_server.py:\n${err.message}\n\nMake sure studio_server.py is running on port 8765.`;
            }
        }

        async function buildAndPreviewCurrentMascot() {
            const status = document.getElementById('export-status');
            const bundleName = inferBundleName();
            openUnityBundleModal();
            setBusy(true, `1/2 Exporting Zero-Pose ${bundleName}.glb in browser...`);
            if (status) {
                status.classList.remove('hidden');
                status.textContent = `Building ${bundleName}.bundle via Unity 6000.0.51f1...`;
            }

            try {
                const glbBuffer = await compileZeroPoseGLBArrayBuffer();
                await buildFromGlbBuffer(bundleName, glbBuffer);
            } catch (err) {
                setBusy(false);
                setVerdict(false, 'ERROR');
                logEl.textContent = `Failed to export Zero-Pose GLB:\n${err.message}`;
            }
        }

        async function renderBundleByName(bundleName, uploadedBytes) {
            if (!bundleName) return;
            setBusy(true, `Loading ${bundleName}.bundle in Unity 6000.0.51f1 (~15s)...`);
            logEl.textContent = `Running verify_bundle.py + Unity AssetBundle.LoadFromFile() for ${bundleName}.bundle...`;
            try {
                const res = await fetch(`/api/preview-bundle?name=${encodeURIComponent(bundleName)}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/octet-stream' },
                    body: uploadedBytes || new Uint8Array(0)
                });
                const data = await res.json();
                setBusy(false);

                if (!res.ok || !data.ok) {
                    setVerdict(false, 'FAIL');
                    logEl.textContent = (data.error || 'Preview failed') + '\n\n' + (data.previewLog || '');
                    return;
                }

                populateBundleSelect(data.bundles, data.bundleName);
                showBundleItem({
                    file: data.bundleFile,
                    size: data.bundleSize,
                    bundleUrl: data.bundleUrl,
                    previewUrl: data.previewUrl
                }, `=== Verified & Rendered in ${data.elapsedSec}s ===\n\n${data.previewLog || ''}`);
                setVerdict(true, `PASS (${data.elapsedSec}s)`);
            } catch (err) {
                setBusy(false);
                setVerdict(false, 'ERROR');
                logEl.textContent = err.message;
            }
        }

        buildBtn.addEventListener('click', buildAndPreviewCurrentMascot);
        buildCurBtn.addEventListener('click', buildAndPreviewCurrentMascot);
        previewBtn.addEventListener('click', openUnityBundleModal);
        closeBtn.addEventListener('click', closeUnityBundleModal);
        modal.addEventListener('click', e => {
            if (e.target === modal) closeUnityBundleModal();
        });
        selectEl.addEventListener('change', () => {
            const sel = cachedBundles.find(b => b.name === selectEl.value);
            if (sel) showBundleItem(sel);
        });
        renderSelBtn.addEventListener('click', () => {
            if (selectEl.value) renderBundleByName(selectEl.value);
        });
        uploadGlbInput.addEventListener('change', async () => {
            const file = uploadGlbInput.files && uploadGlbInput.files[0];
            if (!file) return;
            const buf = await file.arrayBuffer();
            const name = file.name.replace(/\.glb$/i, '');
            uploadGlbInput.value = '';
            await buildFromGlbBuffer(name, buf);
        });
        uploadInput.addEventListener('change', async () => {
            const file = uploadInput.files && uploadInput.files[0];
            if (!file) return;
            const buf = await file.arrayBuffer();
            const name = file.name.replace(/\.bundle$/i, '');
            uploadInput.value = '';
            await renderBundleByName(name, buf);
        });

        // Expose globally for convenience
        window.openUnityBundleModal = openUnityBundleModal;
        window.buildAndPreviewUnityBundle = buildAndPreviewCurrentMascot;
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', injectModalAndButtons);
    } else {
        injectModalAndButtons();
    }
})();
