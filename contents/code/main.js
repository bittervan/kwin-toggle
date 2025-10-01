// Configuration
const config = {
    windowNamePrefix: null,
    windowNameSuffix: null,
    windowClass: null,
    launchCommand: null,
};

function log(...data) {
    console.log('[ToggleGoldendict]', ...data);
}

function loadConfiguration() {
    config.windowNamePrefix = readConfig('windowNamePrefix', '').toString();
    config.windowNameSuffix = readConfig('windowNameSuffix', '').toString();
    config.windowClass = readConfig('windowClass', '').toString();
    config.launchCommand = readConfig('launchCommand', '/usr/bin/foot').toString();
    log('Configuration loaded:', JSON.stringify(config));
}
options.configChanged.connect(loadConfiguration);
loadConfiguration();

// Helper functions for detecting and launching goldendict based on configuration
function isGoldendict(window) {
    return (
        window.caption.substr(0, config.windowNamePrefix.length) === config.windowNamePrefix
        &&
        window.caption.substr(-1 * config.windowNameSuffix.length, config.windowNameSuffix.length) === config.windowNameSuffix
        &&
        (config.windowClass === '' || window.resourceClass === config.windowClass)
    );
}
function launchGoldendict() {
    log('Calling dbus-app-launcher to launch goldendict...');
    callDBus(
        'nl.dvdgiessen.dbusapplauncher',
        '/nl/dvdgiessen/DBusAppLauncher',
        'nl.dvdgiessen.dbusapplauncher.Exec',
        'Cmd',
        config.launchCommand,
    );
}

// Functions for showing / hiding goldendict
function showGoldendict(window) {
    const windowWasOnAllDesktops = window.onAllDesktops;
    workspace.sendClientToScreen(window, workspace.activeScreen);
    window.onAllDesktops = true;
    window.minimized = false;
    workspace.activeWindow = window;
    window.onAllDesktops = windowWasOnAllDesktops;
}
function hideGoldendict(window) {
    window.minimized = true;
}

// State: currently detected goldendict
let currentGoldendict = null;

// Callback for hiding the goldendict if focus is lost
function onCurrentGoldendictActiveChanged() {
    if (currentGoldendict !== null && !currentGoldendict.active && !currentGoldendict.minimized) {
        log('Current goldendict window lost focus, hiding.');
        hideGoldendict(currentGoldendict);
    }
}
function onCurrentGoldendictWindowClosed(_topLevel, _deleted) {
    log('Current goldendict window was closed.');
    currentGoldendict = null;
}

// Getters/setters for the currently detected goldendict
function setGoldendict(window) {
    currentGoldendict = window;
    currentGoldendict.activeChanged.connect(onCurrentGoldendictActiveChanged);
    currentGoldendict.closed.connect(onCurrentGoldendictWindowClosed);
}
function getGoldendict() {
    if (currentGoldendict !== null) {
        if (currentGoldendict.deleted || !isGoldendict(currentGoldendict)) {
            log('Current goldendict no longer exists or qualifies:', currentGoldendict);
            currentGoldendict = null;
        }
    }
    if (currentGoldendict === null) {
        // Fallback: try to find goldendict amongst open windows
        for (const window of workspace.windowList()) {
            if (isGoldendict(window)) {
                log('Found goldendict amongst open windows:', window);
                setGoldendict(window);
                break;
            }
        }
    }
    return currentGoldendict;
}

// Handle window added and removed events
function onWindowAdded(window) {
    if (currentGoldendict === null && isGoldendict(window)) {
        log('Setting new window as current goldendict:', window);
        setGoldendict(window);
    }
}
function onWindowRemoved(window) {
    if (currentGoldendict === window) {
        log('Current goldendict window was removed.');
        currentGoldendict = null;
    }
}
workspace.windowAdded.connect(onWindowAdded);
workspace.windowRemoved.connect(onWindowRemoved);

// Callback for the goldendict hotkey
function toggleGoldendict() {
    const window = getGoldendict();
    if (!window) {
        log('Hotkey triggered without current goldendict.');
        launchGoldendict();
    } else {
        if (window.minimized) {
            log('Hotkey triggered, showing goldendict.');
            showGoldendict(window);
        } else {
            log('Hotkey triggered, hiding goldendict.');
            hideGoldendict(window);
        }
    }
}
registerShortcut('ToggleGoldendict', 'Toggle Goldendict', 'Meta+`', toggleGoldendict);
