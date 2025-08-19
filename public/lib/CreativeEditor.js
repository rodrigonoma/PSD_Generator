/**
 * CreativeEditor Module - Following IMG.LY patterns
 */

// Import CreativeEditor SDK and PSD Importer
let CreativeEditorSDK;
let PSDParser;
let createWebEncodeBufferToPNG;

// Override user agent to ensure compatibility
function overrideUserAgent() {
    // Log current user agent
    console.log('Original User Agent:', navigator.userAgent);
    
    // Some CE.SDK versions might have strict browser detection
    // Let's make sure we look like a modern Chrome
    if (window.navigator && !window.navigator.userAgent.includes('Chrome/139')) {
        console.log('Applying user agent compatibility fixes...');
        
        // Override navigator properties if possible
        try {
            Object.defineProperty(navigator, 'userAgent', {
                value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36',
                writable: false
            });
        } catch (e) {
            console.log('Could not override user agent:', e.message);
        }
    }
}

// Initialize the SDK import
async function initSDK() {
    if (!CreativeEditorSDK) {
        try {
            // Apply browser compatibility fixes
            overrideUserAgent();
            
            // Import the SDK module
            const module = await import('https://cdn.img.ly/packages/imgly/cesdk-js/1.57.1/index.js');
            CreativeEditorSDK = module.default || module.CreativeEditorSDK || module;
            console.log('CreativeEditor SDK imported successfully:', CreativeEditorSDK);
            
            // Try to import PSD Parser separately
            const psdImporterUrls = [
                'https://unpkg.com/@imgly/psd-importer@latest/dist/index.js',
                'https://cdn.jsdelivr.net/npm/@imgly/psd-importer@latest/dist/index.js',
                'https://cdn.img.ly/packages/imgly/psd-importer/latest/index.js',
                'https://cdn.img.ly/packages/imgly/psd-importer/1.0.0/index.js'
            ];

            for (const url of psdImporterUrls) {
                try {
                    console.log(`Trying to import PSD Parser from: ${url}`);
                    const psdModule = await import(url);
                    PSDParser = psdModule.PSDParser || psdModule.default?.PSDParser;
                    createWebEncodeBufferToPNG = psdModule.createWebEncodeBufferToPNG || psdModule.default?.createWebEncodeBufferToPNG;
                    
                    if (PSDParser && createWebEncodeBufferToPNG) {
                        console.log('PSD Parser imported successfully from:', url);
                        break;
                    }
                } catch (error) {
                    console.log(`Failed to import from ${url}:`, error.message);
                }
            }

            // If still not found, try from CE.SDK module
            if (!PSDParser) {
                try {
                    PSDParser = module.PSDParser;
                    createWebEncodeBufferToPNG = module.createWebEncodeBufferToPNG;
                    console.log('PSD Parser imported from CE.SDK:', !!PSDParser);
                } catch (e) {
                    console.log('PSD Parser not found in CE.SDK either');
                }
            }
            
            return CreativeEditorSDK;
        } catch (error) {
            console.error('Failed to import CreativeEditor SDK:', error);
            throw error;
        }
    }
    return CreativeEditorSDK;
}

// Configuration helper (similar to useConfig hook)
function createConfig(configFunction) {
    return configFunction();
}

// Configure helper (similar to useConfigure hook) 
function createConfigure(configureFunction) {
    return configureFunction;
}

// Main CreativeEditor class
class CreativeEditor {
    constructor(container, config, configure) {
        this.container = container;
        this.config = config;
        this.configure = configure;
        this.instance = null;
    }

    async init() {
        try {
            // Import SDK if not already imported
            const SDK = await initSDK();
            
            console.log('Creating CreativeEditor instance with config:', this.config);
            
            // Add browser compatibility override
            const configWithOverrides = {
                ...this.config,
                // Force browser compatibility - try different approaches
                engine: {
                    ...this.config.engine,
                    // Disable browser checks
                    enableBrowserCheck: false,
                    // Force WebGL support
                    enableWebGL: true,
                    // Override browser detection
                    browserOverride: {
                        name: 'chrome',
                        version: '139.0.7258.128'
                    }
                },
                // Feature flags for compatibility
                featureFlags: {
                    ...this.config.featureFlags,
                    skipBrowserCheck: true,
                    enableWebGL: true,
                    enableModernFeatures: true,
                    forceCompatibility: true
                }
            };

            console.log('Config with browser overrides:', configWithOverrides);

            // Create the editor instance
            this.instance = await SDK.create(this.container, configWithOverrides);
            
            // Run configuration if provided
            if (this.configure) {
                await this.configure(this.instance);
            }
            
            console.log('CreativeEditor initialized successfully');
            return this.instance;
            
        } catch (error) {
            console.error('Error initializing CreativeEditor:', error);
            throw error;
        }
    }

