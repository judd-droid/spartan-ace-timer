class Timer {
    constructor() {
        this.timeLeft = 300;
        this.totalTime = 300;
        this.timerId = null;
        this.isRunning = false;

        // Sound patterns (frequency in Hz, pattern is [duration, pause, duration, pause, ...] in ms)
        this.soundPatterns = {
            'beep': { freq: 880, pattern: [200, 100, 200, 100, 200] },
            'digital': { freq: 1000, pattern: [100, 50, 100, 50, 100, 50, 100] },
            'bugle': { freq: 523, pattern: [300, 100, 300, 100, 600] },
            'mechanical': { freq: 660, pattern: [500, 200, 500] },
            'clang': { freq: 440, pattern: [150, 50, 150, 50, 150, 50, 150, 50, 150] }
        };

        // DOM Elements
        this.timeDisplay = document.getElementById('time-display');
        this.startBtn = document.getElementById('start-btn');
        this.pauseBtn = document.getElementById('pause-btn');
        this.resetBtn = document.getElementById('reset-btn');
        this.clearBtn = document.getElementById('clear-btn');
        this.circle = document.querySelector('.progress-ring__circle');

        // Input Elements
        this.nameInput = document.getElementById('timer-name');
        this.hoursInput = document.getElementById('hours');
        this.minutesInput = document.getElementById('minutes');
        this.secondsInput = document.getElementById('seconds');
        this.soundSelect = document.getElementById('sound-select');
        this.volumeSlider = document.getElementById('volume-slider');
        this.setTimerBtn = document.getElementById('set-timer-btn');
        this.savePresetBtn = document.getElementById('save-preset-btn');
        this.presetsDropdown = document.getElementById('presets-dropdown');
        this.deletePresetBtn = document.getElementById('delete-preset-btn');
        this.oneMinWarningCheckbox = document.getElementById('one-min-warning');
        this.oneMinWarningFired = false;


        // Web Audio API
        this.audioContext = null;
        this.currentVolume = 0.3;

        // SVG Calculation
        const radius = this.circle.r.baseVal.value;
        this.circumference = radius * 2 * Math.PI;

        this.init();
    }

    playAlarm() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }

        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }

        const soundKey = this.soundSelect.value;
        const sound = this.soundPatterns[soundKey];
        let time = this.audioContext.currentTime;

        sound.pattern.forEach((duration, i) => {
            if (i % 2 === 0) { // Play tone on even indices
                const oscillator = this.audioContext.createOscillator();
                const gainNode = this.audioContext.createGain();

                oscillator.type = 'square';
                oscillator.frequency.value = sound.freq;

                gainNode.gain.value = this.currentVolume;

                oscillator.connect(gainNode);
                gainNode.connect(this.audioContext.destination);

                oscillator.start(time);
                oscillator.stop(time + duration / 1000);
            }
            time += duration / 1000;
        });
    }

    speakWarning(message) {
        if ('speechSynthesis' in window) {
            const utterance = new SpeechSynthesisUtterance(message);
            utterance.rate = 1;
            utterance.pitch = 1;
            utterance.volume = this.currentVolume;
            speechSynthesis.speak(utterance);
        }
    }

    init() {
        // Setup SVG
        this.circle.style.strokeDasharray = `${this.circumference} ${this.circumference}`;
        this.circle.style.strokeDashoffset = this.circumference;
        this.setProgress(100);

        // Core Event Listeners
        this.startBtn.addEventListener('click', () => this.start());
        this.pauseBtn.addEventListener('click', () => this.pause());
        this.resetBtn.addEventListener('click', () => this.reset());
        this.clearBtn.addEventListener('click', () => this.clearFields());
        this.setTimerBtn.addEventListener('click', () => this.setFromInputs());
        this.savePresetBtn.addEventListener('click', () => this.savePreset());

        // Volume Listener
        this.volumeSlider.addEventListener('input', (e) => {
            this.currentVolume = parseFloat(e.target.value);
        });

        // Preset Dropdown Listener
        this.presetsDropdown.addEventListener('change', (e) => {
            if (e.target.value) {
                this.loadPresetById(parseInt(e.target.value));
            }
        });

        // Delete Preset Button
        this.deletePresetBtn.addEventListener('click', () => {
            const selectedId = this.presetsDropdown.value;
            if (selectedId) {
                this.deletePreset(parseInt(selectedId));
            }
        });

        // Load Presets
        this.loadPresets();
        this.updateDisplay();

        // Keyboard Shortcuts
        document.addEventListener('keydown', (e) => this.handleKeydown(e));

    }

    handleKeydown(e) {
        // Ignore if user is typing in an input field
        if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
            return;
        }

        switch (e.key) {
            case ' ': // Space
                e.preventDefault(); // Prevent page scroll
                if (this.isRunning) {
                    this.pause();
                } else {
                    this.start();
                }
                break;
            case 'Backspace':
                e.preventDefault();
                this.reset();
                break;
            case 'Escape':
                e.preventDefault();
                this.clearFields();
                break;
        }
    }

    setProgress(percent) {
        const offset = this.circumference - (percent / 100) * this.circumference;
        this.circle.style.strokeDashoffset = offset;
    }

    updateDisplay() {
        const h = Math.floor(this.timeLeft / 3600);
        const m = Math.floor((this.timeLeft % 3600) / 60);
        const s = this.timeLeft % 60;

        let timeString = '';
        if (h > 0) {
            timeString = `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        } else {
            timeString = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        }

        this.timeDisplay.textContent = timeString;
        document.title = `${timeString} - ACE Timer`;

        // Calculate progress for ring
        const progress = this.totalTime > 0 ? (this.timeLeft / this.totalTime) * 100 : 0;
        this.setProgress(progress);
    }

    setFromInputs() {
        this.pause();
        const h = parseInt(this.hoursInput.value) || 0;
        const m = parseInt(this.minutesInput.value) || 0;
        const s = parseInt(this.secondsInput.value) || 0;

        let totalSeconds = (h * 3600) + (m * 60) + s;
        if (totalSeconds === 0) totalSeconds = 300; // Default 5m

        this.totalTime = totalSeconds;
        this.timeLeft = totalSeconds;

        // Update document title with name
        const name = this.nameInput.value;
        if (name) {
            document.title = `${name} - Ace Timer`;
        }

        this.updateDisplay();
    }

    start() {
        if (this.isRunning) return;
        if (this.timeLeft === 0) return;

        this.isRunning = true;
        this.startBtn.classList.add('hidden');
        this.pauseBtn.classList.remove('hidden');


        this.timerId = setInterval(() => {
            if (this.timeLeft > 0) {
                this.timeLeft--;
                this.updateDisplay();

                // One minute warning
                if (this.timeLeft === 60 && this.oneMinWarningCheckbox.checked && !this.oneMinWarningFired) {
                    this.speakWarning('One minute left');
                    this.oneMinWarningFired = true;
                }
            } else {
                this.complete();
            }
        }, 1000);
    }

    pause() {
        if (!this.isRunning) return;

        this.isRunning = false;
        clearInterval(this.timerId);
        this.startBtn.classList.remove('hidden');
        this.pauseBtn.classList.add('hidden');

    }

    reset() {
        this.pause();
        this.timeLeft = this.totalTime;
        this.oneMinWarningFired = false; // Reset warning flag
        // Reset visual state
        this.updateDisplay();
    }

    clearFields() {
        this.pause();
        // Reset all inputs
        this.nameInput.value = '';
        this.hoursInput.value = '';
        this.minutesInput.value = '';
        this.secondsInput.value = '';
        this.soundSelect.value = 'beep';
        this.oneMinWarningCheckbox.checked = false;
        this.presetsDropdown.value = '';

        // Reset timer to default 5 minutes
        this.totalTime = 300;
        this.timeLeft = 300;
        this.oneMinWarningFired = false;
        const headerTitle = document.querySelector('header h1');
        if (headerTitle) headerTitle.textContent = "ACE Timer";
        this.updateDisplay();
    }

    complete() {
        this.pause();
        this.playAlarm();
        alert('Time is up!');
    }

    // --- Preset Manager ---

    savePreset() {
        const h = parseInt(this.hoursInput.value) || 0;
        const m = parseInt(this.minutesInput.value) || 0;
        const s = parseInt(this.secondsInput.value) || 0;
        const total = (h * 3600) + (m * 60) + s;

        if (total === 0) {
            alert("Set a time before saving.");
            return;
        }

        // Auto-generate preset name from time
        const timeStr = `${h > 0 ? h + 'h ' : ''}${m > 0 ? m + 'm ' : ''}${s > 0 ? s + 's' : ''}`;
        const presetName = timeStr.trim() || 'Timer';

        const preset = {
            id: Date.now(),
            name: this.nameInput.value || presetName,
            time: { h, m, s },
            totalSeconds: total,
            sound: this.soundSelect.value,
            oneMinWarning: this.oneMinWarningCheckbox.checked
        };

        const presets = this.getStoredPresets();
        presets.push(preset);
        localStorage.setItem('timerPresets', JSON.stringify(presets));

        this.renderPresets();
    }

    getStoredPresets() {
        const stored = localStorage.getItem('timerPresets');
        return stored ? JSON.parse(stored) : [];
    }

    loadPresets() {
        this.renderPresets();
    }

    renderPresets() {
        // Clear dropdown except first option
        this.presetsDropdown.innerHTML = '<option value="">-- Load Preset --</option>';
        const presets = this.getStoredPresets();

        presets.forEach(preset => {
            const option = document.createElement('option');
            option.value = preset.id;

            // Format time string for display
            const timeStr = `${preset.time.h > 0 ? preset.time.h + 'h ' : ''}${preset.time.m > 0 ? preset.time.m + 'm ' : ''}${preset.time.s > 0 ? preset.time.s + 's' : ''}`;
            option.textContent = `${preset.name} (${timeStr})`;

            this.presetsDropdown.appendChild(option);
        });
    }

    loadPresetById(id) {
        const presets = this.getStoredPresets();
        const preset = presets.find(p => p.id === id);
        if (!preset) return;

        // Fill inputs
        this.hoursInput.value = preset.time.h;
        this.minutesInput.value = preset.time.m;
        this.secondsInput.value = preset.time.s;
        this.nameInput.value = preset.name;
        this.soundSelect.value = preset.sound;
        this.oneMinWarningCheckbox.checked = preset.oneMinWarning || false;

        // Activate logic
        this.setFromInputs();
    }

    deletePreset(id) {
        let presets = this.getStoredPresets();
        presets = presets.filter(p => p.id !== id);
        localStorage.setItem('timerPresets', JSON.stringify(presets));
        this.renderPresets();
    }
}

// Initialize
const app = new Timer();
