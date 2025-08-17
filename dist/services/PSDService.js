"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PSDService = void 0;
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const node_1 = __importDefault(require("@cesdk/node"));
const psd_importer_1 = require("@imgly/psd-importer");
const pngjs_1 = require("pngjs");
const logger_1 = __importDefault(require("../utils/logger"));
class PSDService {
    constructor() {
        this.customFontResolver = (font) => {
            const fontMap = {
                'Bebas Neue': 'file://' + path_1.default.resolve(__dirname, '../../fonts/BebasNeue Regular.otf'),
                'Bebas Neue Bold': 'file://' + path_1.default.resolve(__dirname, '../../fonts/BebasNeue Bold.otf'),
                'Bebas Neue Book': 'file://' + path_1.default.resolve(__dirname, '../../fonts/BebasNeue Book.otf'),
                'Bebas Neue Light': 'file://' + path_1.default.resolve(__dirname, '../../fonts/BebasNeue Light.otf'),
                'Bebas Neue Thin': 'file://' + path_1.default.resolve(__dirname, '../../fonts/BebasNeue Thin.otf'),
            };
            const fontPath = fontMap[font.family];
            if (fontPath && fs_1.default.existsSync(fontPath.replace('file://', ''))) {
                logger_1.default.debug(`Font resolved: ${font.family} -> ${fontPath}`);
                return fontPath;
            }
            logger_1.default.warn(`Font not found: ${font.family}, using default`);
            return 'file://' + path_1.default.resolve(__dirname, '../../fonts/BebasNeue Regular.otf');
        };
    }
    async extractPSDData(fileBuffer) {
        logger_1.default.info('Starting PSD data extraction');
        try {
            const instance = await node_1.default.init({
                license: process.env.CESDK_LICENSE || '',
                userId: process.env.CESDK_USER_ID || 'default-user',
                callbacks: {
                    onAssetResolve: {
                        typeface: this.customFontResolver,
                    },
                },
            });
            try {
                instance.asset.addLocalSource('ly.img.google-fonts', {
                    type: 'ly.img.asset.typeface',
                    payload: {
                        typefaces: []
                    }
                });
                const psdArrayBuffer = fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength);
                logger_1.default.info(`PSD ArrayBuffer size: ${psdArrayBuffer.byteLength} bytes`);
                const psdParser = await psd_importer_1.PSDParser.fromFile(instance, psdArrayBuffer, (0, psd_importer_1.createPNGJSEncodeBufferToPNG)(pngjs_1.PNG));
                await psdParser.parse();
                const extractedData = {};
                const allBlocks = instance.block.findAll();
                for (const blockId of allBlocks) {
                    const name = instance.block.getName(blockId);
                    const type = instance.block.getType(blockId);
                    if (name) {
                        const layerData = {
                            type,
                            name,
                        };
                        const blockProperties = instance.block.findAllProperties(blockId);
                        for (const propPath of blockProperties) {
                            try {
                                let value;
                                if (propPath.includes('color')) {
                                    value = instance.block.getColor(blockId, propPath);
                                }
                                else if (propPath.includes('text') || propPath.includes('uri') || propPath.includes('name') || propPath.includes('type') || propPath.includes('identifier')) {
                                    value = instance.block.getString(blockId, propPath);
                                }
                                else if (propPath.includes('size') || propPath.includes('width') || propPath.includes('height') || propPath.includes('x') || propPath.includes('y') || propPath.includes('weight') || propPath.includes('opacity')) {
                                    value = instance.block.getFloat(blockId, propPath);
                                }
                                else if (propPath.includes('enabled') || propPath.includes('visible') || propPath.includes('clipped')) {
                                    value = instance.block.getBool(blockId, propPath);
                                }
                                else {
                                    try {
                                        value = instance.block.getString(blockId, propPath);
                                    }
                                    catch (e) {
                                        try {
                                            value = instance.block.getFloat(blockId, propPath);
                                        }
                                        catch (e) {
                                            continue;
                                        }
                                    }
                                }
                                layerData[propPath] = value;
                            }
                            catch (e) {
                                logger_1.default.debug(`Could not extract property ${propPath} for ${name}: ${e instanceof Error ? e.message : String(e)}`);
                            }
                        }
                        try {
                            const fillId = instance.block.getFill(blockId);
                            if (fillId) {
                                layerData.fill = {};
                                const fillProperties = instance.block.findAllProperties(fillId);
                                for (const fillPropPath of fillProperties) {
                                    try {
                                        let fillValue;
                                        if (fillPropPath.includes('color')) {
                                            fillValue = instance.block.getColor(fillId, fillPropPath);
                                        }
                                        else if (fillPropPath.includes('uri') || fillPropPath.includes('type')) {
                                            fillValue = instance.block.getString(fillId, fillPropPath);
                                        }
                                        else {
                                            try {
                                                fillValue = instance.block.getString(fillId, fillPropPath);
                                            }
                                            catch (e) {
                                                try {
                                                    fillValue = instance.block.getFloat(fillId, fillPropPath);
                                                }
                                                catch (e) {
                                                    continue;
                                                }
                                            }
                                        }
                                        layerData.fill[fillPropPath] = fillValue;
                                    }
                                    catch (e) {
                                        logger_1.default.debug(`Could not extract fill property ${fillPropPath} for ${name}: ${e instanceof Error ? e.message : String(e)}`);
                                    }
                                }
                            }
                        }
                        catch (e) {
                            logger_1.default.debug(`Could not extract fill for ${name}: ${e instanceof Error ? e.message : String(e)}`);
                        }
                        extractedData[name] = layerData;
                    }
                }
                logger_1.default.info(`PSD data extraction completed. Found ${Object.keys(extractedData).length} layers`);
                return extractedData;
            }
            finally {
                await instance.dispose();
            }
        }
        catch (error) {
            logger_1.default.error('Error extracting PSD data:', error);
            throw new Error('Failed to extract PSD data');
        }
    }
    async generateSingleImage(psdBuffer, layerData, outputPath) {
        logger_1.default.info(`Starting image generation for: ${outputPath}`);
        try {
            const instance = await node_1.default.init({
                license: process.env.CESDK_LICENSE || '',
                userId: process.env.CESDK_USER_ID || 'default-user',
                callbacks: {
                    onAssetResolve: {
                        typeface: this.customFontResolver,
                    },
                },
            });
            try {
                instance.asset.addLocalSource('ly.img.google-fonts', {
                    type: 'ly.img.asset.typeface',
                    payload: {
                        typefaces: []
                    }
                });
                const psdArrayBuffer = psdBuffer.buffer.slice(psdBuffer.byteOffset, psdBuffer.byteOffset + psdBuffer.byteLength);
                logger_1.default.info(`PSD ArrayBuffer size: ${psdArrayBuffer.byteLength} bytes`);
                const psdParser = await psd_importer_1.PSDParser.fromFile(instance, psdArrayBuffer, (0, psd_importer_1.createPNGJSEncodeBufferToPNG)(pngjs_1.PNG));
                await psdParser.parse();
                await this.applyLayerModifications(instance, layerData);
                const pageBlock = instance.block.findByType('page')[0];
                if (!pageBlock) {
                    throw new Error('No page block found in scene');
                }
                const result = await instance.block.export(pageBlock, 'image/png');
                const imageBuffer = Buffer.from(await result.arrayBuffer());
                const outputDir = path_1.default.dirname(outputPath);
                if (!fs_1.default.existsSync(outputDir)) {
                    fs_1.default.mkdirSync(outputDir, { recursive: true });
                }
                fs_1.default.writeFileSync(outputPath, imageBuffer);
                if (fs_1.default.existsSync(outputPath)) {
                    logger_1.default.info(`Image generated successfully: ${outputPath}`);
                    return {
                        index: 0,
                        success: true,
                        outputPath,
                        message: 'Image generated successfully',
                    };
                }
                else {
                    throw new Error('File was not created');
                }
            }
            finally {
                await instance.dispose();
            }
        }
        catch (error) {
            logger_1.default.error(`Error generating image ${outputPath}:`, error);
            return {
                index: 0,
                success: false,
                message: 'Failed to generate image',
                error: error instanceof Error ? error.message : 'Unknown error',
            };
        }
    }
    async applyLayerModifications(instance, layerData) {
        const allBlocks = [
            ...(await instance.block.findByKind('//ly.img.ubq/text')),
            ...(await instance.block.findByKind('//ly.img.ubq/graphic')),
        ];
        for (const blockId of allBlocks) {
            const blockName = await instance.block.getName(blockId);
            if (!blockName || !layerData[blockName])
                continue;
            const modifications = layerData[blockName];
            try {
                if (modifications.text !== undefined) {
                    await instance.block.setString(blockId, 'text/text', modifications.text);
                }
                if (modifications.fontSize !== undefined) {
                    await instance.block.setFloat(blockId, 'text/fontSize', modifications.fontSize);
                }
                if (modifications.fill && typeof modifications.fill === 'object' && 'r' in modifications.fill) {
                    const fillBlock = await instance.block.getFill(blockId);
                    if (fillBlock) {
                        await instance.block.setFloat(fillBlock, 'fill/solid/color/r', modifications.fill.r);
                        await instance.block.setFloat(fillBlock, 'fill/solid/color/g', modifications.fill.g);
                        await instance.block.setFloat(fillBlock, 'fill/solid/color/b', modifications.fill.b);
                        await instance.block.setFloat(fillBlock, 'fill/solid/color/a', modifications.fill.a);
                    }
                }
                if (modifications.transform) {
                    await instance.block.setFloat(blockId, 'transform/x', modifications.transform.x);
                    await instance.block.setFloat(blockId, 'transform/y', modifications.transform.y);
                    await instance.block.setFloat(blockId, 'transform/width', modifications.transform.width);
                    await instance.block.setFloat(blockId, 'transform/height', modifications.transform.height);
                }
                logger_1.default.debug(`Applied modifications to layer: ${blockName}`);
            }
            catch (error) {
                logger_1.default.warn(`Failed to apply modifications to layer ${blockName}:`, error);
            }
        }
    }
}
exports.PSDService = PSDService;
//# sourceMappingURL=PSDService.js.map