/* Modular High-Craft Three.js r128 Mascot Builder for FM27 Danish Mascot Pack */
(function () {
    'use strict';

    const REQUIRED_RIG_NODES = [
        'Rig_Pelvis', 'Rig_Torso', 'Rig_Head',
        'Rig_Shoulder_L', 'Rig_Elbow_L', 'Rig_Hand_L',
        'Rig_Shoulder_R', 'Rig_Elbow_R', 'Rig_Hand_R',
        'Rig_Hip_L', 'Rig_Knee_L', 'Rig_Ankle_L',
        'Rig_Hip_R', 'Rig_Knee_R', 'Rig_Ankle_R',
        'Rig_Tail'
    ];

    function srgbColor(hex) {
        return new THREE.Color(hex).convertSRGBToLinear();
    }

    function createJoint(name) {
        const g = new THREE.Group();
        g.name = name;
        return g;
    }

    function seededRand(seed) {
        let s = seed % 2147483647;
        if (s <= 0) s += 2147483646;
        return function () {
            s = (s * 16807) % 2147483647;
            return (s - 1) / 2147483646;
        };
    }

    function makePlushTexture(baseHex, stripeHex, mode) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, 512, 512);

        const rand = seededRand(baseHex.split('').reduce((a, c) => a + c.charCodeAt(0) * 31, 1337));

        if (mode === 'zebra_stripes' || mode === 'tiger_stripes') {
            ctx.fillStyle = stripeHex || '#14161a';
            const stripes = mode === 'zebra_stripes' ? 10 : 8;
            for (let i = 0; i < stripes; i++) {
                const y = (i / stripes) * 512 + 10;
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.bezierCurveTo(170, y + (i % 2 ? 16 : -14), 340, y + (i % 2 ? -14 : 16), 512, y);
                const thick = mode === 'zebra_stripes' ? 20 : 12;
                ctx.lineTo(512, y + thick);
                ctx.bezierCurveTo(340, y + thick + (i % 2 ? -10 : 12), 170, y + thick + (i % 2 ? 12 : -10), 0, y + thick);
                ctx.closePath();
                ctx.fill();
            }
        } else if (mode === 'owl_spots') {
            ctx.fillStyle = stripeHex || '#5bd48a';
            for (let r = 0; r < 10; r++) {
                for (let c = 0; c < 10; c++) {
                    const cx = c * 52 + (r % 2 ? 26 : 0);
                    const cy = r * 52 + 24;
                    ctx.beginPath();
                    ctx.ellipse(cx, cy, 10, 14, 0, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        // Soft plush fleece grain
        for (let i = 0; i < 3200; i++) {
            const x = rand() * 512;
            const y = rand() * 512;
            const len = 4 + rand() * 9;
            const ang = (rand() - 0.5) * 0.7 + Math.PI * 0.5;
            ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,255,255,0.11)' : 'rgba(0,0,0,0.09)';
            ctx.lineWidth = 1.2 + rand() * 1.2;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
            ctx.stroke();
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.encoding = THREE.sRGBEncoding;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(2, 2);
        return { tex, canvas };
    }

    function drawGenericCrest(ctx, cx, cy, size, primary, secondary, label) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.beginPath();
        ctx.moveTo(-size * 0.44, -size * 0.48);
        ctx.lineTo(size * 0.44, -size * 0.48);
        ctx.lineTo(size * 0.44, size * 0.06);
        ctx.quadraticCurveTo(size * 0.40, size * 0.42, 0, size * 0.54);
        ctx.quadraticCurveTo(-size * 0.40, size * 0.42, -size * 0.44, size * 0.06);
        ctx.closePath();
        ctx.fillStyle = primary;
        ctx.fill();
        ctx.lineWidth = Math.max(3, size * 0.06);
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, -size * 0.04, size * 0.24, 0, Math.PI * 2);
        ctx.fillStyle = secondary;
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.max(12, Math.round(size * 0.22))}px "Chakra Petch", Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = 'rgba(0,0,0,0.65)';
        ctx.lineWidth = 4;
        const shortTxt = (label || 'DK').slice(0, 5);
        ctx.strokeText(shortTxt, 0, 0);
        ctx.fillText(shortTxt, 0, 0);
        ctx.restore();
    }

    function makeKitTexture(cfg) {
        const canvas = document.createElement('canvas');
        canvas.width = 2048;
        canvas.height = 1024;
        const ctx = canvas.getContext('2d');

        // Jersey cylinder rotated Math.PI on Y -> u=0.50 (x=1024) is FRONT, u=0/1 (x=0, 2048) is BACK
        if (cfg.kitStyle === 'vstripes' || cfg.kitStyle === 'vstripes_subtle') {
            const count = 14;
            const sw = canvas.width / count;
            for (let i = 0; i < count; i++) {
                ctx.fillStyle = (i % 2 === 0) ? cfg.kitPrimary : cfg.kitSecondary;
                ctx.fillRect(i * sw, 0, sw + 1, canvas.height);
            }
        } else if (cfg.kitStyle === 'hoops') {
            const count = 9;
            const sh = canvas.height / count;
            for (let i = 0; i < count; i++) {
                ctx.fillStyle = (i % 2 === 0) ? cfg.kitPrimary : cfg.kitSecondary;
                ctx.fillRect(0, i * sh, canvas.width, sh + 1);
            }
        } else if (cfg.kitStyle === 'owl_suit') {
            ctx.fillStyle = cfg.kitPrimary;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            // Large light-green feather belly oval on front (x=1024)
            ctx.fillStyle = cfg.kitSecondary;
            ctx.beginPath();
            ctx.ellipse(1024, 540, 310, 410, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.34)';
            for (let r = 0; r < 6; r++) {
                for (let c = -3; c <= 3; c++) {
                    const fx = 1024 + c * 74 + (r % 2 ? 36 : 0);
                    const fy = 260 + r * 110;
                    if (Math.hypot((fx - 1024) / 290, (fy - 540) / 380) < 0.92) {
                        ctx.beginPath();
                        ctx.ellipse(fx, fy, 18, 28, 0, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            }
        } else {
            ctx.fillStyle = cfg.kitPrimary;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            // Subtle modern athletic jersey side accents
            ctx.fillStyle = cfg.kitSecondary;
            ctx.globalAlpha = 0.16;
            ctx.fillRect(460, 0, 90, canvas.height);
            ctx.fillRect(1498, 0, 90, canvas.height);
            ctx.globalAlpha = 1.0;
        }

        // Subtle fabric micro-weave
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        for (let y = 0; y < canvas.height; y += 8) ctx.fillRect(0, y, canvas.width, 2);

        if (cfg.kitStyle !== 'owl_suit') {
            // Top collar trim & bottom hem trim
            ctx.fillStyle = cfg.kitTrim;
            ctx.fillRect(0, 0, canvas.width, 52);
            ctx.fillRect(0, canvas.height - 46, canvas.width, 46);

            // Front crest (left chest -> x = 1024 + 195)
            drawGenericCrest(ctx, 1215, 255, 130, cfg.kitSecondary, cfg.kitTrim, cfg.backName);

            // Front Sponsor Wordmark
            const sponsor = (cfg.sponsor || cfg.club).toUpperCase();
            const fontSize = sponsor.length > 11 ? 66 : (sponsor.length > 7 ? 88 : 114);
            ctx.save();
            ctx.font = `900 ${fontSize}px "Chakra Petch", Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const isLightSponsor = (cfg.sponsorColor || '#ffffff').toLowerCase() === '#ffffff' || (cfg.sponsorColor || '').toLowerCase() === '#facc15';
            ctx.lineWidth = 10;
            ctx.strokeStyle = isLightSponsor ? 'rgba(10,14,22,0.72)' : 'rgba(255,255,255,0.85)';
            ctx.strokeText(sponsor, 1024, 490);
            ctx.fillStyle = cfg.sponsorColor || '#ffffff';
            ctx.fillText(sponsor, 1024, 490);
            ctx.restore();

            // Back Name & Number (drawn cleanly on both wrap edges x=0 and x=2048)
            [0, 2048].forEach(bx => {
                ctx.save();
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                const numLight = isDarkHex(cfg.kitPrimary) || cfg.kitStyle === 'vstripes' || cfg.kitStyle === 'hoops';
                const fillC = numLight ? '#ffffff' : cfg.kitSecondary;
                const strokeC = numLight ? '#0a0e16' : '#ffffff';

                ctx.font = '900 98px "Chakra Petch", Inter, sans-serif';
                ctx.lineWidth = 14;
                ctx.strokeStyle = strokeC;
                ctx.strokeText((cfg.backName || 'DK').toUpperCase(), bx, 235);
                ctx.fillStyle = fillC;
                ctx.fillText((cfg.backName || 'DK').toUpperCase(), bx, 235);

                ctx.font = '900 310px "Chakra Petch", Inter, sans-serif';
                ctx.lineWidth = 22;
                ctx.strokeStyle = strokeC;
                ctx.strokeText(String(cfg.backNum || '1'), bx, 575);
                ctx.fillStyle = fillC;
                ctx.fillText(String(cfg.backNum || '1'), bx, 575);
                ctx.restore();
            });
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.encoding = THREE.sRGBEncoding;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.anisotropy = 8;
        return { tex, canvas };
    }

    function isDarkHex(hex) {
        const c = new THREE.Color(hex || '#111111');
        return (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) < 0.45;
    }

    function makeSleeveTexture(cfg) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        if (cfg.kitStyle === 'vstripes' || cfg.kitStyle === 'hoops') {
            for (let i = 0; i < 6; i++) {
                ctx.fillStyle = (i % 2 === 0) ? cfg.kitPrimary : cfg.kitSecondary;
                if (cfg.kitStyle === 'vstripes') ctx.fillRect(i * (512 / 6), 0, 512 / 6 + 1, 512);
                else ctx.fillRect(0, i * (512 / 6), 512, 512 / 6 + 1);
            }
        } else {
            ctx.fillStyle = cfg.kitPrimary;
            ctx.fillRect(0, 0, 512, 512);
        }
        ctx.fillStyle = cfg.kitTrim;
        ctx.fillRect(0, 444, 512, 68);
        const tex = new THREE.CanvasTexture(canvas);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    function makeShieldTexture(shieldCfg) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = shieldCfg.bg || '#0c2246';
        ctx.fillRect(0, 0, 512, 512);
        ctx.beginPath();
        ctx.arc(256, 256, 232, 0, Math.PI * 2);
        ctx.fillStyle = shieldCfg.bg || '#0c2246';
        ctx.fill();
        ctx.lineWidth = 26;
        ctx.strokeStyle = shieldCfg.ring || '#facc15';
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 118px "Chakra Petch", Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(shieldCfg.label || 'DK', 256, 256);

        const tex = new THREE.CanvasTexture(canvas);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    // Helper: place flush glossy eye pair on a spheroid head
    function addExpressiveEyes(parent, opts) {
        const {
            cx = 0, cy = 0.23, cz = 0.0,
            rx = 0.21, ry = 0.21, rz = 0.21,
            eyeSpreadX = 0.34, eyeY = 0.24,
            eyeR = 0.044, irisColor = null,
            browMat = null, browTilt = 0.10,
            mats
        } = opts;

        [-1, 1].forEach(side => {
            const dir = new THREE.Vector3(side * eyeSpreadX, eyeY, 0.90).normalize();
            const px = cx + dir.x * rx;
            const py = cy + dir.y * ry;
            const pz = cz + dir.z * rz;

            const eyeGroup = new THREE.Group();
            eyeGroup.position.set(px, py, pz);
            eyeGroup.lookAt(px + dir.x, py + dir.y, pz + dir.z);

            const sclera = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 20, 16), mats.eyeWhite);
            sclera.scale.set(1.0, 1.12, 0.45);
            eyeGroup.add(sclera);

            if (irisColor) {
                const irisMat = new THREE.MeshStandardMaterial({ color: srgbColor(irisColor), roughness: 0.25 });
                const iris = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.72, 16, 14), irisMat);
                iris.scale.set(1.0, 1.08, 0.45);
                iris.position.z = eyeR * 0.26;
                eyeGroup.add(iris);
            }

            const pupil = new THREE.Mesh(new THREE.SphereGeometry(eyeR * (irisColor ? 0.44 : 0.64), 16, 14), mats.eyeBlack);
            pupil.scale.set(1.0, 1.10, 0.45);
            pupil.position.z = eyeR * (irisColor ? 0.38 : 0.28);
            eyeGroup.add(pupil);

            const catch1 = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.20, 10, 8), mats.eyeWhite);
            catch1.position.set(eyeR * 0.22, eyeR * 0.28, eyeR * 0.48);
            eyeGroup.add(catch1);

            if (browMat) {
                const brow = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.42, 12, 10), browMat);
                brow.scale.set(2.3, 0.52, 0.55);
                brow.position.set(0, eyeR * 1.18, eyeR * 0.16);
                brow.rotation.z = -side * browTilt;
                eyeGroup.add(brow);
            }

            parent.add(eyeGroup);
        });
    }

    function addHeadgear(head, cfg, mats, headTopY) {
        const hat = cfg.hat || 'none';
        if (hat === 'none') return;

        const hatPriMat = new THREE.MeshStandardMaterial({ color: srgbColor(cfg.hatPrimary || cfg.kitPrimary), roughness: 0.72 });
        const hatAccMat = new THREE.MeshStandardMaterial({ color: srgbColor(cfg.hatAccent || '#ffffff'), roughness: 0.72 });

        if (hat === 'fck_cap' || hat === 'baseball_cap') {
            const capG = new THREE.Group();
            capG.position.set(0, headTopY - 0.04, 0.01);
            capG.rotation.x = -0.14;
            const dome = new THREE.Mesh(new THREE.SphereGeometry(0.185, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), hatPriMat);
            dome.scale.set(1.04, 0.78, 1.08);
            capG.add(dome);
            // Front badge panel
            const frontPanel = new THREE.Mesh(new THREE.SphereGeometry(0.188, 18, 12, -0.55, 1.10, 0.15, 0.85), hatAccMat);
            frontPanel.scale.set(1.04, 0.78, 1.08);
            capG.add(frontPanel);
            // Curved cap brim
            const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.178, 0.018, 22, 1, false, -1.0, 2.0), hatPriMat);
            brim.scale.set(1.0, 1.0, 1.45);
            brim.position.set(0, 0.01, 0.13);
            brim.rotation.x = 0.08;
            capG.add(brim);
            // Top button
            const btn = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), hatAccMat);
            btn.position.set(0, 0.148, 0);
            capG.add(btn);
            head.add(capG);
        } else if (hat === 'flatcap') {
            const capG = new THREE.Group();
            capG.position.set(0, headTopY - 0.03, 0.01);
            capG.rotation.x = -0.10;
            const crown = new THREE.Mesh(new THREE.SphereGeometry(0.245, 26, 18), hatPriMat);
            crown.scale.set(1.12, 0.44, 1.18);
            crown.position.set(0, 0.055, -0.01);
            capG.add(crown);
            const band = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.195, 0.045, 24), hatAccMat);
            band.position.set(0, 0.005, 0);
            capG.add(band);
            const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.016, 20, 1, false, -0.95, 1.9), hatAccMat);
            visor.scale.set(1.0, 1.0, 1.38);
            visor.position.set(0, -0.006, 0.135);
            capG.add(visor);
            head.add(capG);
        } else if (hat === 'shako') {
            // FC Fredericia Tall Danish Marching Soldier Shako Hat!
            const shakoG = new THREE.Group();
            shakoG.position.set(0, headTopY - 0.02, 0.0);
            shakoG.rotation.x = -0.08;
            const body = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.165, 0.24, 28), hatPriMat);
            body.position.y = 0.11;
            shakoG.add(body);
            const goldBand = new THREE.Mesh(new THREE.CylinderGeometry(0.189, 0.185, 0.032, 28), hatAccMat);
            goldBand.position.y = 0.21;
            shakoG.add(goldBand);
            const emblem = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 14), hatAccMat);
            emblem.scale.set(1.0, 1.25, 0.42);
            emblem.position.set(0, 0.11, 0.178);
            shakoG.add(emblem);
            const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.018, 20, 1, false, -0.95, 1.9), mats.black);
            visor.scale.set(1.0, 1.0, 1.35);
            visor.position.set(0, 0.0, 0.12);
            shakoG.add(visor);
            head.add(shakoG);
        }
    }

    function buildSpeciesHead(head, cfg, mats) {
        const sp = cfg.species;
        let headTopY = 0.42;

        // Seamless neck column inside Rig_Head
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.13, 24, 2, true), mats.fur);
        neck.position.set(0, 0.04, 0);
        head.add(neck);

        if (sp === 'bear' || sp === 'otter' || sp === 'squirrel') {
            const rx = sp === 'otter' ? 0.195 : 0.215;
            const ry = sp === 'otter' ? 0.185 : 0.205;
            const rz = 0.205;
            const cranium = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 28), mats.fur);
            cranium.scale.set(rx, ry, rz);
            cranium.position.set(0, 0.23, 0);
            cranium.castShadow = true;
            head.add(cranium);
            headTopY = 0.23 + ry;

            // Plump light muzzle
            const muz = new THREE.Mesh(new THREE.SphereGeometry(0.095, 24, 18), mats.furLight);
            muz.scale.set(1.12, 0.84, 1.05);
            muz.position.set(0, 0.185, 0.175);
            head.add(muz);

            // Nose
            const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 18, 14), mats.nose);
            nose.scale.set(1.22, 0.82, 0.85);
            nose.position.set(0, 0.215, 0.268);
            head.add(nose);

            // Friendly open smile + tongue (or cute squirrel buck teeth)
            const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.056, 18, 12), mats.mouthDark);
            mouth.scale.set(1.20, 0.62, 0.45);
            mouth.position.set(0, 0.145, 0.235);
            head.add(mouth);
            const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 10), mats.tongue);
            tongue.scale.set(1.05, 0.48, 0.55);
            tongue.position.set(0, 0.128, 0.246);
            head.add(tongue);
            if (sp === 'squirrel') {
                [-1, 1].forEach(s => {
                    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.032, 0.012), mats.eyeWhite);
                    tooth.position.set(s * 0.014, 0.155, 0.265);
                    head.add(tooth);
                });
            }

            // Ears
            [-1, 1].forEach(s => {
                const earR = sp === 'otter' ? 0.048 : (sp === 'squirrel' ? 0.062 : 0.068);
                const ear = new THREE.Mesh(new THREE.SphereGeometry(earR, 18, 14), mats.fur);
                ear.scale.set(sp === 'squirrel' ? 0.72 : 1.0, sp === 'squirrel' ? 1.45 : 1.0, 0.55);
                ear.position.set(s * (rx * 0.78), 0.23 + ry * 0.78, -0.02);
                ear.rotation.z = -s * (sp === 'squirrel' ? 0.22 : 0.35);
                head.add(ear);

                const earInnerMat = cfg.earInnerColor
                    ? new THREE.MeshStandardMaterial({ color: srgbColor(cfg.earInnerColor), roughness: 0.86 })
                    : mats.furLight;
                const inner = new THREE.Mesh(new THREE.SphereGeometry(earR * 0.58, 14, 10), earInnerMat);
                inner.scale.set(sp === 'squirrel' ? 0.72 : 1.0, sp === 'squirrel' ? 1.35 : 1.0, 0.45);
                inner.position.set(s * (rx * 0.78), 0.23 + ry * 0.78, 0.008);
                inner.rotation.z = -s * (sp === 'squirrel' ? 0.22 : 0.35);
                head.add(inner);
            });

            addExpressiveEyes(head, { cy: 0.24, rx, ry, rz, eyeSpreadX: 0.34, eyeY: 0.28, eyeR: 0.042, browMat: mats.black, mats });

        } else if (sp === 'lion') {
            const rx = 0.205, ry = 0.205, rz = 0.200;
            const cranium = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 28), mats.fur);
            cranium.scale.set(rx, ry, rz);
            cranium.position.set(0, 0.235, 0.01);
            cranium.castShadow = true;
            head.add(cranium);
            headTopY = 0.45;

            // Lush 16-lobe sculpted radial lion mane framing face & back of head!
            const maneMat = mats.mane;
            for (let i = 0; i < 16; i++) {
                const ang = (i / 16) * Math.PI * 2;
                const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 14), maneMat);
                tuft.scale.set(1.05, 1.15, 0.92);
                tuft.position.set(Math.cos(ang) * 0.215, 0.235 + Math.sin(ang) * 0.225, -0.035 + Math.cos(ang * 2) * 0.015);
                tuft.castShadow = true;
                head.add(tuft);
            }
            const backMane = new THREE.Mesh(new THREE.SphereGeometry(0.245, 24, 18), maneMat);
            backMane.scale.set(1.05, 1.08, 0.90);
            backMane.position.set(0, 0.235, -0.07);
            head.add(backMane);

            // Round ears peeking through upper mane
            [-1, 1].forEach(s => {
                const ear = new THREE.Mesh(new THREE.SphereGeometry(0.056, 16, 12), mats.fur);
                ear.scale.set(1.0, 1.0, 0.55);
                ear.position.set(s * 0.165, 0.395, 0.03);
                head.add(ear);
            });

            // Broad feline snout & twin cheek whisker pads
            [-1, 1].forEach(s => {
                const pad = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 14), mats.furLight);
                pad.scale.set(1.12, 0.85, 0.95);
                pad.position.set(s * 0.052, 0.185, 0.188);
                head.add(pad);
            });
            const nose = new THREE.Mesh(new THREE.SphereGeometry(0.044, 18, 14), mats.nose);
            nose.scale.set(1.25, 0.82, 0.88);
            nose.position.set(0, 0.222, 0.258);
            head.add(nose);

            const chin = new THREE.Mesh(new THREE.SphereGeometry(0.064, 18, 14), mats.furLight);
            chin.scale.set(1.15, 0.72, 0.92);
            chin.position.set(0, 0.118, 0.188);
            head.add(chin);
            const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 12), mats.mouthDark);
            mouth.scale.set(1.18, 0.65, 0.52);
            mouth.position.set(0, 0.148, 0.218);
            head.add(mouth);
            const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), mats.tongue);
            tongue.scale.set(1.0, 0.45, 0.60);
            tongue.position.set(0, 0.128, 0.236);
            head.add(tongue);

            addExpressiveEyes(head, { cy: 0.24, cz: 0.01, rx, ry, rz, eyeSpreadX: 0.34, eyeY: 0.28, eyeR: 0.044, browMat: maneMat, browTilt: 0.16, mats });

        } else if (sp === 'tiger') {
            const rx = 0.220, ry = 0.205, rz = 0.205;
            const cranium = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 28), mats.fur);
            cranium.scale.set(rx, ry, rz);
            cranium.position.set(0, 0.235, 0);
            cranium.castShadow = true;
            head.add(cranium);
            headTopY = 0.44;

            // Fluffy white tiger cheek ruffs
            [-1, 1].forEach(s => {
                for (let k = 0; k < 3; k++) {
                    const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.068 - k * 0.008, 16, 12), mats.furLight);
                    ruff.scale.set(1.15, 0.85, 0.75);
                    ruff.position.set(s * (0.195 + k * 0.01), 0.185 - k * 0.035, 0.045 - k * 0.015);
                    head.add(ruff);
                }
                const ear = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 12), mats.fur);
                ear.scale.set(1.0, 1.0, 0.55);
                ear.position.set(s * 0.165, 0.405, -0.01);
                head.add(ear);
                const eIn = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), mats.furLight);
                eIn.scale.set(1.0, 1.0, 0.45);
                eIn.position.set(s * 0.165, 0.405, 0.016);
                head.add(eIn);
            });

            // Optional blue mohawk forehead tuft (OB Victor!)
            if (cfg.crestTuft) {
                const tuftMat = new THREE.MeshStandardMaterial({ color: srgbColor(cfg.crestTuft), roughness: 0.78 });
                for (let k = 0; k < 3; k++) {
                    const f = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.11, 12), tuftMat);
                    f.position.set((k - 1) * 0.042, 0.435, 0.05 - Math.abs(k - 1) * 0.02);
                    f.rotation.z = -(k - 1) * 0.26;
                    f.rotation.x = 0.18;
                    head.add(f);
                }
            }

            // Tiger snout + nose + smile
            [-1, 1].forEach(s => {
                const pad = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 14), mats.furLight);
                pad.scale.set(1.12, 0.86, 0.92);
                pad.position.set(s * 0.048, 0.185, 0.185);
                head.add(pad);
            });
            const nose = new THREE.Mesh(new THREE.SphereGeometry(0.040, 16, 14), mats.nose);
            nose.scale.set(1.22, 0.80, 0.85);
            nose.position.set(0, 0.218, 0.252);
            head.add(nose);
            const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.056, 16, 12), mats.mouthDark);
            mouth.scale.set(1.15, 0.58, 0.48);
            mouth.position.set(0, 0.145, 0.222);
            head.add(mouth);
            const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), mats.tongue);
            tongue.scale.set(1.0, 0.45, 0.55);
            tongue.position.set(0, 0.128, 0.236);
            head.add(tongue);

            addExpressiveEyes(head, { cy: 0.24, rx, ry, rz, eyeSpreadX: 0.35, eyeY: 0.28, eyeR: 0.045, browMat: mats.black, browTilt: 0.20, mats });

        } else if (sp === 'wolf') {
            const rx = 0.205, ry = 0.195, rz = 0.215;
            const cranium = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 28), mats.fur);
            cranium.scale.set(rx, ry, rz);
            cranium.position.set(0, 0.23, -0.01);
            cranium.castShadow = true;
            head.add(cranium);
            headTopY = 0.43;

            // Fluffy white lower-cheek wolf mask
            [-1, 1].forEach(s => {
                const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.088, 18, 14), mats.furLight);
                cheek.scale.set(1.20, 0.82, 0.88);
                cheek.position.set(s * 0.135, 0.175, 0.085);
                head.add(cheek);
            });

            // Tapered canine snout
            const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.105, 0.19, 22), mats.furLight);
            snout.rotation.x = Math.PI / 2 + 0.08;
            snout.scale.set(1.05, 1.0, 0.80);
            snout.position.set(0, 0.195, 0.215);
            head.add(snout);

            const nose = new THREE.Mesh(new THREE.SphereGeometry(0.040, 16, 14), mats.nose);
            nose.scale.set(1.18, 0.85, 0.90);
            nose.position.set(0, 0.205, 0.312);
            head.add(nose);

            // Open toothy wolf grin + tongue
            const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.078, 0.14, 18), mats.furLight);
            jaw.rotation.x = Math.PI / 2 + 0.28;
            jaw.scale.set(0.95, 1.0, 0.62);
            jaw.position.set(0, 0.132, 0.205);
            head.add(jaw);
            const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 10), mats.tongue);
            tongue.scale.set(0.90, 0.40, 1.35);
            tongue.position.set(0, 0.142, 0.245);
            tongue.rotation.x = 0.25;
            head.add(tongue);

            // Tall pointed wolf ears
            [-1, 1].forEach(s => {
                const ear = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.19, 16), mats.fur);
                ear.scale.set(1.0, 1.0, 0.55);
                ear.position.set(s * 0.135, 0.455, -0.01);
                ear.rotation.z = -s * 0.22;
                ear.castShadow = true;
                head.add(ear);
                const eIn = new THREE.Mesh(new THREE.ConeGeometry(0.040, 0.13, 12), mats.furLight);
                eIn.scale.set(1.0, 1.0, 0.45);
                eIn.position.set(s * 0.132, 0.445, 0.015);
                eIn.rotation.z = -s * 0.22;
                head.add(eIn);
            });

            addExpressiveEyes(head, { cy: 0.24, cz: -0.01, rx, ry, rz, eyeSpreadX: 0.36, eyeY: 0.28, eyeR: 0.044, browMat: mats.black, browTilt: 0.26, mats });

        } else if (sp === 'horse' || sp === 'zebra') {
            const rx = 0.175, ry = 0.205, rz = 0.200;
            const cranium = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), mats.fur);
            cranium.scale.set(rx, ry, rz);
            cranium.position.set(0, 0.25, -0.02);
            cranium.castShadow = true;
            head.add(cranium);
            headTopY = 0.46;

            // Long sculpted equine muzzle
            const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.118, 0.24, 24), sp === 'zebra' ? mats.black : mats.furLight);
            muzzle.rotation.x = Math.PI / 2 + 0.18;
            muzzle.scale.set(1.0, 1.0, 0.88);
            muzzle.position.set(0, 0.195, 0.185);
            head.add(muzzle);
            const muzzleTip = new THREE.Mesh(new THREE.SphereGeometry(0.092, 20, 16), sp === 'zebra' ? mats.black : mats.furLight);
            muzzleTip.scale.set(1.02, 0.88, 0.78);
            muzzleTip.position.set(0, 0.170, 0.295);
            head.add(muzzleTip);
            [-1, 1].forEach(s => {
                const nos = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), mats.black);
                nos.position.set(s * 0.042, 0.198, 0.348);
                head.add(nos);
                // Tall pointed horse ears
                const ear = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.16, 14), mats.fur);
                ear.scale.set(1.0, 1.0, 0.58);
                ear.position.set(s * 0.105, 0.465, -0.02);
                ear.rotation.z = -s * 0.18;
                head.add(ear);
            });

            // Upright tousled horse/zebra mane ridge down crown & back of neck
            for (let k = 0; k < 7; k++) {
                const m = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), mats.mane);
                m.scale.set(0.68, 1.25, 1.15);
                const t = k / 6;
                m.position.set(0, 0.45 - t * 0.34, 0.04 - Math.sin(t * Math.PI * 0.65) * 0.21);
                head.add(m);
            }

            addExpressiveEyes(head, { cy: 0.26, cz: -0.02, rx, ry, rz, eyeSpreadX: 0.44, eyeY: 0.26, eyeR: 0.044, browMat: mats.mane, browTilt: 0.08, mats });

        } else if (sp === 'crocodile') {
            // Viborg FF Willie the Crocodile (#96)!
            const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.19, 32, 24), mats.fur);
            cranium.scale.set(1.06, 0.92, 1.10);
            cranium.position.set(0, 0.23, -0.02);
            cranium.castShadow = true;
            head.add(cranium);
            headTopY = 0.42;

            // Long sculpted upper crocodile snout
            const upperSnout = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.095, 0.30), mats.fur);
            upperSnout.position.set(0, 0.215, 0.205);
            head.add(upperSnout);
            const snoutTip = new THREE.Mesh(new THREE.SphereGeometry(0.105, 20, 16), mats.fur);
            snoutTip.scale.set(1.0, 0.56, 0.92);
            snoutTip.position.set(0, 0.215, 0.345);
            head.add(snoutTip);

            // Lower open croc jaw + bright red mouth interior
            const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.058, 0.26), mats.furLight);
            lowerJaw.position.set(0, 0.115, 0.185);
            lowerJaw.rotation.x = 0.20;
            head.add(lowerJaw);
            const innerMouth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.23), mats.tongue);
            innerMouth.position.set(0, 0.145, 0.185);
            innerMouth.rotation.x = 0.12;
            head.add(innerMouth);

            // Crisp white triangular crocodile teeth along both sides!
            [-1, 1].forEach(s => {
                for (let k = 0; k < 4; k++) {
                    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.036, 8), mats.eyeWhite);
                    tooth.rotation.x = Math.PI;
                    tooth.position.set(s * 0.088, 0.160, 0.14 + k * 0.056);
                    head.add(tooth);
                }
                // Raised green brow domes with big expressive eyes
                const dome = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 14), mats.fur);
                dome.position.set(s * 0.092, 0.335, 0.075);
                head.add(dome);
                const eye = new THREE.Mesh(new THREE.SphereGeometry(0.046, 16, 14), mats.eyeWhite);
                eye.position.set(s * 0.095, 0.335, 0.125);
                head.add(eye);
                const pup = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 12), mats.eyeBlack);
                pup.position.set(s * 0.095, 0.335, 0.158);
                head.add(pup);
                // Nostrils at tip of snout
                const nos = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), mats.nose);
                nos.position.set(s * 0.045, 0.258, 0.365);
                head.add(nos);
            });

            // 4 Iconic dorsal green crocodile spines down crown & back of head!
            for (let k = 0; k < 4; k++) {
                const spn = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.085, 10), mats.fur);
                spn.position.set(0, 0.405 - k * 0.078, -0.05 - k * 0.058);
                spn.rotation.x = -0.35 - k * 0.28;
                head.add(spn);
            }

        } else if (sp === 'bulldog') {
            // Fremad Amager Split-Color Bulldog!
            const halfMat2 = new THREE.MeshStandardMaterial({ color: srgbColor(cfg.furSecondary || '#9c5222'), roughness: 0.86 });
            const leftHalf = new THREE.Mesh(new THREE.SphereGeometry(0.22, 32, 24, 0, Math.PI), mats.fur);
            leftHalf.scale.set(1.06, 0.96, 0.98);
            leftHalf.position.set(0, 0.23, 0);
            leftHalf.rotation.y = Math.PI / 2;
            head.add(leftHalf);
            const rightHalf = new THREE.Mesh(new THREE.SphereGeometry(0.22, 32, 24, 0, Math.PI), halfMat2);
            rightHalf.scale.set(1.06, 0.96, 0.98);
            rightHalf.position.set(0, 0.23, 0);
            rightHalf.rotation.y = -Math.PI / 2;
            head.add(rightHalf);
            headTopY = 0.44;

            // Broad bulldog jowls + tough underbite grin + twin bottom fangs
            [-1, 1].forEach(s => {
                const jowl = new THREE.Mesh(new THREE.SphereGeometry(0.082, 18, 14), s > 0 ? mats.fur : halfMat2);
                jowl.scale.set(1.15, 0.85, 0.95);
                jowl.position.set(s * 0.095, 0.155, 0.165);
                head.add(jowl);
                // Floppy folded bulldog ears
                const ear = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), s > 0 ? mats.fur : halfMat2);
                ear.scale.set(1.25, 0.55, 0.72);
                ear.position.set(s * 0.235, 0.345, 0.02);
                ear.rotation.z = -s * 0.45;
                head.add(ear);
                // Upward bottom fangs
                const fang = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.042, 10), mats.eyeWhite);
                fang.position.set(s * 0.052, 0.152, 0.242);
                head.add(fang);
            });
            const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 14), mats.nose);
            nose.scale.set(1.28, 0.78, 0.85);
            nose.position.set(0, 0.205, 0.235);
            head.add(nose);
            const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.072, 18, 12), mats.mouthDark);
            mouth.scale.set(1.25, 0.58, 0.45);
            mouth.position.set(0, 0.135, 0.215);
            head.add(mouth);

            addExpressiveEyes(head, { cy: 0.24, rx: 0.23, ry: 0.21, rz: 0.215, eyeSpreadX: 0.34, eyeY: 0.26, eyeR: 0.044, browMat: mats.black, browTilt: 0.24, mats });

        } else if (sp === 'bull') {
            // Holstebro BK Rufus the Bull (#21)!
            const rx = 0.215, ry = 0.210, rz = 0.215;
            const cranium = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), mats.fur);
            cranium.scale.set(rx, ry, rz);
            cranium.position.set(0, 0.235, 0);
            head.add(cranium);
            headTopY = 0.44;

            const muz = new THREE.Mesh(new THREE.SphereGeometry(0.115, 24, 18), mats.furLight);
            muz.scale.set(1.18, 0.78, 1.05);
            muz.position.set(0, 0.165, 0.185);
            head.add(muz);

            const hornMat = new THREE.MeshStandardMaterial({ color: srgbColor(cfg.hornColor || '#f3e5c2'), roughness: 0.48 });
            [-1, 1].forEach(s => {
                // Curved cream bull horns
                const hPts = [
                    new THREE.Vector3(s * 0.15, 0.38, 0.02),
                    new THREE.Vector3(s * 0.27, 0.44, 0.06),
                    new THREE.Vector3(s * 0.31, 0.53, 0.12)
                ];
                const hGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hPts), 16, 0.036, 12, false);
                head.add(new THREE.Mesh(hGeo, hornMat));
                const hTip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.085, 12), hornMat);
                hTip.position.set(s * 0.315, 0.555, 0.135);
                hTip.rotation.z = -s * 0.22;
                hTip.rotation.x = 0.35;
                head.add(hTip);

                // Ears & nostrils
                const ear = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), mats.fur);
                ear.scale.set(1.35, 0.55, 0.55);
                ear.position.set(s * 0.23, 0.315, -0.02);
                head.add(ear);
                const nos = new THREE.Mesh(new THREE.SphereGeometry(0.020, 10, 8), mats.nose);
                nos.position.set(s * 0.056, 0.182, 0.292);
                head.add(nos);
            });

            addExpressiveEyes(head, { cy: 0.245, rx, ry, rz, eyeSpreadX: 0.36, eyeY: 0.28, eyeR: 0.044, browMat: mats.black, browTilt: 0.18, mats });

        } else if (sp === 'elephant') {
            const rx = 0.230, ry = 0.225, rz = 0.215;
            const cranium = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 28), mats.fur);
            cranium.scale.set(rx, ry, rz);
            cranium.position.set(0, 0.24, 0);
            cranium.castShadow = true;
            head.add(cranium);
            headTopY = 0.46;

            // Huge fan-shaped elephant ears!
            [-1, 1].forEach(s => {
                const ear = new THREE.Mesh(new THREE.SphereGeometry(0.20, 22, 16), mats.fur);
                ear.scale.set(0.95, 1.18, 0.22);
                ear.position.set(s * 0.295, 0.255, -0.04);
                ear.rotation.y = -s * 0.38;
                ear.castShadow = true;
                head.add(ear);
                const inner = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 14), mats.furLight);
                inner.scale.set(0.92, 1.12, 0.18);
                inner.position.set(s * 0.292, 0.255, -0.015);
                inner.rotation.y = -s * 0.38;
                head.add(inner);

                // Cute little white ivory tusks
                const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.11, 12), mats.eyeWhite);
                tusk.position.set(s * 0.088, 0.135, 0.225);
                tusk.rotation.x = 1.15;
                tusk.rotation.z = -s * 0.22;
                head.add(tusk);
            });

            // Curved Elephant Trunk (upturned for B.93, hanging curve for BK Frem!)
            const trunkPts = cfg.trunkUp
                ? [
                    new THREE.Vector3(0, 0.18, 0.19),
                    new THREE.Vector3(0, 0.16, 0.33),
                    new THREE.Vector3(0, 0.22, 0.42),
                    new THREE.Vector3(0, 0.32, 0.44)
                ]
                : [
                    new THREE.Vector3(0, 0.18, 0.19),
                    new THREE.Vector3(0, 0.12, 0.32),
                    new THREE.Vector3(0, 0.01, 0.36),
                    new THREE.Vector3(0, -0.09, 0.32)
                ];
            const trunkGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trunkPts), 24, 0.056, 16, false);
            const trunk = new THREE.Mesh(trunkGeo, mats.fur);
            trunk.castShadow = true;
            head.add(trunk);
            const lastPt = trunkPts[trunkPts.length - 1];
            const tip = new THREE.Mesh(new THREE.SphereGeometry(0.054, 14, 12), mats.fur);
            tip.position.copy(lastPt);
            head.add(tip);

            addExpressiveEyes(head, { cy: 0.25, rx, ry, rz, eyeSpreadX: 0.36, eyeY: 0.24, eyeR: 0.044, browMat: mats.black, browTilt: 0.06, mats });

        } else if (sp === 'eagle' || sp === 'owl') {
            const rx = sp === 'owl' ? 0.235 : 0.210;
            const ry = sp === 'owl' ? 0.215 : 0.205;
            const rz = 0.205;
            const cranium = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 28), mats.fur);
            cranium.scale.set(rx, ry, rz);
            cranium.position.set(0, 0.24, 0);
            cranium.castShadow = true;
            head.add(cranium);
            headTopY = 0.45;

            if (sp === 'owl') {
                // Iconic AB Emerald Owl ear tufts!
                [-1, 1].forEach(s => {
                    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.15, 14), mats.fur);
                    tuft.position.set(s * 0.185, 0.415, 0.0);
                    tuft.rotation.z = -s * 0.48;
                    head.add(tuft);
                });
            } else {
                // Fluffy white lower face cheeks on eagles
                [-1, 1].forEach(s => {
                    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.095, 18, 14), mats.furLight);
                    cheek.scale.set(1.18, 0.78, 0.85);
                    cheek.position.set(s * 0.125, 0.175, 0.095);
                    head.add(cheek);
                });
            }

            // Sculpted curved yellow bird beak
            const beakMat = new THREE.MeshStandardMaterial({ color: srgbColor(cfg.beakColor || '#f5b814'), roughness: 0.42 });
            const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(sp === 'owl' ? 0.056 : 0.078, sp === 'owl' ? 0.13 : 0.20, 18), beakMat);
            upperBeak.rotation.x = Math.PI / 2 + 0.24;
            upperBeak.scale.set(1.05, 1.0, 0.78);
            upperBeak.position.set(0, 0.205, 0.245);
            head.add(upperBeak);
            const lowerBeak = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.12, 14), beakMat);
            lowerBeak.rotation.x = Math.PI / 2 + 0.48;
            lowerBeak.position.set(0, 0.150, 0.205);
            head.add(lowerBeak);

            addExpressiveEyes(head, { cy: 0.245, rx, ry, rz, eyeSpreadX: 0.34, eyeY: 0.24, eyeR: sp === 'owl' ? 0.064 : 0.048, browMat: sp === 'owl' ? null : mats.black, browTilt: 0.20, mats });

        } else if (sp === 'wasp') {
            // Brønshøj BK Hvepsen (Black & Yellow Wasp/Bumblebee)!
            const rx = 0.205, ry = 0.215, rz = 0.200;
            const cranium = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), mats.fur);
            cranium.scale.set(rx, ry, rz);
            cranium.position.set(0, 0.235, 0);
            head.add(cranium);
            headTopY = 0.45;

            // Bright yellow wasp face mask
            const face = new THREE.Mesh(new THREE.SphereGeometry(0.185, 28, 20), mats.furLight);
            face.scale.set(0.95, 1.02, 0.65);
            face.position.set(0, 0.215, 0.105);
            head.add(face);

            // Curved black antennae with yellow/black tips
            [-1, 1].forEach(s => {
                const aPts = [
                    new THREE.Vector3(s * 0.075, 0.42, 0.04),
                    new THREE.Vector3(s * 0.145, 0.54, 0.08),
                    new THREE.Vector3(s * 0.225, 0.52, 0.14)
                ];
                head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(aPts), 16, 0.016, 10, false), mats.black));
                const knob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), mats.black);
                knob.position.copy(aPts[2]);
                head.add(knob);
            });

            addExpressiveEyes(head, { cy: 0.24, rx, ry, rz, eyeSpreadX: 0.34, eyeY: 0.22, eyeR: 0.054, browMat: mats.black, browTilt: 0.22, mats });

        } else if (sp === 'viking') {
            const rx = 0.215, ry = 0.215, rz = 0.205;
            const cranium = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 28), mats.fur);
            cranium.scale.set(rx, ry, rz);
            cranium.position.set(0, 0.235, 0);
            cranium.castShadow = true;
            head.add(cranium);
            headTopY = 0.45;

            // Plump Viking button nose
            const nose = new THREE.Mesh(new THREE.SphereGeometry(0.048, 18, 14), mats.furLight);
            nose.scale.set(1.15, 0.92, 1.05);
            nose.position.set(0, 0.222, 0.215);
            head.add(nose);

            // Lush multi-lobe Viking Beard & Mustache!
            const beardMat = new THREE.MeshStandardMaterial({ color: srgbColor(cfg.beardColor || '#d95318'), roughness: 0.85 });
            const beardMain = new THREE.Mesh(new THREE.SphereGeometry(0.175, 24, 18), beardMat);
            beardMain.scale.set(1.16, 1.12, 0.82);
            beardMain.position.set(0, 0.095, 0.105);
            head.add(beardMain);
            [-1, 1].forEach(s => {
                const stache = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), beardMat);
                stache.scale.set(1.45, 0.65, 0.72);
                stache.position.set(s * 0.072, 0.178, 0.195);
                stache.rotation.z = -s * 0.22;
                head.add(stache);
                const sideHair = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), beardMat);
                sideHair.scale.set(0.85, 1.45, 0.95);
                sideHair.position.set(s * 0.185, 0.195, -0.02);
                head.add(sideHair);
            });
            const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.20, 20, 16), beardMat);
            backHair.scale.set(1.08, 1.12, 0.78);
            backHair.position.set(0, 0.195, -0.095);
            head.add(backHair);

            // Happy smile peeking inside beard
            const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 10), mats.mouthDark);
            mouth.scale.set(1.25, 0.55, 0.45);
            mouth.position.set(0, 0.140, 0.215);
            head.add(mouth);

            // Viking Domed Helmet + Optional Curved Ivory Horns!
            const helmMat = new THREE.MeshStandardMaterial({ color: srgbColor(cfg.helmetPrimary || '#1254a8'), roughness: 0.48 });
            const trimMat = new THREE.MeshStandardMaterial({ color: srgbColor(cfg.helmetTrim || '#e5e7eb'), roughness: 0.42 });
            const helm = new THREE.Mesh(new THREE.SphereGeometry(0.232, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.56), helmMat);
            helm.position.set(0, 0.285, 0);
            head.add(helm);
            const band = new THREE.Mesh(new THREE.TorusGeometry(0.228, 0.022, 12, 32), trimMat);
            band.rotation.x = Math.PI / 2;
            band.position.set(0, 0.295, 0);
            head.add(band);
            const ridge = new THREE.Mesh(new THREE.TorusGeometry(0.232, 0.018, 10, 24, Math.PI), trimMat);
            ridge.rotation.y = Math.PI / 2;
            ridge.position.set(0, 0.285, 0);
            head.add(ridge);

            if (cfg.helmetHorns) {
                const hornMat = new THREE.MeshStandardMaterial({ color: srgbColor('#f5efe0'), roughness: 0.45 });
                [-1, 1].forEach(s => {
                    const pts = [
                        new THREE.Vector3(s * 0.21, 0.36, 0.01),
                        new THREE.Vector3(s * 0.32, 0.44, 0.03),
                        new THREE.Vector3(s * 0.34, 0.56, 0.05)
                    ];
                    head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.034, 12, false), hornMat));
                    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.08, 12), hornMat);
                    tip.position.set(s * 0.34, 0.585, 0.055);
                    tip.rotation.z = -s * 0.12;
                    head.add(tip);
                });
            }

            addExpressiveEyes(head, { cy: 0.24, rx, ry, rz, eyeSpreadX: 0.34, eyeY: 0.16, eyeR: 0.042, browMat: beardMat, browTilt: 0.12, mats });

        } else {
            // Stylized Human Mascot (FC Fredericia Landsoldaten, Næstved Boy, Vendsyssel Boy)
            const rx = 0.215, ry = 0.220, rz = 0.205;
            const cranium = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 28), mats.fur);
            cranium.scale.set(rx, ry, rz);
            cranium.position.set(0, 0.24, 0);
            cranium.castShadow = true;
            head.add(cranium);
            headTopY = 0.455;

            const hairMat = new THREE.MeshStandardMaterial({ color: srgbColor(cfg.hairColor || '#4a321c'), roughness: 0.82 });
            const hairDome = new THREE.Mesh(new THREE.SphereGeometry(0.222, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
            hairDome.position.set(0, 0.255, -0.015);
            head.add(hairDome);

            [-1, 1].forEach(s => {
                const ear = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 12), mats.fur);
                ear.scale.set(0.55, 1.0, 0.72);
                ear.position.set(s * 0.215, 0.23, 0);
                head.add(ear);
                // Side hair locks
                const lock = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), hairMat);
                lock.scale.set(0.85, 1.35, 0.75);
                lock.position.set(s * 0.175, 0.315, 0.085);
                head.add(lock);
            });

            const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 14), mats.furLight);
            nose.position.set(0, 0.218, 0.208);
            head.add(nose);

            const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 12), mats.mouthDark);
            mouth.scale.set(1.22, 0.65, 0.42);
            mouth.position.set(0, 0.145, 0.188);
            head.add(mouth);
            const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), mats.tongue);
            tongue.scale.set(1.0, 0.45, 0.55);
            tongue.position.set(0, 0.125, 0.198);
            head.add(tongue);

            addExpressiveEyes(head, { cy: 0.245, rx, ry, rz, eyeSpreadX: 0.34, eyeY: 0.18, eyeR: 0.048, irisColor: cfg.eyeColor || '#1e40af', browMat: hairMat, browTilt: 0.06, mats });
        }

        addHeadgear(head, cfg, mats, headTopY);
    }

    function buildTail(tailGroup, cfg, mats) {
        const t = cfg.tail || 'none';
        if (t === 'none') return;

        if (t === 'bear' || t === 'bird') {
            const puff = new THREE.Mesh(new THREE.SphereGeometry(t === 'bird' ? 0.088 : 0.068, 18, 14), mats.fur);
            puff.scale.set(1.15, 0.85, t === 'bird' ? 1.55 : 1.0);
            puff.position.set(0, 0.01, -0.045);
            puff.rotation.x = -0.35;
            tailGroup.add(puff);
        } else if (t === 'lion' || t === 'tiger' || t === 'wolf' || t === 'otter' || t === 'elephant') {
            const r = t === 'wolf' ? 0.056 : (t === 'otter' ? 0.058 : (t === 'elephant' ? 0.022 : 0.032));
            const pts = [
                new THREE.Vector3(0, 0.0, 0.0),
                new THREE.Vector3(0, -0.06, -0.14),
                new THREE.Vector3(0, -0.14, -0.26),
                new THREE.Vector3(0, -0.08, -0.36)
            ];
            tailGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, r, 12, false), mats.fur));
            if (t === 'lion' || t === 'elephant') {
                const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), mats.mane || mats.black);
                tuft.scale.set(0.85, 0.85, 1.35);
                tuft.position.copy(pts[3]);
                tailGroup.add(tuft);
            }
        } else if (t === 'horse') {
            const pts = [
                new THREE.Vector3(0, 0.02, 0.0),
                new THREE.Vector3(0, -0.12, -0.16),
                new THREE.Vector3(0, -0.32, -0.22),
                new THREE.Vector3(0, -0.46, -0.18)
            ];
            tailGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.068, 14, false), mats.mane));
        } else if (t === 'squirrel') {
            // Iconic huge curled bushy Vejle squirrel tail!
            const pts = [
                new THREE.Vector3(0, 0.0, 0.0),
                new THREE.Vector3(0, 0.14, -0.18),
                new THREE.Vector3(0, 0.42, -0.28),
                new THREE.Vector3(0, 0.62, -0.18)
            ];
            tailGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.105, 16, false), mats.fur));
            const tip = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 14), mats.fur);
            tip.position.copy(pts[3]);
            tailGroup.add(tip);
        } else if (t === 'crocodile') {
            // Viborg Willie green crocodile tail with yellow underside!
            const pts = [
                new THREE.Vector3(0, 0.0, 0.0),
                new THREE.Vector3(0, -0.05, -0.16),
                new THREE.Vector3(0, -0.08, -0.32),
                new THREE.Vector3(0, -0.02, -0.46)
            ];
            tailGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.072, 14, false), mats.fur));
            const belly = new THREE.Mesh(new THREE.SphereGeometry(0.064, 14, 12), mats.furLight);
            belly.scale.set(0.85, 0.65, 2.2);
            belly.position.set(0, -0.095, -0.20);
            tailGroup.add(belly);
        } else if (t === 'wasp') {
            // Striped Brønshøj wasp abdomen
            const abd = new THREE.Mesh(new THREE.SphereGeometry(0.14, 22, 18), mats.jersey);
            abd.scale.set(0.95, 0.85, 1.45);
            abd.position.set(0, -0.04, -0.16);
            abd.rotation.x = -0.35;
            tailGroup.add(abd);
            const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.08, 10), mats.black);
            stinger.rotation.x = -Math.PI / 2 - 0.35;
            stinger.position.set(0, -0.12, -0.36);
            tailGroup.add(stinger);
        }
    }

    function buildDanishMascot(cfg) {
        const mascotRoot = new THREE.Group();
        mascotRoot.name = 'mascotRoot';

        const plushMode = cfg.species === 'zebra' ? 'zebra_stripes'
            : (cfg.species === 'tiger' ? 'tiger_stripes'
                : (cfg.species === 'owl' ? 'owl_spots' : 'plush'));

        const furRes = makePlushTexture(cfg.fur, cfg.stripeColor || cfg.furLight, plushMode);
        const kitRes = makeKitTexture(cfg);
        const sleeveTex = makeSleeveTexture(cfg);

        const mats = {
            fur: new THREE.MeshStandardMaterial({ color: 0xffffff, map: furRes.tex, bumpMap: furRes.tex, bumpScale: 0.0025, roughness: 0.86, metalness: 0.0 }),
            furLight: new THREE.MeshStandardMaterial({ color: srgbColor(cfg.furLight || '#f5f4ef'), roughness: 0.86, metalness: 0.0 }),
            mane: new THREE.MeshStandardMaterial({ color: srgbColor(cfg.mane || '#4a2a14'), roughness: 0.88, metalness: 0.0 }),
            nose: new THREE.MeshStandardMaterial({ color: srgbColor(cfg.nose || '#14161a'), roughness: 0.42, metalness: 0.04 }),
            wing: new THREE.MeshStandardMaterial({ color: srgbColor(cfg.wingColor || cfg.fur), roughness: 0.84, metalness: 0.0 }),
            jersey: new THREE.MeshStandardMaterial({ color: 0xffffff, map: kitRes.tex, roughness: 0.72, metalness: 0.04 }),
            sleeve: new THREE.MeshStandardMaterial({ color: 0xffffff, map: sleeveTex, roughness: 0.72, metalness: 0.04 }),
            shorts: new THREE.MeshStandardMaterial({ color: srgbColor(cfg.shorts || cfg.kitSecondary), roughness: 0.76, metalness: 0.04 }),
            shortsTrim: new THREE.MeshStandardMaterial({ color: srgbColor(cfg.shortsTrim || '#ffffff'), roughness: 0.72 }),
            socks: new THREE.MeshStandardMaterial({ color: srgbColor(cfg.socks || cfg.kitPrimary), roughness: 0.82 }),
            boots: new THREE.MeshStandardMaterial({ color: srgbColor(cfg.boots || '#1a1d24'), roughness: 0.58 }),
            black: new THREE.MeshStandardMaterial({ color: srgbColor('#12151c'), roughness: 0.72 }),
            eyeBlack: new THREE.MeshStandardMaterial({ color: srgbColor('#06080c'), roughness: 0.12 }),
            eyeWhite: new THREE.MeshStandardMaterial({ color: srgbColor('#fafaf9'), roughness: 0.18 }),
            mouthDark: new THREE.MeshStandardMaterial({ color: srgbColor('#2a0a0e'), roughness: 0.85 }),
            tongue: new THREE.MeshStandardMaterial({ color: srgbColor('#e0485e'), roughness: 0.62 })
        };

        const rig = {
            pelvis: createJoint('Rig_Pelvis'),
            torso: createJoint('Rig_Torso'),
            head: createJoint('Rig_Head'),
            leftShoulder: createJoint('Rig_Shoulder_L'),
            leftElbow: createJoint('Rig_Elbow_L'),
            leftHand: createJoint('Rig_Hand_L'),
            rightShoulder: createJoint('Rig_Shoulder_R'),
            rightElbow: createJoint('Rig_Elbow_R'),
            rightHand: createJoint('Rig_Hand_R'),
            leftHip: createJoint('Rig_Hip_L'),
            leftKnee: createJoint('Rig_Knee_L'),
            leftAnkle: createJoint('Rig_Ankle_L'),
            rightHip: createJoint('Rig_Hip_R'),
            rightKnee: createJoint('Rig_Knee_R'),
            rightAnkle: createJoint('Rig_Ankle_R'),
            tailGroup: createJoint('Rig_Tail')
        };

        rig.pelvis.position.set(0, 0.84, 0);
        mascotRoot.add(rig.pelvis);

        // 1. Torso & Jersey
        rig.torso.position.set(0, 0.055, 0);
        rig.pelvis.add(rig.torso);

        const bellyScale = cfg.chubby ? 1.24 : 1.04;
        const torsoH = 0.58;
        const jerseyGeo = new THREE.CylinderGeometry(0.22 * bellyScale, 0.25 * bellyScale, torsoH, 42, 18, false);
        const jPos = jerseyGeo.attributes.position;
        for (let i = 0; i < jPos.count; i++) {
            const y = jPos.getY(i);
            const t = Math.max(0, Math.min(1, (y + torsoH * 0.5) / torsoH));
            const bulge = 1.0 + Math.sin(t * Math.PI) * (cfg.chubby ? 0.20 : 0.11);
            jPos.setX(i, jPos.getX(i) * bulge * 1.04);
            jPos.setZ(i, jPos.getZ(i) * bulge * 0.88);
        }
        jerseyGeo.computeVertexNormals();
        const jersey = new THREE.Mesh(jerseyGeo, mats.jersey);
        jersey.position.set(0, 0.23, 0);
        jersey.rotation.y = Math.PI; // u=0.50 faces +Z (Front)
        jersey.castShadow = true;
        jersey.receiveShadow = true;
        rig.torso.add(jersey);

        // Optional Club Scarf around collar (Hillerød, BK Frem, FA 2000!)
        if (cfg.scarf) {
            const sc1 = new THREE.MeshStandardMaterial({ color: srgbColor(cfg.scarf.c1), roughness: 0.88 });
            const sc2 = new THREE.MeshStandardMaterial({ color: srgbColor(cfg.scarf.c2), roughness: 0.88 });
            const ring = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.044, 14, 32), sc1);
            ring.rotation.x = Math.PI / 2;
            ring.position.set(0, 0.515, 0.01);
            rig.torso.add(ring);
            [-1, 1].forEach(s => {
                const tail = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.24, 0.024), s > 0 ? sc1 : sc2);
                tail.position.set(s * 0.085, 0.39, 0.215 * bellyScale);
                tail.rotation.z = s * 0.08;
                rig.torso.add(tail);
            });
        }

        // Wasp dorsal translucent/fluffy wings on back of torso
        if (cfg.species === 'wasp') {
            const wMat = new THREE.MeshStandardMaterial({ color: srgbColor('#e6f2ff'), roughness: 0.35 });
            [-1, 1].forEach(s => {
                const w = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), wMat);
                w.scale.set(1.45, 0.65, 0.12);
                w.position.set(s * 0.22, 0.36, -0.24);
                w.rotation.y = -s * 0.45;
                w.rotation.z = s * 0.25;
                rig.torso.add(w);
            });
        }

        // Lower neck collar blending into Rig_Head
        const neckBase = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.145, 0.14, 24, 2, true), mats.fur);
        neckBase.position.set(0, 0.565, 0);
        rig.torso.add(neckBase);

        // 2. Sculpted Species Head
        rig.head.position.set(0, 0.60, 0.01);
        rig.torso.add(rig.head);
        buildSpeciesHead(rig.head, cfg, mats);

        // 3. Arms, Sleeves & Hands (Wing-Hands for Birds, Plush Mitts for Others, Optional Viking Shield/Sword!)
        [true, false].forEach(isLeft => {
            const side = isLeft ? 1 : -1;
            const shoulder = isLeft ? rig.leftShoulder : rig.rightShoulder;
            const elbow = isLeft ? rig.leftElbow : rig.rightElbow;
            const hand = isLeft ? rig.leftHand : rig.rightHand;

            shoulder.position.set(side * (0.255 * bellyScale), 0.44, 0);
            rig.torso.add(shoulder);

            const cap = new THREE.Mesh(new THREE.SphereGeometry(0.086, 18, 14), cfg.kitStyle === 'owl_suit' ? mats.fur : mats.sleeve);
            shoulder.add(cap);

            const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.076, 0.24, 20), cfg.kitStyle === 'owl_suit' ? mats.fur : mats.sleeve);
            sleeve.position.set(0, -0.11, 0);
            sleeve.castShadow = true;
            shoulder.add(sleeve);

            elbow.position.set(0, -0.235, 0);
            shoulder.add(elbow);

            const armMat = (cfg.species === 'eagle') ? mats.wing : mats.fur;
            const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.064, 0.23, 20), armMat);
            forearm.position.set(0, -0.11, 0);
            forearm.castShadow = true;
            elbow.add(forearm);

            hand.position.set(0, -0.23, 0);
            elbow.add(hand);

            if (cfg.species === 'eagle' || cfg.species === 'owl') {
                // Splayed 5-feather bird wing-hand!
                const palm = new THREE.Mesh(new THREE.SphereGeometry(0.092, 18, 14), armMat);
                palm.scale.set(1.08, 1.05, 0.52);
                palm.position.set(0, -0.05, 0);
                hand.add(palm);
                [-0.78, -0.36, 0.0, 0.36, 0.74].forEach((ang, idx) => {
                    const fLen = idx === 2 ? 0.135 : (idx === 1 || idx === 3 ? 0.12 : 0.095);
                    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, fLen, 12), armMat);
                    f.scale.set(1.1, 1.0, 0.65);
                    f.position.set(Math.sin(ang) * 0.072, -0.08 - Math.cos(ang) * (fLen * 0.45), 0);
                    f.rotation.z = ang;
                    hand.add(f);
                });
            } else {
                // Plump 4-finger mascot plush mitt!
                const handMat = cfg.species === 'human' || cfg.species === 'viking' ? mats.furLight : mats.fur;
                const palm = new THREE.Mesh(new THREE.SphereGeometry(0.082, 18, 14), handMat);
                palm.scale.set(1.02, 1.08, 0.72);
                palm.position.set(0, -0.045, 0);
                hand.add(palm);
                [-0.24, 0.0, 0.24].forEach((ang, idx) => {
                    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.020, idx === 1 ? 0.068 : 0.056, 10), handMat);
                    f.position.set(Math.sin(ang) * 0.055, -0.105, 0);
                    f.rotation.z = ang;
                    hand.add(f);
                });
                const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.020, 0.052, 10), handMat);
                thumb.position.set(-side * 0.062, -0.055, 0.014);
                thumb.rotation.z = -side * 0.72;
                hand.add(thumb);
            }

            // Optional Viking Shield on Left Hand (Hobro HIK / FC Helsingør!)
            if (isLeft && cfg.shield) {
                const shTex = makeShieldTexture(cfg.shield);
                const shMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: shTex, roughness: 0.55 });
                const shBack = new THREE.MeshStandardMaterial({ color: srgbColor(cfg.shield.bg || '#0c2246'), roughness: 0.70 });
                const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.026, 28), [shBack, shMat, shMat]);
                shield.rotation.z = Math.PI / 2;
                shield.position.set(0.09, -0.04, 0.06);
                shield.castShadow = true;
                hand.add(shield);
            }

            // Optional Viking Toy Sword on Right Hand (FC Helsingør!)
            if (!isLeft && cfg.sword) {
                const swG = new THREE.Group();
                swG.position.set(-0.02, -0.06, 0.04);
                swG.rotation.x = 0.22;
                const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 12), mats.black);
                swG.add(grip);
                const guard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.026, 0.036), new THREE.MeshStandardMaterial({ color: srgbColor('#c8a232'), roughness: 0.45 }));
                guard.position.y = 0.075;
                swG.add(guard);
                const blade = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.52, 0.018), new THREE.MeshStandardMaterial({ color: srgbColor('#cbd5e1'), roughness: 0.35 }));
                blade.position.y = 0.34;
                swG.add(blade);
                hand.add(swG);
            }
        });

        // 4. Pelvis, Tail, Shorts, Legs & Grounded Boots/Paws
        const hipBlock = new THREE.Mesh(new THREE.CylinderGeometry(0.21 * bellyScale, 0.22 * bellyScale, 0.20, 28), mats.shorts);
        hipBlock.scale.set(1.04, 1.0, 0.88);
        hipBlock.position.set(0, -0.02, 0);
        rig.pelvis.add(hipBlock);

        rig.tailGroup.position.set(0, -0.05, -0.18 * bellyScale);
        rig.pelvis.add(rig.tailGroup);
        buildTail(rig.tailGroup, cfg, mats);

        const shoeGroups = [];
        [true, false].forEach(isLeft => {
            const side = isLeft ? 1 : -1;
            const hip = isLeft ? rig.leftHip : rig.rightHip;
            const knee = isLeft ? rig.leftKnee : rig.rightKnee;
            const ankle = isLeft ? rig.leftAnkle : rig.rightAnkle;

            hip.position.set(side * 0.12, -0.08, 0);
            rig.pelvis.add(hip);

            const shortLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.118, 0.32, 22), mats.shorts);
            shortLeg.position.set(0, -0.15, 0);
            shortLeg.castShadow = true;
            hip.add(shortLeg);

            const trim = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.26, 0.032), mats.shortsTrim);
            trim.position.set(side * 0.114, -0.16, 0);
            hip.add(trim);

            knee.position.set(0, -0.32, 0);
            hip.add(knee);

            const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.084, 0.20, 20), mats.fur);
            calf.position.set(0, -0.095, 0);
            knee.add(calf);

            const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.090, 0.084, 0.18, 20), mats.socks);
            sock.position.set(0, -0.27, 0);
            knee.add(sock);

            ankle.position.set(0, -0.36, 0);
            knee.add(ankle);

            const footG = new THREE.Group();
            ankle.add(footG);
            shoeGroups.push(footG);

            if (cfg.birdFeet) {
                // 3-toed bird claws/feet
                const heel = new THREE.Mesh(new THREE.SphereGeometry(0.095, 18, 14), mats.boots);
                heel.scale.set(0.95, 0.62, 1.12);
                heel.position.set(0, -0.01, 0.02);
                footG.add(heel);
                [-0.36, 0.0, 0.36].forEach(ang => {
                    const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.034, 0.21, 12), mats.boots);
                    toe.rotation.x = Math.PI / 2;
                    toe.rotation.z = -ang;
                    toe.position.set(Math.sin(ang) * 0.095, -0.025, 0.12);
                    footG.add(toe);
                });
            } else {
                // Chunky mascot plush paw / football boot
                const upper = new THREE.Mesh(new THREE.SphereGeometry(0.132, 24, 18), mats.boots);
                upper.scale.set(0.88, 0.66, 1.44);
                upper.position.set(0, -0.015, 0.055);
                upper.castShadow = true;
                footG.add(upper);

                const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.122, 0.032, 22), mats.black);
                sole.scale.set(0.94, 1.0, 1.50);
                sole.position.set(0, -0.072, 0.055);
                footG.add(sole);

                if (cfg.pawFeet) {
                    [-0.048, 0.0, 0.048].forEach(tx => {
                        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), mats.boots);
                        toe.position.set(tx, -0.032, 0.215 - Math.abs(tx) * 0.25);
                        footG.add(toe);
                    });
                }
            }
        });

        function applyZeroBindPose() {
            mascotRoot.position.set(0, 0, 0);
            mascotRoot.rotation.set(0, 0, 0);
            rig.pelvis.position.set(0, 0.84, 0);
            rig.pelvis.rotation.set(0, 0, 0);
            rig.torso.rotation.set(0, 0, 0);
            rig.head.rotation.set(0, 0, 0);
            rig.tailGroup.rotation.set(0, 0, 0);

            rig.leftShoulder.rotation.set(0, 0, 0.12);
            rig.leftElbow.rotation.set(0, 0, 0.04);
            rig.leftHand.rotation.set(0, 0, 0);
            rig.rightShoulder.rotation.set(0, 0, -0.12);
            rig.rightElbow.rotation.set(0, 0, -0.04);
            rig.rightHand.rotation.set(0, 0, 0);

            rig.leftHip.rotation.set(0, 0, 0);
            rig.leftKnee.rotation.set(0, 0, 0);
            rig.leftAnkle.rotation.set(0, 0, 0);
            rig.rightHip.rotation.set(0, 0, 0);
            rig.rightKnee.rotation.set(0, 0, 0);
            rig.rightAnkle.rotation.set(0, 0, 0);
            mascotRoot.updateMatrixWorld(true);
        }

        // Exact Ground Zero Sole Calibration (MinY = 0.0000m)
        applyZeroBindPose();
        const fBox = new THREE.Box3();
        shoeGroups.forEach(g => fBox.expandByObject(g));
        const offsetY = -fBox.min.y;
        shoeGroups.forEach(g => { g.position.y += offsetY; });
        mascotRoot.updateMatrixWorld(true);

        return {
            mascotRoot,
            rig,
            materials: mats,
            applyZeroBindPose,
            kitCanvas: kitRes.canvas,
            furCanvas: furRes.canvas,
            REQUIRED_RIG_NODES
        };
    }

    window.DKMascotBuilder = {
        buildDanishMascot,
        REQUIRED_RIG_NODES,
        srgbColor
    };
})();
