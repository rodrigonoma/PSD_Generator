# 🏢 Sistema Multi-Tenant - Guia de Teste

## ✅ Sistema Implementado com Sucesso!

O sistema multi-tenant baseado em subdomínio está funcionando perfeitamente. Aqui está como testar:

### 🔧 **Configuração para Desenvolvimento**

1. **Abra o navegador** em: `http://localhost:3000`

2. **No console do navegador** (F12), execute um dos comandos para definir o tenant:

```javascript
// Testar Construpar
localStorage.setItem('dev_tenant', 'construpar');
window.location.reload();

// Testar BP8
localStorage.setItem('dev_tenant', 'bp8');
window.location.reload();

// Testar Hypnobox
localStorage.setItem('dev_tenant', 'hypnobox');
window.location.reload();

// Testar Demo
localStorage.setItem('dev_tenant', 'demo');
window.location.reload();
```

### 🔑 **Credenciais de Login por Tenant**

| Tenant | Email | Senha | Tema |
|--------|--------|--------|--------|
| **construpar** | admin@construpar.com | admin123 | Azul |
| **bp8** | admin_bp8@bp8.com | admin123 | Verde |
| **hypnobox** | admin@hypnobox.com.br | admin123 | Roxo |
| **demo** | admin@demo.com | admin123 | Vermelho |

### 🎨 **Funcionalidades por Tenant**

#### **Construpar**
- ✅ Registro permitido
- ✅ Preços visíveis
- ✅ Relatórios disponíveis
- 📁 Tamanho máximo: 50MB
- 🎨 Tema: Azul (#1e40af)

#### **BP8**
- ❌ Registro desabilitado
- ❌ Preços ocultos
- ✅ Relatórios disponíveis
- 📁 Tamanho máximo: 25MB
- 🎨 Tema: Verde (#059669)

#### **Hypnobox**
- ✅ Registro permitido
- ✅ Preços visíveis
- ✅ Relatórios disponíveis
- 📁 Tamanho máximo: 100MB
- 🎨 Tema: Roxo (#7c3aed)

#### **Demo**
- ✅ Registro permitido
- ✅ Preços visíveis
- ✅ Relatórios disponíveis
- 📁 Tamanho máximo: 10MB
- 🎨 Tema: Vermelho (#dc2626)

### 🔍 **O que Observar**

1. **Título da Página**: Muda conforme o tenant
2. **Cores do Sistema**: Cada tenant tem sua paleta
3. **Logo**: Pode ser diferente por tenant
4. **Funcionalidades**: Variam conforme configuração
5. **Dados Isolados**: Cada tenant vê apenas seus dados

### 🧪 **Testando Isolamento de Dados**

1. Faça login no tenant **construpar**
2. Carregue um PSD e gere imagens
3. Mude para tenant **bp8** (usando localStorage)
4. Faça login no bp8
5. **Verifique**: Os dados do construpar não aparecem no bp8!

### 🌐 **Em Produção**

O sistema detectará automaticamente o tenant pela URL:
- `https://construpar.hypnobox.bp.com.br` → Construpar
- `https://bp8.hypnobox.bp.com.br` → BP8
- `https://hypnobox.hypnobox.bp.com.br` → Hypnobox

### 🛠️ **Funcionalidades Implementadas**

✅ **Detecção de Tenant por Subdomínio**  
✅ **Isolamento Completo de Dados**  
✅ **Autenticação Multi-Tenant**  
✅ **Configuração Visual por Tenant**  
✅ **Seletor de Tenant (Desenvolvimento)**  
✅ **Validação de Token com Tenant**  
✅ **Logs de Auditoria Isolados**  
✅ **Bancos de Dados Separados**  

### 🚨 **Limpeza de Cache**

Se tiver problemas com tokens inválidos, execute no console:

```javascript
// Limpar tudo e recomeçar
localStorage.clear();
sessionStorage.clear();
window.location.reload();
```

### 📊 **Estrutura de Bancos**

- `hb_construpar_bp` → Dados da Construpar
- `hb_bp8_bp` → Dados da BP8
- `hb_hypnobox_bp` → Dados da Hypnobox
- `hb_demo_bp` → Dados do Demo

Cada banco tem schema idêntico mas dados completamente isolados.

---

**🎉 Sistema Multi-Tenant funcionando perfeitamente!**

Cada empresa agora tem seu ambiente completamente isolado e personalizado.