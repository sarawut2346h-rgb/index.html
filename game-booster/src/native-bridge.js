import { registerPlugin } from '@capacitor/core';

// Register the native Android bridge explicitly so the WebView can call
// the DeviceTools plugin registered by MainActivity.
window.DeviceTools = registerPlugin('DeviceTools');