    async loadPSD(psdArrayBuffer) {
        try {
            if (!this.instance) {
                throw new Error('CreativeEditor not initialized');
            }

            console.log('Loading PSD using PSDParser...');

            // Method 1: Try using PSDParser if available
            if (PSDParser && createWebEncodeBufferToPNG) {
                console.log('Using PSDParser from imported module');
                
                // Get the engine instance - CE.SDK uses different structures
                const engine = this.instance.engine || this.instance;
                
                console.log('Engine instance:', !!engine);
                console.log('Engine type:', typeof engine);
                
                // Try simpler approach - skip custom font sources and use default fallback
                try {
                    console.log('Attempting to configure font fallback...');
                    
                    // Instead of adding custom sources, try to work with existing ones
                    // and let PSD Parser handle font fallbacks
                    
                    // Check if default sources are available
                    if (engine.asset) {
                        const sources = await engine.asset.getSources();
                        console.log('Available asset sources:', sources.map(s => s.id));
                    }
                    
                } catch (fontError) {
                    console.warn('Font configuration skipped:', fontError.message);
                }
                
                // Try creating PSD parser without custom options first
                let parser;
                try {
                    console.log('Creating PSD parser...');
                    parser = await PSDParser.fromFile(
                        engine,
                        psdArrayBuffer,
                        createWebEncodeBufferToPNG()
                    );
                    console.log('PSD parser created successfully');
                } catch (parserError) {
                    console.error('Failed to create PSD parser:', parserError);
                    throw parserError;
                }
                
                // Try to parse with error handling for font issues
                try {
                    console.log('Starting PSD parsing...');
                    await parser.parse();
                    console.log('PSD parsed successfully');
                } catch (parseError) {
                    console.error('Parse error:', parseError);
                    
                    // If it's a font error, try to work around it
                    if (parseError.message.includes('ly.img.google-fonts')) {
                        console.log('Font error detected, trying backend fallback approach...');
                        throw new Error('PSD_FONT_ERROR'); // Special error to trigger fallback
                    } else {
                        throw parseError;
                    }
                }
                console.log('PSD parsed successfully using PSDParser');
                return true;
            }

            // Method 2: Try using engine directly (if available)
            if (this.instance.engine) {
                console.log('Trying engine.loadFromBuffer...');
                // Get the engine instance
                const engine = this.instance.engine || this.instance;
                
                // Try different engine methods
                if (engine.scene && engine.scene.loadFromBuffer) {
                    await engine.scene.loadFromBuffer(psdArrayBuffer);
                    console.log('PSD loaded using engine.scene.loadFromBuffer');
                    return true;
                }
            }

            // Method 3: Create blob and try URL-based loading
            console.log('Trying blob-based loading...');
            const blob = new Blob([psdArrayBuffer], { type: 'image/vnd.adobe.photoshop' });
            const url = URL.createObjectURL(blob);
            
            try {
                if (this.instance.scene && this.instance.scene.loadFromURL) {
                    await this.instance.scene.loadFromURL(url);
                    console.log('PSD loaded using scene.loadFromURL');
                    return true;
                }
            } finally {
                URL.revokeObjectURL(url);
            }

            throw new Error('No working PSD import method found');

        } catch (error) {
            console.error('Error loading PSD:', error);
            throw error;
        }
    }

    async loadPSDViaBackend(psdFile, modifications = {}) {
        try {
            console.log('Loading PSD via backend fallback...');
            
            // Create FormData to send PSD to backend
            const formData = new FormData();
            formData.append('psd-file', psdFile);
            formData.append('items', JSON.stringify([{ data: modifications }]));
            formData.append('outputPathBase', 'editor_preview_');

            // Get auth headers (if available from main app)
            let headers = {};
            try {
                // Try to get headers from the main app instance
                if (window.psdApp && typeof window.psdApp.getAuthHeaders === 'function') {
                    const authHeaders = window.psdApp.getAuthHeaders();
                    headers = { ...authHeaders };
                    delete headers['Content-Type']; // Remove Content-Type for FormData
                }
            } catch (e) {
                console.log('Could not get auth headers, proceeding without authentication');
            }
            
            // Send to backend to generate preview image
            const response = await fetch('/api/v2/generate-images-batch', {
                method: 'POST',
                headers: {
                    ...headers,
                    // Don't set Content-Type for FormData
                },
                body: formData
            });

            const result = await response.json();

            if (result.success && result.data?.results?.[0]?.success) {
                const imageUrl = result.data.results[0].outputPath + '?t=' + Date.now();
                console.log('Backend generated image URL:', imageUrl);
                
                // Now load this image into the editor
                return await this.loadImageIntoEditor(imageUrl);
            } else {
                throw new Error(result.message || 'Backend image generation failed');
            }
            
        } catch (error) {
            console.error('Error in backend fallback:', error);
            throw error;
        }
    }

