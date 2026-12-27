window.FS.editor = window.FS.editor || {};

// Hardcore sessions must be able to burn the text, so they don't autosave.
window.FS.editor.autoSaveActiveDocument = function () {
    const { state, storage, dom, utils } = window.FS;
    window.FS.editor.syncFromManuscript();
    if (!state.activeDocId || (state.sessionActive && state.sessionMode === 'hardcore')) return;

    const content = dom.editorTextarea.innerHTML;
    const doc = storage.getDocument(state.activeDocId);
    if (!doc || doc.content === content) return;
    // Opening a document tidies its markup, which is not an edit. Text this editor
    // saved itself needs no such check.
    if (doc.content !== window.FS.editor._lastSaved && utils.normalizeContent(doc.content) === content) return;
    const words = utils.liveWordCount(dom.editorTextarea);
    storage.updateDocument(doc.id, { content, words });
    window.FS.editor._lastSaved = content;
    window.FS.sidebar.updateWordCount(doc.id, words);
};

// After typing in Manuscript view, this editor's copy of the document is out of
// date. It is hidden there, so it is refreshed only when something needs it.
window.FS.editor.syncFromManuscript = function () {
    const { editor, state, storage } = window.FS;
    const id = editor._staleDocId;
    if (!id) return;
    editor._staleDocId = null;
    const doc = id === state.activeDocId && storage.getDocument(id);
    if (doc) editor.loadContent(doc);
};

window.FS.editor.loadContent = function (doc) {
    const { state, dom, utils } = window.FS;
    window.FS.editor._staleDocId = null;
    window.FS.editor._lastSaved = null;
    const isNew = dom.editorTextarea.dataset.docId !== doc.id;
    dom.editorTextarea.innerHTML = utils.normalizeContent(doc.content);
    dom.editorTextarea.dataset.docId = doc.id;
    dom.editorTextarea.setAttribute('contenteditable', 'true');
    dom.inputSessionTitle.value = doc.title;
    state.lastRecordedWordCount = utils.liveWordCount(dom.editorTextarea);
    if (isNew) dom.editorScroll.scrollTop = 0;
    window.FS.editor.updateStatusBar();
};

window.FS.editor.showSessionSetup = function (show) {
    document.getElementById('session-settings-section').style.display = show ? '' : 'none';
    document.getElementById('btn-start-session').style.display = show ? '' : 'none';
};

window.FS.editor.updateStatusBar = function () {
    const { state, dom, storage, utils } = window.FS;
    const doc = state.activeDocId && storage.getDocument(state.activeDocId);
    const wordsEl = document.getElementById('editor-footer-words');
    const readEl = document.getElementById('status-reading');
    if (!doc) {
        wordsEl.textContent = '';
        readEl.textContent = '';
        return;
    }
    const words = window.FS.editor._staleDocId ? doc.words : utils.liveWordCount(dom.editorTextarea);
    const sel = window.getSelection();
    const picked = !sel.isCollapsed && dom.editorTextarea.contains(sel.anchorNode) ? sel.toString().trim() : '';
    const of = doc.target ? ` / ${doc.target.toLocaleString()}` : '';
    wordsEl.textContent = picked
        ? `${picked.split(/\s+/).length.toLocaleString()} of ${words.toLocaleString()} words selected`
        : of ? `${words.toLocaleString()}${of} words` : utils.plural(words, 'word');
    readEl.textContent = words >= 100 ? `${Math.ceil(words / 230)} min read` : '';
};

// Keep the line being written at a steady height, like paper in a typewriter.
window.FS.editor.centerCaret = function () {
    if (!document.body.classList.contains('typewriter-scroll')) return;
    const sel = window.getSelection();
    const box = window.FS.dom.editorScroll;
    if (!sel.rangeCount || !box.contains(sel.anchorNode)) return;
    let rect = sel.getRangeAt(0).getBoundingClientRect();
    if (!rect.height) {
        const el = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
        rect = el.getBoundingClientRect();
    }
    const view = box.getBoundingClientRect();
    box.scrollTop += rect.top - view.top - view.height * 0.42;
};

