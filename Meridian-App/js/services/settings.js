window.FS.settings = {
    initAudioEngine: function() {
        if (window.flowAudio) {
            window.flowAudio.init();
            
            // Sync values
            window.flowAudio.isTypewriterEnabled = window.FS.dom.chkTypewriter.checked;
            window.flowAudio.isAmbientEnabled = window.FS.dom.chkAmbient.checked;
            window.flowAudio.ambientProfile = window.FS.dom.selectAmbientType.value;
            window.flowAudio.typewriterProfile = window.FS.dom.selectTypewriterProfile.value;
            window.flowAudio.setTypewriterVolume(parseInt(window.FS.dom.rangeVolTypewriter.value));
            window.flowAudio.setAmbientVolume(parseInt(window.FS.dom.rangeVolAmbient.value));
            window.flowAudio.isBellEnabled = window.FS.dom.chkTypewriterBell.checked;
        }
    },

    saveAppSettings: function() {
        const config = {
            typewriterVolume: window.FS.dom.rangeVolTypewriter.value,
            ambientVolume: window.FS.dom.rangeVolAmbient.value,
            typewriterProfile: window.FS.dom.selectTypewriterProfile.value,
            playBell: window.FS.dom.chkTypewriterBell.checked,
            theme: window.FS.state.currentTheme,
            lineSpacing: document.getElementById('line-spacing-select').value,
            zoom: document.getElementById('zoom-select').value,
            spellcheck: document.getElementById('chk-spellcheck').checked,
            typewriterScroll: document.body.classList.contains('typewriter-scroll'),
            showDailyGoalWidget: window.FS.dom.chkShowDailyGoal.checked,
            dailyGoal: parseInt(window.FS.dom.inputDailyGoal.value) || 500
        };

        localStorage.setItem('flowstate_config', JSON.stringify(config));
    },

    loadAppSettings: function() {
        const raw = localStorage.getItem('flowstate_config');
        if (raw) {
            try {
                const config = JSON.parse(raw);
                
                window.FS.dom.rangeVolTypewriter.value = config.typewriterVolume || 75;
                window.FS.dom.valVolTypewriter.innerText = `${window.FS.dom.rangeVolTypewriter.value}%`;
                
                window.FS.dom.rangeVolAmbient.value = config.ambientVolume || 40;
                window.FS.dom.valVolAmbient.innerText = `${window.FS.dom.rangeVolAmbient.value}%`;
                
                window.FS.dom.selectTypewriterProfile.value = config.typewriterProfile || 'mechanical';
                window.FS.dom.chkTypewriterBell.checked = config.playBell !== undefined ? config.playBell : true;
                
                window.FS.dom.chkShowDailyGoal.checked = config.showDailyGoalWidget !== undefined ? config.showDailyGoalWidget : true;
                window.FS.dom.inputDailyGoal.value = config.dailyGoal !== undefined ? config.dailyGoal : 500;
                
                document.getElementById('line-spacing-select').value = config.lineSpacing || '1.6';
                document.getElementById('zoom-select').value = config.zoom || '1';
                document.getElementById('chk-spellcheck').checked = !!config.spellcheck;
                window.FS.settings.setTypewriterScroll(!!config.typewriterScroll);

                // Older versions only stored a dark mode switch.
                window.FS.ui.applyTheme(config.theme || (config.darkMode === false ? 'light' : 'dark'));

                if (window.FS.editor && window.FS.editor.updateDailyGoalWidget) {
                    window.FS.editor.updateDailyGoalWidget();
                }
            } catch(e) {
                console.error("Could not parse config cache: ", e);
            }
        } else {
            window.FS.ui.applyTheme(matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
            window.FS.editor.updateDailyGoalWidget();
        }
        window.FS.settings.applyEditorPrefs();
    },

    applyEditorPrefs: function() {
        const root = document.documentElement.style;
        root.setProperty('--editor-line', document.getElementById('line-spacing-select').value);
        root.setProperty('--editor-zoom', document.getElementById('zoom-select').value);
        window.FS.dom.editorTextarea.spellcheck = document.getElementById('chk-spellcheck').checked;
    },

    setTypewriterScroll: function(on) {
        document.body.classList.toggle('typewriter-scroll', on);
        document.getElementById('btn-typewriter-scroll').setAttribute('aria-pressed', String(on));
    },

    updateEditorSoundButtons: function() {
        if (window.FS.dom.chkTypewriter.checked) {
            window.FS.dom.btnEditorSoundToggle.classList.add('active');
        } else {
            window.FS.dom.btnEditorSoundToggle.classList.remove('active');
        }
        
        if (window.FS.dom.chkAmbient.checked) {
            window.FS.dom.btnEditorAmbientToggle.classList.add('active');
        } else {
            window.FS.dom.btnEditorAmbientToggle.classList.remove('active');
        }
    },

    initSettingsUI: function() {
        window.FS.dom.chkTypewriter.addEventListener('change', (e) => {
            window.FS.settings.initAudioEngine();
            window.flowAudio.isTypewriterEnabled = e.target.checked;
            
            if (e.target.checked) {
                window.FS.dom.typewriterNoiseSettings.classList.remove('hidden');
            } else {
                window.FS.dom.typewriterNoiseSettings.classList.add('hidden');
            }
            
            window.FS.settings.updateEditorSoundButtons();
        });

        window.FS.dom.chkAmbient.addEventListener('change', (e) => {
            window.FS.settings.initAudioEngine();
            window.flowAudio.isAmbientEnabled = e.target.checked;
            
            if (e.target.checked) {
                window.FS.dom.ambientNoiseSettings.classList.remove('hidden');
                window.flowAudio.startAmbient();
            } else {
                window.FS.dom.ambientNoiseSettings.classList.add('hidden');
                window.flowAudio.stopAmbient();
            }
            window.FS.settings.updateEditorSoundButtons();
        });

        if (window.FS.dom.btnEditorSoundToggle) {
            window.FS.dom.btnEditorSoundToggle.addEventListener('click', () => {
                window.FS.dom.chkTypewriter.checked = !window.FS.dom.chkTypewriter.checked;
                window.FS.dom.chkTypewriter.dispatchEvent(new Event('change'));
            });
        }

        if (window.FS.dom.btnEditorAmbientToggle) {
            window.FS.dom.btnEditorAmbientToggle.addEventListener('click', () => {
                window.FS.dom.chkAmbient.checked = !window.FS.dom.chkAmbient.checked;
                window.FS.dom.chkAmbient.dispatchEvent(new Event('change'));
            });
        }

        window.FS.dom.selectAmbientType.addEventListener('change', (e) => {
            if (window.flowAudio) {
                window.flowAudio.ambientProfile = e.target.value;
                if (window.FS.dom.chkAmbient.checked) {
                    window.flowAudio.startAmbient();
                }
            }
        });

        if (window.FS.dom.selectTypewriterProfile) {
            window.FS.dom.selectTypewriterProfile.addEventListener('change', (e) => {
                if (window.flowAudio) {
                    window.flowAudio.typewriterProfile = e.target.value;
                }
            });
        }

        window.FS.dom.rangeVolTypewriter.addEventListener('input', (e) => {
            window.FS.dom.valVolTypewriter.innerText = `${e.target.value}%`;
            if (window.flowAudio) window.flowAudio.setTypewriterVolume(parseInt(e.target.value));
        });

        window.FS.dom.rangeVolAmbient.addEventListener('input', (e) => {
            window.FS.dom.valVolAmbient.innerText = `${e.target.value}%`;
            if (window.flowAudio) window.flowAudio.setAmbientVolume(parseInt(e.target.value));
        });

        document.getElementById('theme-toggle').addEventListener('click', (e) => {
            const btn = e.target.closest('button');
            if (!btn) return;
            window.FS.ui.applyTheme(btn.dataset.theme);
            window.FS.settings.saveAppSettings();
        });
        ['zoom-select', 'chk-spellcheck'].forEach(id => {
            document.getElementById(id).addEventListener('change', () => {
                window.FS.settings.applyEditorPrefs();
                window.FS.settings.saveAppSettings();
            });
        });
        document.getElementById('btn-typewriter-scroll').addEventListener('click', () => {
            window.FS.settings.setTypewriterScroll(!document.body.classList.contains('typewriter-scroll'));
            window.FS.settings.saveAppSettings();
            window.FS.editor.centerCaret();
        });

        // Daily goal events
        if (window.FS.dom.chkShowDailyGoal) {
            window.FS.dom.chkShowDailyGoal.addEventListener('change', (e) => {
                if (window.FS.editor && window.FS.editor.updateDailyGoalWidget) {
                    window.FS.editor.updateDailyGoalWidget();
                }
                window.FS.settings.saveAppSettings();
            });
        }
        
        if (window.FS.dom.inputDailyGoal) {
            window.FS.dom.inputDailyGoal.addEventListener('input', (e) => {
                if (window.FS.editor && window.FS.editor.updateDailyGoalWidget) {
                    window.FS.editor.updateDailyGoalWidget();
                }
            });
            window.FS.dom.inputDailyGoal.addEventListener('change', (e) => {
                window.FS.settings.saveAppSettings();
            });
        }
    }
};