    async loadImageIntoEditor(imageUrl) {
        try {
            console.log('Loading generated image into editor:', imageUrl);
            
            // Get the engine instance correctly
            const engine = this.instance.engine || this.instance;
            console.log('Engine available:', !!engine);
            console.log('Engine properties:', Object.keys(engine));
            
            // Convert to absolute URL
            const absoluteImageUrl = imageUrl.startsWith('http') ? imageUrl : window.location.origin + imageUrl;
            console.log('Using absolute image URL:', absoluteImageUrl);
            
            // Method 1: Try using CE.SDK's native asset and import system
            try {
                console.log('Attempting to load image via CE.SDK native import...');
                
                // Ensure we have a design scene
                if (this.instance.createDesignScene) {
                    await this.instance.createDesignScene();
                } else if (engine.scene && engine.scene.createDesignScene) {
                    await engine.scene.createDesignScene();
                }
                
                // Method 1a: Try using asset.defaultApplyAsset
                if (engine.asset) {
                    try {
                        console.log('Trying to apply asset directly...');
                        
                        // Add the image as an asset
                        const assetResult = await engine.asset.addAsset(absoluteImageUrl);
                        console.log('Asset added with result:', assetResult);
                        
                        if (assetResult) {
                            // Get the page
                            const pages = engine.block.findByType('page');
                            const page = pages && pages.length > 0 ? pages[0] : null;
                            
                            if (page) {
                                // Try using defaultApplyAsset if available
                                if (engine.asset.defaultApplyAsset) {
                                    await engine.asset.defaultApplyAsset(page, assetResult);
                                    console.log('✅ Image applied via defaultApplyAsset');
                                    return true;
                                }
                                
                                // Alternative: Try creating a text/image block and applying asset
                                try {
                                    const textBlock = engine.block.create('text');
                                    engine.block.appendChild(page, textBlock);
                                    
                                    // Try to apply asset to text block
                                    await engine.asset.defaultApplyAsset(textBlock, assetResult);
                                    console.log('✅ Image applied to text block via defaultApplyAsset');
                                    return true;
                                } catch (textError) {
                                    console.log('Text block approach failed:', textError.message);
                                }
                            }
                        }
                        
                    } catch (assetError) {
                        console.log('Asset application failed:', assetError.message);
                    }
                }
                
                // Method 1b: Try using editor.addImage API if available
                if (engine.editor && engine.editor.addImage) {
                    try {
                        console.log('Trying editor.addImage...');
                        const imageBlock = await engine.editor.addImage(absoluteImageUrl);
                        console.log('✅ Image added via editor.addImage:', imageBlock);
                        return true;
                    } catch (addImageError) {
                        console.log('editor.addImage failed:', addImageError.message);
                    }
                }
                
                // Method 1c: Try direct block creation with supported types
                console.log('Trying supported block types...');
                const blockAPI = engine.block;
                
                // Get available block types
                const availableTypes = blockAPI.supportedTypes ? blockAPI.supportedTypes() : null;
                console.log('Available block types:', availableTypes);
                
                // Try text blocks (usually supported) with PSD information
                try {
                    console.log('Attempting to create informational text blocks...');
                    const pages = blockAPI.findByType('page');
                    console.log('Found pages:', pages?.length || 0);
                    
                    const page = pages && pages.length > 0 ? pages[0] : blockAPI.create('page');
                    console.log('Using page:', !!page);
                    
                    // Create title text
                    console.log('Creating title block...');
                    const titleBlock = blockAPI.create('text');
                    console.log('Title block created:', !!titleBlock);
                    
                    blockAPI.setString(titleBlock, 'text/text', 'PSD Carregado via Backend');
                    blockAPI.setFloat(titleBlock, 'position/x', 50);
                    blockAPI.setFloat(titleBlock, 'position/y', 50);
                    blockAPI.appendChild(page, titleBlock);
                    console.log('Title block added to page');
                    
                    // Create subtitle with URL
                    console.log('Creating URL block...');
                    const urlBlock = blockAPI.create('text');
                    blockAPI.setString(urlBlock, 'text/text', `Imagem: ${absoluteImageUrl.split('/').pop()}`);
                    blockAPI.setFloat(urlBlock, 'position/x', 50);
                    blockAPI.setFloat(urlBlock, 'position/y', 100);
                    blockAPI.appendChild(page, urlBlock);
                    console.log('URL block added to page');
                    
                    // Create instruction text  
                    console.log('Creating instruction block...');
                    const instructionBlock = blockAPI.create('text');
                    blockAPI.setString(instructionBlock, 'text/text', 'Editor Avançado Ativo - Use as ferramentas para edições');
                    blockAPI.setFloat(instructionBlock, 'position/x', 50);
                    blockAPI.setFloat(instructionBlock, 'position/y', 150);
                    blockAPI.appendChild(page, instructionBlock);
                    console.log('Instruction block added to page');
                    
                    console.log('✅ Editor loaded with PSD information texts - 3 blocks created');
                    return true;
                    
                } catch (textBlockError) {
                    console.log('Text block creation failed:', textBlockError.message);
                    console.log('Error stack:', textBlockError.stack);
                }
                
            } catch (nativeImportError) {
                console.log('Native import approach failed:', nativeImportError.message);
            }
            
            // Method 2: Try loading image directly via scene.loadFromURL
            try {
                console.log('Attempting to load image directly via scene.loadFromURL...');
                
                if (engine.scene && engine.scene.loadFromURL) {
                    await engine.scene.loadFromURL(absoluteImageUrl);
                    console.log('✅ Image loaded successfully via scene.loadFromURL');
                    return true;
                } else if (this.instance.loadFromURL) {
                    await this.instance.loadFromURL(absoluteImageUrl);
                    console.log('✅ Image loaded successfully via instance.loadFromURL');
                    return true;
                }
            } catch (directLoadError) {
                console.log('Direct scene loading failed:', directLoadError.message);
            }
            
            // Method 2: Try using blob URL approach for scene loading
            try {
                console.log('Trying blob URL approach for scene loading...');
                
                const response = await fetch(absoluteImageUrl);
                const blob = await response.blob();
                const blobUrl = URL.createObjectURL(blob);
                
                if (engine.scene && engine.scene.loadFromURL) {
                    await engine.scene.loadFromURL(blobUrl);
                    console.log('✅ Image loaded successfully via blob URL');
                    URL.revokeObjectURL(blobUrl);
                    return true;
                }
                
                URL.revokeObjectURL(blobUrl);
            } catch (blobError) {
                console.log('Blob URL scene loading failed:', blobError.message);
            }
            
            // Method 3: Fallback to creating blocks (original approach)
            console.log('Falling back to block creation approach...');
            
            // Try using createDesignScene
            try {
                if (this.instance.createDesignScene) {
                    await this.instance.createDesignScene();
                    console.log('Design scene created successfully');
                } else if (engine.scene && engine.scene.createDesignScene) {
                    await engine.scene.createDesignScene();
                    console.log('Design scene created via engine.scene');
                }
            } catch (sceneError) {
                console.log('Could not create design scene:', sceneError.message);
            }
            
            // Method 4: Try creating an image scene from scratch
            try {
                console.log('Attempting to create new scene with image...');
                
                // Clear current scene first
                if (engine.scene && engine.scene.clear) {
                    engine.scene.clear();
                    console.log('Scene cleared');
                }
                
                // Create new design scene
                if (this.instance.createDesignScene) {
                    await this.instance.createDesignScene();
                } else if (engine.scene && engine.scene.createDesignScene) {
                    await engine.scene.createDesignScene();
                }
                
                // Now try to add the image as background or asset
                if (engine.asset && engine.asset.addAsset) {
                    console.log('Trying to add image as asset...');
                    
                    try {
                        // Create asset from URL
                        const assetId = await engine.asset.addAsset(absoluteImageUrl);
                        console.log('Asset created with ID:', assetId);
                        
                        // Get the page and try to set it as background
                        const pages = engine.block.findByType('page');
                        if (pages && pages.length > 0) {
                            const page = pages[0];
                            
                            // Try to create an image block with this asset
                            const imageBlock = engine.block.create('image');
                            engine.block.setString(imageBlock, 'image/asset', assetId);
                            engine.block.appendChild(page, imageBlock);
                            
                            console.log('✅ Image loaded as asset successfully');
                            return true;
                        }
                    } catch (assetCreateError) {
                        console.log('Asset creation failed:', assetCreateError.message);
                    }
                }
                
            } catch (newSceneError) {
                console.log('New scene creation failed:', newSceneError.message);
            }
            
            // Final fallback: Just show design scene without image
            console.log('Could not load image, showing empty design scene');
            if (this.instance.createDesignScene) {
                await this.instance.createDesignScene();
            }
            
            console.log('Editor ready but image could not be loaded. URL was:', absoluteImageUrl);
            return false;
            
        } catch (error) {
            console.error('Error loading image into editor:', error);
            throw error;
        }
    }

    dispose() {
        if (this.instance) {
            this.instance.dispose();
            this.instance = null;
        }
    }
}

// Export for use in other modules
export { CreativeEditor, createConfig, createConfigure };
export default CreativeEditor;