window.FS.editor.startSession = function () {
    if (!window.FS.state.activeDocId) {
        window.FS.ui.toast('Open a document first, then start a session.');
        return;
    }

    window.FS.editor.autoSaveActiveDocument();
    window.FS.settings.initAudioEngine();
    window.FS.find.close();
    window.FS.ui.toggleComposition(false);
    window.FS.ui.setMode('write');

    window.FS.state.sessionActive = true;
    window.FS.state.timeElapsed = 0;
    window.FS.state.averageWpm = 0;
    window.FS.state.sessionHistoryPoints = [];
    window.FS.state.lastTypedTime = Date.now();
    window.FS.state.lastKeystrokeTime = Date.now();

    const docs = window.FS.storage.getDocumentsFromStorage();
    const doc = docs.find(d => d.id === window.FS.state.activeDocId);

    window.FS.dom.editorTextarea.innerHTML = doc ? doc.content : '';
    window.FS.state.sessionText = window.FS.dom.editorTextarea.innerHTML;
    window.FS.state.sessionOriginalContent = window.FS.state.sessionText;
    window.FS.state.sessionStartWords = window.FS.utils.countWords(window.FS.state.sessionText);
    window.FS.state.wordsCount = 0;

    window.FS.dom.editorTextarea.className = 'rich-text-editor';

    window.FS.dom.inputSessionTitle.value = doc ? doc.title : 'Untitled';

    if (window.FS.state.sessionGoalType === 'time') {
        const activeTimeBtn = window.FS.dom.timePresets.querySelector('.preset-btn.active');
        const val = activeTimeBtn.getAttribute('data-value');
        let durationMin = 5;
        if (val === 'custom') {
            durationMin = parseInt(window.FS.dom.inputCustomTime.value) || 5;
        } else {
            durationMin = parseInt(val) || 5;
        }
        window.FS.state.timeTarget = durationMin * 60;
        window.FS.editor.updateTimerIndicator(window.FS.state.timeTarget);
    } else if (window.FS.state.sessionGoalType === 'words') {
        const activeWordsBtn = window.FS.dom.wordsPresets.querySelector('.preset-btn.active');
        const val = activeWordsBtn.getAttribute('data-value');
        if (val === 'custom') {
            window.FS.state.wordsTarget = parseInt(window.FS.dom.inputCustomWords.value) || 250;
        } else {
            window.FS.state.wordsTarget = parseInt(val) || 250;
        }
        window.FS.dom.indicatorTime.innerHTML = `<i data-lucide="target"></i> ${window.FS.state.wordsTarget} word goal`;
        window.FS.ui.icons();
    } else {
        window.FS.dom.indicatorTime.innerHTML = `<i data-lucide="infinity"></i> Endless`;
        window.FS.ui.icons();
    }

    window.FS.settings.updateEditorSoundButtons();
    window.FS.editor.updateLiveStats();

    window.FS.ui.switchView('main');
    document.body.classList.add('session-active');
    window.FS.editor.showSessionSetup(false);

    setTimeout(() => {
        window.FS.dom.editorTextarea.focus();
        window.FS.dom.editorScroll.scrollTop = window.FS.dom.editorScroll.scrollHeight;
        const sel = window.getSelection();
        sel.selectAllChildren(window.FS.dom.editorTextarea);
        sel.collapseToEnd();
    }, 400);

    if (window.flowAudio && window.flowAudio.isAmbientEnabled) {
        window.flowAudio.startAmbient();
    }
    
    window.FS.dom.btnAbandonSession.classList.remove('hidden');
    window.FS.dom.btnCompleteSession.classList.remove('hidden');
    window.FS.dom.btnEditorSoundToggle.classList.remove('hidden');
    window.FS.dom.btnEditorAmbientToggle.classList.remove('hidden');

    window.FS.editor.startSessionTimer();
    window.FS.editor.startFlowCheckingTimer();
};

