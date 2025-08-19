/**
 * CE.SDK Loader - Handles loading and initialization of Creative Editor SDK
 */

// Debug script loading
console.log('Loading CE.SDK...');
window.cesdkLoaded = false;
window.cesdkError = null;

// Function to check if CE.SDK loaded
function checkCESDKLoaded() {
    console.log('CE.SDK loaded successfully');
    window.cesdkLoaded = true;
    
    // Check what's available
    const availableCreative = Object.keys(window).filter(k => k.toLowerCase().includes('creative'));
    const availableCESdk = Object.keys(window).filter(k => k.toLowerCase().includes('cesdk'));
    
    console.log('Available after load (creative):', availableCreative);
    console.log('Available after load (cesdk):', availableCESdk);
    console.log('window.CreativeEditorSDK:', window.CreativeEditorSDK);
    console.log('window.CESDK:', window.CESDK);
    console.log('window.CreativeEngine:', window.CreativeEngine);
}

// Array of possible CE.SDK URLs to try
const cesdkUrls = [
    'https://cdn.img.ly/packages/imgly/cesdk-js/1.57.1/index.umd.js',
    'https://cdn.img.ly/packages/imgly/cesdk-js/1.57.1/index.js',
    'https://cdn.img.ly/packages/imgly/cesdk-js/latest/index.umd.js',
    'https://cdn.jsdelivr.net/npm/@cesdk/cesdk-js@latest/dist/index.umd.js'
];

let currentUrlIndex = 0;

// Function to handle CE.SDK load error and try next URL
function handleCESDKError() {
    console.error(`Failed to load CE.SDK from: ${cesdkUrls[currentUrlIndex]}`);
    
    currentUrlIndex++;
    if (currentUrlIndex < cesdkUrls.length) {
        console.log(`Trying next URL: ${cesdkUrls[currentUrlIndex]}`);
        loadCESDKUrl(cesdkUrls[currentUrlIndex]);
    } else {
        console.error('All CE.SDK URLs failed');
        window.cesdkError = 'All CE.SDK URLs failed to load';
    }
}

// Load CE.SDK from specific URL
function loadCESDKUrl(url) {
    const script = document.createElement('script');
    script.src = url;
    script.onload = checkCESDKLoaded;
    script.onerror = handleCESDKError;
    
    // Add script to head
    document.head.appendChild(script);
    
    console.log(`Attempting to load CE.SDK from: ${url}`);
}

// Test connectivity to IMG.LY CDN
async function testConnectivity() {
    try {
        console.log('Testing connectivity to img.ly CDN...');
        const response = await fetch('https://cdn.img.ly/', { method: 'HEAD' });
        console.log('CDN connectivity test:', response.ok ? 'SUCCESS' : 'FAILED');
        return response.ok;
    } catch (error) {
        console.error('CDN connectivity test failed:', error);
        return false;
    }
}

// Load CE.SDK dynamically
async function loadCESDK() {
    // Test connectivity first
    await testConnectivity();
    
    // Try loading CE.SDK
    loadCESDKUrl(cesdkUrls[0]);
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadCESDK);
} else {
    loadCESDK();
}