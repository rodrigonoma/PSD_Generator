/**
 * Simple test script to validate AI endpoint functionality
 */

const AIService = require('./src/services/AIService');

// Test AI service configuration
async function testAIService() {
  console.log('🧪 Testing AI Service...');
  
  try {
    const aiService = AIService.default;
    
    // Check if AI service is available
    const isAvailable = await aiService.isAvailable();
    console.log('✅ AI Service available:', isAvailable);
    
    if (!isAvailable) {
      console.log('⚠️  AI Service not available. Please set OPENAI_API_KEY in .env file');
      return;
    }
    
    // Test connection
    const canConnect = await aiService.testConnection();
    console.log('✅ AI Service connection:', canConnect ? 'SUCCESS' : 'FAILED');
    
    if (canConnect) {
      console.log('🎉 AI Service is ready for use!');
    }
    
  } catch (error) {
    console.error('❌ AI Service test failed:', error.message);
  }
}

// Test mock PSD analysis
function testPSDAnalysis() {
  console.log('\n🧪 Testing PSD Analysis conversion...');
  
  const { PSDService } = require('./src/services/PSDService');
  const psdService = new PSDService();
  
  // Mock extracted data in new format
  const mockExtractedData = {
    layers: {
      '_frase1': {
        type: '//ly.img.ubq/text',
        name: '_frase1', 
        'text/text': 'Região em crescimento com alta valorização',
        fontSize: 24,
        'text/fontWeight': 'bold',
        fill: { r: 0, g: 0, b: 0, a: 1 },
        'position/x': 50,
        'position/y': 100
      },
      '_valor01': {
        type: '//ly.img.ubq/text',
        name: '_valor01',
        'text/text': 'R$ 450.000',
        fontSize: 32,
        'text/fontWeight': 'bold',
        fill: { r: 255, g: 0, b: 0, a: 1 },
        'position/x': 50,
        'position/y': 200
      },
      '_cor': {
        type: '//ly.img.ubq/graphic', 
        name: '_cor',
        'fill/solid/color': { r: 255, g: 255, b: 255, a: 1 }
      }
    },
    dimensions: { width: 1080, height: 1080 }
  };
  
  try {
    const aiAnalysis = psdService.convertToAIAnalysis(mockExtractedData);
    
    console.log('✅ AI Analysis conversion successful');
    console.log('📊 Analysis summary:');
    console.log(`   - Text layers: ${aiAnalysis.textLayers.length}`);
    console.log(`   - Graphic layers: ${aiAnalysis.graphicLayers.length}`);
    console.log(`   - Visual hierarchy: ${aiAnalysis.layoutStructure.hierarchy.join(' → ')}`);
    console.log(`   - Visual weight: ${aiAnalysis.layoutStructure.visualWeight}`);
    
    // Display text layers
    console.log('\n📝 Text layers found:');
    aiAnalysis.textLayers.forEach(layer => {
      console.log(`   - ${layer.id}: "${layer.content}" (${layer.type}, ${layer.context})`);
    });
    
  } catch (error) {
    console.error('❌ PSD Analysis conversion failed:', error.message);
  }
}

// Run tests
async function runTests() {
  console.log('🚀 Starting AI Integration Tests\n');
  
  await testAIService();
  testPSDAnalysis();
  
  console.log('\n✨ Tests completed!');
  console.log('\n📋 Next steps:');
  console.log('1. Set OPENAI_API_KEY in .env file');
  console.log('2. Test the endpoint: POST /api/v2/ai-generate-variations');
  console.log('3. Upload a PSD with campaign parameters');
}

// Only run if called directly
if (require.main === module) {
  runTests().catch(console.error);
}

module.exports = { testAIService, testPSDAnalysis };