window.FS.editor.startSessionTimer = function () {
    if (window.FS.state.sessionTimer) clearInterval(window.FS.state.sessionTimer);

    window.FS.state.sessionTimer = setInterval(() => {
        if (!window.FS.state.sessionActive) return;

        window.FS.state.timeElapsed++;

        if (window.FS.state.timeElapsed % 2 === 0) {
            const currentRollingWpm = window.FS.editor.calculateCurrentWpm();
            window.FS.state.sessionHistoryPoints.push({
                time: window.FS.state.timeElapsed,
                wpm: currentRollingWpm
            });
        }

        window.FS.editor.updateLiveStats();

        if (window.FS.state.sessionGoalType === 'time') {
            const timeRemaining = window.FS.state.timeTarget - window.FS.state.timeElapsed;
            window.FS.editor.updateTimerIndicator(timeRemaining);

            if (timeRemaining <= 0) {
                window.FS.editor.completeSession(true);
            }
        } else if (window.FS.state.sessionGoalType === 'words') {
            if (window.FS.state.wordsCount >= window.FS.state.wordsTarget) {
                window.FS.editor.completeSession(true);
            }
        }
    }, 1000);
};

window.FS.editor.updateTimerIndicator = function (secondsLeft) {
    if (secondsLeft < 0) secondsLeft = 0;
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    window.FS.dom.indicatorTime.innerHTML = `<i data-lucide="timer"></i> ${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    window.FS.ui.icons();
};

window.FS.editor.completeSession = function (isCompletedSuccess = true) {
    window.FS.state.sessionActive = false;
    document.body.classList.remove('session-active');
    window.FS.editor.clearDangerAlerts();
    window.FS.editor.stopSessionTimers();
    window.FS.dom.btnAbandonSession.classList.add('hidden');
    window.FS.dom.btnCompleteSession.classList.add('hidden');
    window.FS.dom.btnEditorSoundToggle.classList.add('hidden');
    window.FS.dom.btnEditorAmbientToggle.classList.add('hidden');

    if (isCompletedSuccess) {
        window.FS.editor.syncFromManuscript();
        window.FS.state.sessionText = window.FS.dom.editorTextarea.innerHTML;

        if (window.FS.state.activeDocId) {
            let docs = window.FS.storage.getDocumentsFromStorage();
            let idx = docs.findIndex(d => d.id === window.FS.state.activeDocId);
            if (idx !== -1) {
                docs[idx].content = window.FS.state.sessionText;
                docs[idx].words = window.FS.utils.countWords(window.FS.state.sessionText);
                docs[idx].modifiedAt = Date.now();
                window.FS.storage.saveDocuments(docs);
            }
        }

        window.FS.editor.showSessionResults(true);
    } else {
        // Standard and nudge sessions autosave as you go; giving up rolls that back.
        const content = window.FS.state.sessionOriginalContent;
        const doc = window.FS.storage.updateDocument(window.FS.state.activeDocId, {
            content, words: window.FS.utils.countWords(content)
        });
        if (doc) window.FS.editor.loadContent(doc);

        if (window.flowAudio) window.flowAudio.stopAmbient();
        window.FS.ui.switchView('main');
        window.FS.editor.showSessionSetup(true);
    }

    window.FS.sidebar.renderSidebarTree();
    window.FS.inspector.refresh();
};

window.FS.editor.stopSessionTimers = function () {
    if (window.FS.state.sessionTimer) clearInterval(window.FS.state.sessionTimer);
    if (window.FS.state.flowStateTimer) clearInterval(window.FS.state.flowStateTimer);
    if (window.FS.state.hardcoreTimerInstance) clearInterval(window.FS.state.hardcoreTimerInstance);

    window.FS.state.sessionTimer = null;
    window.FS.state.flowStateTimer = null;
    window.FS.state.hardcoreTimerInstance = null;

    document.body.classList.remove('body-focus-active');
};

window.FS.editor.showSessionResults = function (isSuccess) {
    if (window.flowAudio) {
        window.flowAudio.stopAmbient();
    }

    window.FS.state.wordsCount = isSuccess
        ? Math.max(0, window.FS.utils.countWords(window.FS.state.sessionText) - window.FS.state.sessionStartWords) : 0;
    window.FS.state.averageWpm = window.FS.state.timeElapsed > 0 ? Math.round((window.FS.state.wordsCount / window.FS.state.timeElapsed) * 60) : 0;

    window.FS.dom.resHeaderBox.className = 'results-header';
    if (isSuccess) {
        window.FS.dom.resHeaderBox.querySelector('.status-badge').className = 'status-badge success';
        window.FS.dom.resHeaderBox.querySelector('.status-badge').innerHTML = `<i data-lucide="award"></i> Saved`;
        window.FS.dom.resTitle.innerText = 'Session complete';
        window.FS.dom.resMotivation.innerText = 'Your words are saved in the document.';

        document.getElementById('results-preview-box').classList.remove('hidden');
        window.FS.dom.resultsPreviewText.innerHTML = window.FS.state.sessionText || "(Blank Session)";

        window.FS.dom.btnCopyResult.removeAttribute('disabled');
        window.FS.dom.btnExport.removeAttribute('disabled');
    } else {
        window.FS.dom.resHeaderBox.querySelector('.status-badge').className = 'status-badge failed';
        window.FS.dom.resHeaderBox.querySelector('.status-badge').innerHTML = `<i data-lucide="flame"></i> Hardcore`;
        window.FS.dom.resTitle.innerText = 'Text burned';
        window.FS.dom.resMotivation.innerText = 'You stopped typing for too long. The document is back to how it was before the session.';

        document.getElementById('results-preview-box').classList.add('hidden');
        window.FS.dom.resultsPreviewText.innerText = '';

        window.FS.dom.btnCopyResult.setAttribute('disabled', 'true');
        window.FS.dom.btnExport.setAttribute('disabled', 'true');
    }
    window.FS.ui.icons();

    const durationMinVal = Math.floor(window.FS.state.timeElapsed / 60);
    const durationSecVal = window.FS.state.timeElapsed % 60;
    const durationStr = durationMinVal > 0 ? `${durationMinVal}m ${durationSecVal}s` : `${durationSecVal}s`;

    window.FS.dom.resStatWords.innerText = window.FS.state.wordsCount;
    window.FS.dom.resStatWpm.innerText = window.FS.state.averageWpm;
    window.FS.dom.resStatTime.innerText = durationStr;

    let goalProgressPercent = 100;
    if (isSuccess) {
        if (window.FS.state.sessionGoalType === 'time') {
            goalProgressPercent = window.FS.state.timeTarget > 0 ? Math.min(Math.round((window.FS.state.timeElapsed / window.FS.state.timeTarget) * 100), 100) : 100;
        } else if (window.FS.state.sessionGoalType === 'words') {
            goalProgressPercent = window.FS.state.wordsTarget > 0 ? Math.min(Math.round((window.FS.state.wordsCount / window.FS.state.wordsTarget) * 100), 100) : 100;
        }
    } else {
        goalProgressPercent = 0;
    }
    window.FS.dom.resStatGoal.innerText = `${goalProgressPercent}%`;

    window.FS.editor.renderVelocityGraph();
    window.FS.ui.switchView('results');
};

window.FS.editor.updateToolbarState = function() {
    window.FS.dom.toolbarBtns.forEach(btn => {
        const command = btn.getAttribute('data-command');
        const value = btn.getAttribute('data-value');
        if (command) {
            try {
                let isActive = false;
                if (command === 'formatBlock') {
                    const currentBlock = document.queryCommandValue(command);
                    isActive = currentBlock && currentBlock.toUpperCase() === value.toUpperCase();
                } else {
                    isActive = document.queryCommandState(command);
                }
                if (isActive) {
                    btn.classList.add('active');
                } else {
                    btn.classList.remove('active');
                }
            } catch (e) {
                // Ignore unsupported commands
            }
        }
    });
    const block = (document.queryCommandValue('formatBlock') || 'p').toUpperCase();
    const format = document.getElementById('text-format-select');
    if (window.FS.formats.active) format.value = window.FS.formats.currentElement();
    else format.value = /^H[1-5]$/.test(block) ? block : 'P';
};

window.FS.editor.initColorMenus = function() {
    const textColorBtn = document.getElementById('btn-text-color');
    const textColorMenu = document.getElementById('text-color-menu');
    const highlightBtn = document.getElementById('btn-text-highlight');
    const highlightMenu = document.getElementById('highlight-menu');
    
    if (textColorBtn && textColorMenu) {
        textColorBtn.addEventListener('click', (e) => {
            e.preventDefault();
            textColorMenu.classList.toggle('active');
            if (highlightMenu) highlightMenu.classList.remove('active');
        });
    }
    
    if (highlightBtn && highlightMenu) {
        highlightBtn.addEventListener('click', (e) => {
            e.preventDefault();
            highlightMenu.classList.toggle('active');
            if (textColorMenu) textColorMenu.classList.remove('active');
        });
    }

    document.addEventListener('click', (e) => {
        if (!e.target.closest('#text-color-dropdown-container') && textColorMenu) {
            textColorMenu.classList.remove('active');
        }
        if (!e.target.closest('#highlighter-dropdown-container') && highlightMenu) {
            highlightMenu.classList.remove('active');
        }
    });

    document.querySelectorAll('.color-cell').forEach(cell => {
        cell.addEventListener('mousedown', (e) => e.preventDefault());
        cell.addEventListener('click', (e) => {
            const color = cell.getAttribute('data-color');
            const isHighlight = cell.closest('#highlight-menu');
            
            if (isHighlight) {
                document.execCommand('hiliteColor', false, color);
                document.execCommand('backColor', false, color);
                const ind = document.getElementById('text-highlight-indicator');
                if (ind) ind.style.backgroundColor = color;
                if (highlightMenu) highlightMenu.classList.remove('active');
            } else {
                document.execCommand('foreColor', false, color);
                const ind = document.getElementById('text-color-indicator');
                if (ind) ind.style.backgroundColor = color;
                if (textColorMenu) textColorMenu.classList.remove('active');
            }
            window.FS.dom.editorTextarea.focus();
        });
    });

    const clearTextColorBtn = document.getElementById('btn-text-color-default');
    if (clearTextColorBtn) {
        clearTextColorBtn.addEventListener('mousedown', (e) => e.preventDefault());
        clearTextColorBtn.addEventListener('click', () => {
            document.execCommand('foreColor', false, '');
            document.execCommand('removeFormat', false, 'foreColor');
            const ind = document.getElementById('text-color-indicator');
            if (ind) ind.style.backgroundColor = 'transparent';
            if (textColorMenu) textColorMenu.classList.remove('active');
        });
    }

    const clearHighlightBtn = document.getElementById('btn-highlight-clear');
    if (clearHighlightBtn) {
        clearHighlightBtn.addEventListener('mousedown', (e) => e.preventDefault());
        clearHighlightBtn.addEventListener('click', () => {
            document.execCommand('hiliteColor', false, 'transparent');
            document.execCommand('backColor', false, 'transparent');
            const ind = document.getElementById('text-highlight-indicator');
            if (ind) ind.style.backgroundColor = 'transparent';
            if (highlightMenu) highlightMenu.classList.remove('active');
        });
    }

    const textColorPicker = document.getElementById('text-color-picker');
    if (textColorPicker) {
        textColorPicker.addEventListener('input', (e) => {
            const color = e.target.value;
            document.execCommand('foreColor', false, color);
            const ind = document.getElementById('text-color-indicator');
            if (ind) ind.style.backgroundColor = color;
        });
    }

    const highlightColorPicker = document.getElementById('highlight-color-picker');
    if (highlightColorPicker) {
        highlightColorPicker.addEventListener('input', (e) => {
            const color = e.target.value;
            document.execCommand('hiliteColor', false, color);
            document.execCommand('backColor', false, color);
            const ind = document.getElementById('text-highlight-indicator');
            if (ind) ind.style.backgroundColor = color;
        });
    }
};

window.FS.editor.initEditorEvents = function() {
    window.FS.editor.initColorMenus();
    document.execCommand('defaultParagraphSeparator', false, 'p');

    // Start an empty document inside a paragraph, so the first line is a real one.
    window.FS.dom.editorTextarea.addEventListener('beforeinput', (e) => {
        if (!e.target.hasChildNodes() && e.inputType.startsWith('insert')) document.execCommand('formatBlock', false, 'p');
    });

    const title = window.FS.dom.inputSessionTitle;
    title.addEventListener('change', () => {
        const doc = window.FS.storage.getDocument(window.FS.state.activeDocId);
        if (!doc) return;
        title.value = title.value.trim() || doc.title;
        if (title.value !== doc.title) window.FS.sidebar.renameItem(doc.id, false, title.value);
    });
    title.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            window.FS.dom.editorTextarea.focus();
        }
    });

    document.addEventListener('selectionchange', () => {
        const inEditor = window.FS.dom.editorTextarea.contains(window.getSelection().anchorNode);
        clearTimeout(window.FS.editor._selTimer);
        window.FS.editor._selTimer = setTimeout(() => {
            window.FS.editor.updateStatusBar();
            if (inEditor) window.FS.editor.updateToolbarState();
        }, 120);
    });

    const lineSpacing = document.getElementById('line-spacing-select');
    lineSpacing.addEventListener('change', () => {
        window.FS.settings.applyEditorPrefs();
        window.FS.settings.saveAppSettings();
        window.FS.dom.editorTextarea.focus();
    });

    window.FS.dom.toolbarBtns.forEach(btn => {
        btn.addEventListener('mousedown', (e) => {
            e.preventDefault(); // Prevents focus loss from the editor
        });
        btn.addEventListener('click', (e) => {
            const command = btn.getAttribute('data-command');
            let value = btn.getAttribute('data-value') || null;
            if (command) {
                if (command === 'formatBlock' && value) {
                    const currentBlock = document.queryCommandValue(command);
                    if (currentBlock && currentBlock.toUpperCase() === value.toUpperCase()) {
                        value = 'div'; // Revert back to standard div
                    }
                }
                document.execCommand(command, false, value);
                window.FS.editor.updateToolbarState();
            }
        });
    });

    const textFormatSelect = document.getElementById('text-format-select');
    if (textFormatSelect) {
        textFormatSelect.addEventListener('change', (e) => {
            if (window.FS.formats.active) window.FS.formats.set(e.target.value);
            else document.execCommand('formatBlock', false, e.target.value);
            window.FS.dom.editorTextarea.focus();
        });
    }

    if (window.FS.dom.fontFamilySelect) {
        window.FS.dom.fontFamilySelect.addEventListener('change', (e) => {
            document.execCommand('fontName', false, e.target.value);
            window.FS.dom.editorTextarea.focus();
        });
    }

    if (window.FS.dom.fontSizeSelect) {
        window.FS.dom.fontSizeSelect.addEventListener('change', (e) => {
            document.execCommand('fontSize', false, e.target.value);
            window.FS.dom.editorTextarea.focus();
        });
    }

    window.FS.dom.editorTextarea.addEventListener('input', (e) => {
        if (window.FS.find._replacing) return; // Replace all reports once, at the end
        window.FS.formats.onInput(window.FS.dom.editorTextarea, e);
        window.FS.editor.autoSaveActiveDocument();
        window.FS.editor.handleWordCountChange();
        window.FS.editor.centerCaret();
    });

    window.FS.dom.editorTextarea.addEventListener('keydown', window.FS.editor.handleTypingKey);
};

window.FS.editor.handleTypingKey = function(e) {
    if (e.key === 'Tab') {
        e.preventDefault();
        const { formats } = window.FS;
        if (formats.active && formats.active.script) formats.cycle(e.shiftKey);
        else document.execCommand('insertText', false, '\t');
        
        if (window.flowAudio && !e.repeat) {
            window.flowAudio.playKeyClick(false);
        }
        
        if (window.FS.state.sessionActive) {
            window.FS.state.lastTypedTime = Date.now();
            window.FS.state.lastKeystrokeTime = Date.now();
            window.FS.editor.clearDangerAlerts();
        }
        return;
    }

    if (window.flowAudio && !e.repeat) {
        const isSpace = e.code === 'Space';
        if (e.code === 'Enter') {
            window.flowAudio.playBell();
        } else {
            window.flowAudio.playKeyClick(isSpace);
        }
    }

    if (!window.FS.state.sessionActive) return;
    
    window.FS.state.lastTypedTime = Date.now();
    window.FS.state.lastKeystrokeTime = Date.now();
    window.FS.editor.clearDangerAlerts();
};

window.FS.editor.initSessionSettingsUI = function() {
    window.FS.dom.goalTypeToggle.addEventListener('click', (e) => {
        if (!e.target.classList.contains('toggle-btn')) return;
        window.FS.dom.goalTypeToggle.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        const goalType = e.target.getAttribute('data-type');
        window.FS.state.sessionGoalType = goalType;
        window.FS.dom.optionTime.classList.add('hidden');
        window.FS.dom.optionWords.classList.add('hidden');
        if (goalType === 'time') {
            window.FS.dom.optionTime.classList.remove('hidden');
        } else if (goalType === 'words') {
            window.FS.dom.optionWords.classList.remove('hidden');
        }
    });

    window.FS.dom.timePresets.addEventListener('click', (e) => {
        if (!e.target.classList.contains('preset-btn')) return;
        window.FS.dom.timePresets.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        const val = e.target.getAttribute('data-value');
        if (val === 'custom') {
            window.FS.dom.customTimeContainer.classList.remove('hidden');
        } else {
            window.FS.dom.customTimeContainer.classList.add('hidden');
        }
    });

    window.FS.dom.wordsPresets.addEventListener('click', (e) => {
        if (!e.target.classList.contains('preset-btn')) return;
        window.FS.dom.wordsPresets.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        const val = e.target.getAttribute('data-value');
        if (val === 'custom') {
            window.FS.dom.customWordsContainer.classList.remove('hidden');
        } else {
            window.FS.dom.customWordsContainer.classList.add('hidden');
        }
    });

    window.FS.dom.modeCards.forEach(card => {
        card.addEventListener('click', () => {
            window.FS.dom.modeCards.forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            window.FS.state.sessionMode = card.getAttribute('data-mode');
        });
    });

    window.FS.dom.btnStartSession.addEventListener('click', window.FS.editor.startSession);
    window.FS.dom.btnCompleteSession.addEventListener('click', () => window.FS.editor.completeSession(true));
    window.FS.dom.btnAbandonSession.addEventListener('click', async () => {
        const ok = await window.FS.ui.dialog({
            title: 'Discard this session?',
            body: 'The document goes back to how it was when you started.',
            confirmLabel: 'Discard session', cancelLabel: 'Keep writing', danger: true
        });
        if (ok && window.FS.state.sessionActive) window.FS.editor.completeSession(false);
    });

    if (window.FS.dom.btnHome) {
        window.FS.dom.btnHome.addEventListener('click', () => {
            window.FS.ui.switchView('main');
            window.FS.editor.showSessionSetup(true);
            window.FS.editor.updateStatusBar();
        });
    }
    // Results screen: copy and export
    const { btnCopyResult, btnExport, exportMenu } = window.FS.dom;
    btnCopyResult.addEventListener('click', async () => {
        await navigator.clipboard.writeText(window.FS.utils.toPlainText(window.FS.state.sessionText));
        window.FS.ui.toast('Copied to clipboard.');
    });
    btnExport.addEventListener('click', () => exportMenu.classList.toggle('active'));
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.dropdown-export')) exportMenu.classList.remove('active');
    });
    exportMenu.addEventListener('click', (e) => {
        const item = e.target.closest('.dropdown-item');
        if (!item) return;
        exportMenu.classList.remove('active');
        window.FS.editor.downloadCurrentDocument(item.id.replace('export-', ''));
    });
};
