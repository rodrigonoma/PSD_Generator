const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function seedCosts() {
  console.log('🌱 Seeding cost rules...');

  try {
    // Create default cost rules for different operations
    const costRules = [
      {
        operationType: 'extractPSDData',
        costType: 'PER_OPERATION',
        realCost: 0.26,  // What you pay to CE.SDK provider
        customerCost: 0.78,  // What you charge the customer  
        currency: 'BRL',
        description: 'Cost per PSD extraction operation - includes layer analysis and metadata processing',
        validFrom: new Date(),
      },
      {
        operationType: 'generateImagesBatch', 
        costType: 'PER_IMAGE',
        realCost: 0.10,  // What you pay per image
        customerCost: 0.42,  // What you charge per image
        currency: 'BRL',
        minCost: 0.52,
        maxCost: 26.00,
        volumeDiscountThreshold: 50,
        volumeDiscountPercentage: 15.0,
        description: 'Cost per image in batch generation - volume discounts available for 50+ images',
        validFrom: new Date(),
      },
      {
        operationType: 'generateSingleImage',
        costType: 'PER_OPERATION', 
        realCost: 0.16,
        customerCost: 0.62,
        currency: 'BRL',
        description: 'Cost per single image generation',
        validFrom: new Date(),
      },
      {
        operationType: 'fileProcessing',
        costType: 'PER_MB',
        realCost: 0.005,  // R$0.005 per MB
        customerCost: 0.021,  // R$0.021 per MB charged to customer
        currency: 'BRL',
        minCost: 0.05,
        description: 'File processing cost based on file size in MB',
        validFrom: new Date(),
      }
    ];

    for (const rule of costRules) {
      await prisma.operationCost.upsert({
        where: {
          operationType_validFrom_isActive: {
            operationType: rule.operationType,
            validFrom: rule.validFrom,
            isActive: true
          }
        },
        update: rule,
        create: rule
      });
      
      console.log(`✅ Created/updated cost rule for ${rule.operationType} (${rule.costType})`);
    }

    console.log('🎉 Cost rules seeded successfully!');
    
    // Show current profit margins
    const allRules = await prisma.operationCost.findMany({
      where: { isActive: true }
    });
    
    console.log('\n💰 Current Profit Margins:');
    allRules.forEach(rule => {
      const profit = Number(rule.customerCost) - Number(rule.realCost);
      const margin = (profit / Number(rule.customerCost)) * 100;
      console.log(`   ${rule.operationType}: ${margin.toFixed(1)}% margin (Real: R$${rule.realCost}, Customer: R$${rule.customerCost}, Profit: R$${profit.toFixed(4)})`);
    });
    
  } catch (error) {
    console.error('❌ Error seeding costs:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

seedCosts()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });