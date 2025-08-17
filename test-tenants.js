#!/usr/bin/env node

/**
 * Script para testar os diferentes tenants localmente
 * Uso: node test-tenants.js [tenant] [endpoint]
 */

const https = require('http');

const tenants = {
  construpar: { email: 'admin@construpar.com', password: 'admin123' },
  bp8: { email: 'admin_bp8@bp8.com', password: 'admin123' },
  hypnobox: { email: 'admin@hypnobox.com.br', password: 'admin123' },
  demo: { email: 'admin@demo.com', password: 'admin123' }
};

const tenant = process.argv[2] || 'demo';
const endpoint = process.argv[3] || '/config';

if (!tenants[tenant]) {
  console.log('Tenants disponíveis:', Object.keys(tenants).join(', '));
  process.exit(1);
}

console.log(`🔍 Testando tenant: ${tenant}`);
console.log(`📍 Endpoint: ${endpoint}`);
console.log(`👤 Admin: ${tenants[tenant].email}`);
console.log('');

// Função para fazer requisição HTTP
function makeRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            data: JSON.parse(data)
          });
        } catch (e) {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            data: data
          });
        }
      });
    });
    
    req.on('error', reject);
    
    if (options.body) {
      req.write(options.body);
    }
    
    req.end();
  });
}

async function testTenant() {
  try {
    // 1. Testar configuração
    console.log('1️⃣  Testando configuração...');
    const config = await makeRequest(`http://localhost:3000/config`, {
      method: 'GET',
      headers: {
        'x-tenant': tenant,
        'Content-Type': 'application/json'
      }
    });
    
    console.log(`   Status: ${config.status}`);
    if (config.data.success) {
      console.log(`   Empresa: ${config.data.data.empresa}`);
      console.log(`   Nome: ${config.data.data.tenant.displayName}`);
      console.log(`   Tema: ${config.data.data.tenant.theme}`);
    }
    console.log('');

    // 2. Testar login
    console.log('2️⃣  Testando login...');
    const login = await makeRequest(`http://localhost:3000/api/auth/login`, {
      method: 'POST',
      headers: {
        'x-tenant': tenant,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: tenants[tenant].email,
        password: tenants[tenant].password
      })
    });
    
    console.log(`   Status: ${login.status}`);
    if (login.data.success) {
      console.log(`   ✅ Login realizado com sucesso!`);
      console.log(`   👤 Usuário: ${login.data.data.user.firstName} ${login.data.data.user.lastName}`);
      console.log(`   🏢 Empresa: ${login.data.data.user.empresa}`);
      console.log(`   🎭 Role: ${login.data.data.user.role}`);
      
      const token = login.data.data.token;
      
      // 3. Testar endpoint protegido
      if (endpoint !== '/config') {
        console.log('');
        console.log(`3️⃣  Testando endpoint protegido: ${endpoint}`);
        const protected = await makeRequest(`http://localhost:3000${endpoint}`, {
          method: 'GET',
          headers: {
            'x-tenant': tenant,
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        
        console.log(`   Status: ${protected.status}`);
        if (protected.data.success) {
          console.log(`   ✅ Acesso autorizado!`);
        } else {
          console.log(`   ❌ ${protected.data.message}`);
        }
      }
    } else {
      console.log(`   ❌ Erro no login: ${login.data.message}`);
    }

  } catch (error) {
    console.error('❌ Erro:', error.message);
  }
}

testTenant();