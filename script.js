document.addEventListener('DOMContentLoaded', () => {
    // Prevent browser from restoring previous scroll position downwards on refresh
    if ('scrollRestoration' in history) {
        history.scrollRestoration = 'manual';
    }
    window.scrollTo(0, 0);

    const blackholeBg = document.getElementById('blackhole-bg');
    const blackholeCanvas = document.getElementById('blackhole-canvas');
    const glassPanel = document.getElementById('main-panel');
    let zoomFinished = false;

    const startReveal = () => {
        // Clear loader overlay
        const loader = document.getElementById('boot-loader');
        if (loader) loader.classList.add('hidden');

        // Dramatic delay before the reveal starts
        setTimeout(() => {
            blackholeCanvas.classList.add('loaded');

            if (glassPanel) {
                glassPanel.classList.add('show');
            }

            // Unlock hover diagrams after the black hole fades in (2s transition + buffer)
            setTimeout(() => { zoomFinished = true; }, 3000);
        }, 1000);
    };

    // Listen for the black hole WebGL renderer to signal readiness
    window.addEventListener('blackhole-ready', () => {
        startReveal();
    });

    // Safety fallback — if the black hole takes too long, reveal anyway
    setTimeout(() => {
        if (!blackholeCanvas.classList.contains('loaded')) {
            startReveal();
        }
    }, 8000);

    // --- CINEMATIC SCROLL LOGIC ---

    // Smooth camera tracking parameters
    let targetYaw = 0;
    let currentYaw = 0;
    let targetTilt = 0; // Center default
    let currentTilt = 0;

    let targetZoomProgress = 0;
    let scrollZoomProgress = 0;
    let isLoopRunning = true;
    let pendingApodScroll = false;

    const logoGroup = document.querySelector('.logo-group');
    const scrollArrow = document.getElementById('scroll-arrow');
    const mainSidebar = document.getElementById('main-sidebar');
    const zenModeBtn = document.getElementById('zen-mode-btn');
    const mainHeader = document.getElementById('main-header');

    const HEADER_SOLID_CLASSES = ['bg-black/40', 'backdrop-blur-xl', 'border-b', 'border-white/5', 'shadow-[0_4px_30px_rgba(0,0,0,0.5)]'];

    const showHeaderBg = () => {
        if (mainHeader) mainHeader.classList.add(...HEADER_SOLID_CLASSES);
    };
    const hideHeaderBg = () => {
        if (mainHeader) mainHeader.classList.remove(...HEADER_SOLID_CLASSES);
    };

    let baseOrientation = null;
    let isZenMode = false;
    let targetDiskTemp = 5000;
    let currentDiskTemp = 5000;
    let initialDiskTemp = 5000;

    let targetStarGain = 1.0;
    let currentStarGain = 1.0;
    let initialStarGain = 1.0;

    let targetGalaxyGain = 1.0;
    let currentGalaxyGain = 1.0;
    let initialGalaxyGain = 1.0;

    let targetTurbulence = 1.0;
    let currentTurbulence = 1.0;
    let initialTurbulence = 1.0;

    let targetBloom = 0.7;
    let currentBloom = 0.7;
    let initialBloom = 0.7;

    let targetResScale = 1.0;
    let initialResScale = 1.0;

    let targetZenDistOffset = 0;
    let currentZenDistOffset = 0;

    window.addEventListener('mousemove', (e) => {
        // Map cursor position to -1 -> +1
        const x = (e.clientX / window.innerWidth) * 2 - 1;
        const y = (e.clientY / window.innerHeight) * 2 - 1;

        // 10 degree limits for mouse movement (dampened)
        const MAX_ANGLE = 15 * Math.PI / 180;

        // Horizontal cursor controls rotation along UP axis (Yaw)
        targetYaw = x * MAX_ANGLE;

        // Vertical cursor controls rotation along camera Z axis (Roll/Tilt)
        // Inverted mapping based on user feedback
        targetTilt = -y * MAX_ANGLE;

        if (logoGroup && targetZoomProgress === 0) {
            // Apply extremely subtle parallax movement bounding to mouse direction for the title
            logoGroup.style.transform = `translate(${x * 5}px, ${y * 5}px)`;
        }
    });

    const startLoop = () => {
        if (!isLoopRunning) {
            isLoopRunning = true;
            cinematicLoop();
        }
    };

    const triggerDive = () => {
        if (targetZoomProgress === 1) return;
        targetZoomProgress = 1;

        // Show sidebar when dive starts
        if (mainSidebar) mainSidebar.classList.add('visible');

        // Fade in header background
        showHeaderBg();

        // Block scrolling during cinematic
        document.body.style.overflow = 'hidden';
        startLoop();
    };

    const triggerSurface = () => {
        if (targetZoomProgress === 0) return;
        targetZoomProgress = 0;

        // Hide sidebar when surfacing
        if (mainSidebar) mainSidebar.classList.remove('visible');

        // Remove header background — back to transparent on hero
        hideHeaderBg();

        // Block scrolling during cinematic
        document.body.style.overflow = 'hidden';

        // Restore pointer events immediately so the black hole is interactive again
        if (blackholeBg) blackholeBg.style.pointerEvents = 'auto';
        startLoop();
    };

    if (scrollArrow) {
        scrollArrow.addEventListener('click', () => {
            triggerDive();
            pendingApodScroll = true;
        });
    }

    // Scroll down triggers dive; scroll up at top triggers surface
    window.addEventListener('wheel', (e) => {
        if (isZenMode) return; // Disable scrolling in Zen Mode

        if (e.deltaY > 0 && window.scrollY <= 0 && targetZoomProgress === 0) {
            triggerDive();
            pendingApodScroll = true;
        } else if (e.deltaY < 0 && window.scrollY <= 0 && targetZoomProgress === 1) {
            triggerSurface();
        }
    });

    // Touch & Device Orientation support for mobile devices
    let touchStartY = 0;
    let deviceOrientationRequested = false;

    const handleOrientation = (e) => {
        if (e.gamma === null || e.beta === null) return;

        let gamma = e.gamma; // left/right tilt [-90, 90]
        let beta = e.beta;   // front/back tilt [-180, 180]

        // Map to -1 to 1 range (assuming 60deg is a neutral holding angle for beta)
        const x = Math.max(-1, Math.min(1, gamma / 45));
        const y = Math.max(-1, Math.min(1, (beta - 60) / 30));

        const MAX_ANGLE = 10 * Math.PI / 180;
        targetYaw = x * MAX_ANGLE;
        targetTilt = -y * MAX_ANGLE;

        if (logoGroup && targetZoomProgress === 0) {
            logoGroup.style.transform = `translate(${x * 5}px, ${y * 5}px)`;
        }
    };

    window.addEventListener('touchstart', (e) => {
        touchStartY = e.touches[0].clientY;

        // Request orientation permission on first touch interaction (required for iOS 13+)
        if (!deviceOrientationRequested) {
            deviceOrientationRequested = true;
            if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
                DeviceOrientationEvent.requestPermission()
                    .then(response => {
                        if (response === 'granted') {
                            window.addEventListener('deviceorientation', handleOrientation);
                        }
                    })
                    .catch(console.error);
            } else {
                window.addEventListener('deviceorientation', handleOrientation);
            }
        }
    });

    window.addEventListener('touchmove', (e) => {
        if (isZenMode) return; // Disable scrolling in Zen Mode

        if (e.touches.length === 0) return;
        const touchEndY = e.touches[0].clientY;
        const deltaY = touchStartY - touchEndY;

        if (deltaY > 20 && window.scrollY <= 0 && targetZoomProgress === 0) {
            triggerDive();
            pendingApodScroll = true;
        } else if (deltaY < -20 && window.scrollY <= 0 && targetZoomProgress === 1) {
            triggerSurface();
        }
    });

    // Zen Mode toggle
    if (zenModeBtn) {
        zenModeBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // Prevent immediate exit

            // Automatically scroll to top and ensure camera is surfaced
            window.scrollTo({ top: 0, behavior: 'smooth' });
            triggerSurface();

            isZenMode = true;
            targetDiskTemp = 25000;
            targetStarGain = 0;
            targetGalaxyGain = 0;
            targetTurbulence = 0.1;
            targetBloom = 0.01;
            targetResScale = 2.0; // Max out resolution scale (less pixelation)
            targetZenDistOffset = 15.0; // Zoom out significantly
            document.body.classList.add('zen-active');

            // Capture current states as starting points
            const { shader } = getWebGLGlobals();
            if (shader && shader.parameters) {
                initialDiskTemp = shader.parameters.disk_temperature || 5000;
                currentDiskTemp = initialDiskTemp;

                if (shader.parameters.look) {
                    initialStarGain = shader.parameters.look.star_gain !== undefined ? shader.parameters.look.star_gain : 1.0;
                    currentStarGain = initialStarGain;

                    initialGalaxyGain = shader.parameters.look.galaxy_gain !== undefined ? shader.parameters.look.galaxy_gain : 1.0;
                    currentGalaxyGain = initialGalaxyGain;
                }

                if (shader.parameters.grmhd) {
                    initialTurbulence = shader.parameters.grmhd.turbulence_amp !== undefined ? shader.parameters.grmhd.turbulence_amp : 1.0;
                    currentTurbulence = initialTurbulence;
                }

                if (shader.parameters.bloom) {
                    initialBloom = shader.parameters.bloom.strength !== undefined ? shader.parameters.bloom.strength : 0.7;
                    currentBloom = initialBloom;
                }

                initialResScale = shader.parameters.resolution_scale !== undefined ? shader.parameters.resolution_scale : 1.0;

                // Instantly apply high resolution in Zen Mode
                if (shader.parameters.resolution_scale !== targetResScale) {
                    shader.parameters.resolution_scale = targetResScale;
                    window.dispatchEvent(new Event('resize'));
                }
            }
        });
    }

    // Exit Zen Mode on any click
    window.addEventListener('click', () => {
        if (isZenMode) {
            isZenMode = false;
            targetDiskTemp = initialDiskTemp;
            targetStarGain = initialStarGain;
            targetGalaxyGain = initialGalaxyGain;
            targetTurbulence = initialTurbulence;
            targetBloom = initialBloom;
            targetZenDistOffset = 0;
            document.body.classList.remove('zen-active');

            // Instantly restore resolution
            const { shader } = getWebGLGlobals();
            if (shader && shader.parameters && shader.parameters.resolution_scale !== initialResScale) {
                shader.parameters.resolution_scale = initialResScale;
                window.dispatchEvent(new Event('resize'));
            }

            // If they entered Zen Mode from the content section, 
            // triggerSurface locked the scroll. Unlock it if we are at the top.
            if (targetZoomProgress === 0 && window.scrollY === 0) {
                // Actually, let normal scroll handler take over, but ensure overflow is cleared
                document.body.style.overflow = '';
            }
        }
    });

    // Helper to ensure we have access to the WebGL internals
    const getWebGLGlobals = () => {
        return {
            shader: window.shader || null,
            updateCamera: window.updateCamera || null,
            camera: window.camera || null,
            observer: window.observer || null,
            THREE: window.THREE || null,
            scene: window.scene || null
        };
    };

    const cinematicLoop = () => {
        if (!isLoopRunning) return;

        if (targetZoomProgress > scrollZoomProgress) {
            scrollZoomProgress += 0.015;
            if (scrollZoomProgress > 1) scrollZoomProgress = 1;
        } else if (targetZoomProgress < scrollZoomProgress) {
            scrollZoomProgress -= 0.015;
            if (scrollZoomProgress < 0) scrollZoomProgress = 0;
        }

        // Keep completely opaque during the start, aggressively fade out in the last 15% (0.85 -> 1.0)
        // This makes the fade out slower / end later
        let viewOpacity = 1.0;
        if (scrollZoomProgress >= 0.85) {
            viewOpacity = 1.0 - ((scrollZoomProgress - 0.85) / 0.15);
        }

        if (blackholeBg) {
            blackholeBg.style.opacity = Math.max(0, viewOpacity);
            blackholeBg.style.pointerEvents = viewOpacity < 0.1 ? 'none' : 'auto';
        }

        // Apply damping for padded, smooth movement towards cursor
        // If in Zen mode, dampen towards 0 instead of cursor
        const actualTargetYaw = isZenMode ? 0 : targetYaw;
        const actualTargetTilt = isZenMode ? 0 : targetTilt;

        currentYaw += (actualTargetYaw - currentYaw) * 0.05;
        currentTilt += (actualTargetTilt - currentTilt) * 0.05;

        // Zen Mode Parameter Ramping: Majestic entrance (~20s), Snappy exit (~2s)
        const rampSpeed = isZenMode ? 0.0015 : 0.02;

        if (Math.abs(currentDiskTemp - targetDiskTemp) > 1) {
            currentDiskTemp += (targetDiskTemp - currentDiskTemp) * rampSpeed;
        }

        if (Math.abs(currentStarGain - targetStarGain) > 0.001) {
            currentStarGain += (targetStarGain - currentStarGain) * rampSpeed * 3;
        }

        if (Math.abs(currentGalaxyGain - targetGalaxyGain) > 0.001) {
            currentGalaxyGain += (targetGalaxyGain - currentGalaxyGain) * rampSpeed * 3;
        }

        if (Math.abs(currentTurbulence - targetTurbulence) > 0.001) {
            currentTurbulence += (targetTurbulence - currentTurbulence) * rampSpeed * 3;
        }

        if (Math.abs(currentBloom - targetBloom) > 0.001) {
            currentBloom += (targetBloom - currentBloom) * rampSpeed * 3;
        }

        if (Math.abs(currentZenDistOffset - targetZenDistOffset) > 0.01) {
            currentZenDistOffset += (targetZenDistOffset - currentZenDistOffset) * rampSpeed;
        }

        const { shader, updateCamera, camera, observer, THREE, scene } = getWebGLGlobals();

        if (shader && observer && THREE && typeof updateCamera === 'function') {
            updateCamera();

            // Save baseline on first frame
            if (!baseOrientation) {
                baseOrientation = new THREE.Matrix3().copy(observer.orientation);
            }

            // Explicitly map camera bounds back to origin
            if (window.cameraPan) {
                window.cameraPan.x = 0;
                window.cameraPan.y = 0;
            }

            if (camera) {
                // Extreme FOV shift from 45 -> 170
                camera.fov = 45 + (125 * scrollZoomProgress);
                camera.updateProjectionMatrix();
            }

            if (shader.parameters) {
                const startDist = 20.0;
                const endDist = 0.5; // Made camera go further in (was 1.5)
                const baseDist = startDist - (scrollZoomProgress * (startDist - endDist));

                // Apply Zen Mode Zoom Out (Offset)
                shader.parameters.observer.distance = baseDist + currentZenDistOffset;

                // Apply Zen Mode Temperature (Fixed parameter path)
                shader.parameters.disk_temperature = currentDiskTemp;

                // Apply Zen Mode Star & Galaxy Gain (Fixed parameter path)
                if (shader.parameters.look) {
                    shader.parameters.look.star_gain = currentStarGain;
                    shader.parameters.look.galaxy_gain = currentGalaxyGain;
                }

                // Apply Zen Mode Turbulence & Bloom
                if (shader.parameters.grmhd) {
                    shader.parameters.grmhd.turbulence_amp = currentTurbulence;
                }
                if (shader.parameters.bloom) {
                    shader.parameters.bloom.strength = currentBloom;
                }
            }

            // Dynamic Tilt (Roll) based on mouse cursor
            const tiltMatrix = new THREE.Matrix3();
            tiltMatrix.set(
                Math.cos(currentTilt), -Math.sin(currentTilt), 0,
                Math.sin(currentTilt), Math.cos(currentTilt), 0,
                0, 0, 1
            );

            // Mouse rotation on local vertical axis (Yaw)
            const yawMatrix = new THREE.Matrix3();
            yawMatrix.set(
                Math.cos(currentYaw), 0, Math.sin(currentYaw),
                0, 1, 0,
                -Math.sin(currentYaw), 0, Math.cos(currentYaw)
            );

            // Apply tilt then yaw to the baseline orientation to prevent cumulative drift
            observer.orientation.copy(baseOrientation).multiply(tiltMatrix).multiply(yawMatrix);
            shader.needsUpdate = true;
        }

        if (scrollZoomProgress === 1 && targetZoomProgress === 1) {
            // Unlock scroll after dive finishes
            if (!isZenMode) {
                document.body.style.overflow = 'auto';
                if (pendingApodScroll) {
                    pendingApodScroll = false;
                    const apodSection = document.getElementById('apod-section');
                    if (apodSection) {
                        apodSection.scrollIntoView({ behavior: 'smooth' });
                    }
                }
                isLoopRunning = false;
                return;
            }
        }

        window.requestAnimationFrame(cinematicLoop);
    };
    cinematicLoop();

    // --- SETTINGS MENU LOGIC ---
    const settingsBtn = document.getElementById('settings-btn');
    const settingsPopup = document.getElementById('settings-popup');
    const closeSettingsBtn = document.getElementById('close-settings');
    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    const themeKnob = document.getElementById('theme-knob');
    const themeStatus = document.getElementById('theme-status');
    const lightLabel = document.getElementById('light-label');
    const darkLabel = document.getElementById('dark-label');

    const settingsBackdrop = document.getElementById('settings-backdrop');

    let isSettingsOpen = false;
    let isLightMode = false;

    const openSettings = (e) => {
        e.stopPropagation();
        isSettingsOpen = true;
        settingsPopup.classList.add('open');
        if (settingsBackdrop) settingsBackdrop.classList.add('active');
    };

    const closeSettingsMenu = () => {
        isSettingsOpen = false;
        settingsPopup.classList.remove('open');
        if (settingsBackdrop) settingsBackdrop.classList.remove('active');
    };

    if (settingsBtn) {
        settingsBtn.addEventListener('click', openSettings);
    }

    if (closeSettingsBtn) {
        closeSettingsBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeSettingsMenu();
        });
    }

    // Close when clicking outside or on backdrop
    document.addEventListener('click', (e) => {
        if (isSettingsOpen && settingsPopup && !settingsPopup.contains(e.target)) {
            closeSettingsMenu();
        }
    });
    if (settingsBackdrop) {
        settingsBackdrop.addEventListener('click', closeSettingsMenu);
    }

    // Industrial toggle for dark/light mode
    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            
            isLightMode = !isLightMode;

            if (isLightMode) {
                document.documentElement.classList.add('light-mode');
                if (themeStatus) themeStatus.textContent = '[ ACTIVE: LIGHT ]';
                // Knob slides left (light mode position)
                if (themeKnob) {
                    themeKnob.classList.remove('translate-x-7');
                    themeKnob.classList.add('translate-x-0');
                }
                if (lightLabel) lightLabel.classList.remove('opacity-40');
                if (darkLabel) darkLabel.classList.add('opacity-40');
            } else {
                document.documentElement.classList.remove('light-mode');
                if (themeStatus) themeStatus.textContent = '[ ACTIVE: DARK ]';
                // Knob slides right (dark mode position)
                if (themeKnob) {
                    themeKnob.classList.add('translate-x-7');
                    themeKnob.classList.remove('translate-x-0');
                }
                if (lightLabel) lightLabel.classList.add('opacity-40');
                if (darkLabel) darkLabel.classList.remove('opacity-40');
            }
        });
    }

    // --- AUDIO FEEDBACK BATTERY BAR ---
    const volumeBar = document.getElementById('volume-bar');
    const volumeReadout = document.getElementById('volume-readout');
    const TOTAL_SEGS = 42;
    let currentVolume = 29; // default ≈ 70%

    const buildVolumeBar = () => {
        if (!volumeBar) return;
        volumeBar.innerHTML = '';
        for (let i = 0; i < TOTAL_SEGS; i++) {
            const seg = document.createElement('div');
            const isLit = i < currentVolume;
            // Uniform height, explicit thin width, small gap handled by parent flex gap
            seg.style.cssText = 'width:4px;height:22px;flex-shrink:0;transition:background 0.08s,box-shadow 0.08s;cursor:pointer;';
            seg.className = isLit
                ? 'bg-cyan-400 shadow-[0_0_5px_rgba(0,242,255,0.8)]'
                : 'bg-cyan-900/40 border border-cyan-900/30';
            seg.dataset.index = i;
            volumeBar.appendChild(seg);
        }
    };

    const updateVolume = (val) => {
        currentVolume = Math.max(0, Math.min(TOTAL_SEGS, val));
        const pct = Math.round((currentVolume / TOTAL_SEGS) * 100).toString().padStart(3, '0');
        if (volumeReadout) {
            volumeReadout.textContent = currentVolume === 0 ? 'VOL: MUTE' : `VOL: ${pct}%`;
        }
        buildVolumeBar();
    };

    const calculateVolumeFromEvent = (e) => {
        const rect = volumeBar.getBoundingClientRect();
        const x = e.clientX - rect.left;
        // If x is negative or very small, set to 0. If beyond rect, set to TOTAL_SEGS.
        if (x < 2) return 0;
        return Math.ceil((x / rect.width) * TOTAL_SEGS);
    };

    if (volumeBar) {
        volumeBar.addEventListener('click', (e) => {
            e.stopPropagation(); // prevent dropdown closing
            updateVolume(calculateVolumeFromEvent(e));
        });
        let isDragging = false;
        volumeBar.addEventListener('mousedown', (e) => {
            e.stopPropagation();
            isDragging = true;
            updateVolume(calculateVolumeFromEvent(e));
        });
        window.addEventListener('mouseup', () => { isDragging = false; });
        window.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            updateVolume(calculateVolumeFromEvent(e));
        });
    }
    buildVolumeBar();
});
