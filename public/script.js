/**
 * Business Performance Studio by Hypnobox
 * Advanced PSD automation for business performance
 */

class PSDGeneratorApp {
    constructor() {
        this.state = {
            currentStep: 1,
            uploadedFile: null,
            psdLayers: {},
            allImagesData: [],
            currentImageIndex: 0,
            selectedLayerName: null,
            isProcessing: false,
            isAuthenticated: false,
            user: null,
            authConfig: null,
            token: null,
            reportsCurrentPage: 1,
        };

        this.elements = {};
        this.init();
    }

    /**
     * Initialize the application
     */
    async init() {
        this.cacheElements();
        this.bindEvents();
        
        // Initialize authentication
        await this.initAuthentication();
    }

    /**
     * Cache DOM elements for better performance
     */
    cacheElements() {
        this.elements.mainContainer = document.querySelector('.main-container');
        this.elements.loadingOverlay = document.getElementById('loading-overlay');
        this.elements.loadingText = document.getElementById('loading-text');
        this.elements.loadingSubtitle = document.getElementById('loading-subtitle');
        this.elements.loginScreen = document.getElementById('login-screen');
        this.elements.loginCloseBtn = document.getElementById('login-close-btn');
        this.elements.loginTitle = document.getElementById('login-title');
        this.elements.loginSubtitle = document.getElementById('login-subtitle');
        this.elements.loginFormContainer = document.getElementById('login-form-container');
        this.elements.loginForm = document.getElementById('login-form');
        this.elements.registerToggle = document.getElementById('register-toggle');
        this.elements.showRegister = document.getElementById('show-register');
        this.elements.registerFormContainer = document.getElementById('register-form-container');
        this.elements.registerForm = document.getElementById('register-form');
        this.elements.showLogin = document.getElementById('show-login');
        this.elements.crmIntegrationInfo = document.getElementById('crm-integration-info');
        this.elements.crmStatus = document.getElementById('crm-status');
        this.elements.toastContainer = document.getElementById('toast-container');
        this.elements.stepIndicators = document.querySelectorAll('.step');
        this.elements.stepContents = document.querySelectorAll('.step-content');
        this.elements.chooseFileBtn = document.getElementById('choose-file-btn');
        this.elements.psdUpload = document.getElementById('psd-upload');
        this.elements.uploadZone = document.getElementById('upload-zone');
        this.elements.filePreview = document.getElementById('file-preview');
        this.elements.analyzePsdBtn = document.getElementById('analyze-psd');
        this.elements.fileName = document.getElementById('file-name');
        this.elements.fileSize = document.getElementById('file-size');
        this.elements.removeFileBtn = document.getElementById('remove-file');
        this.elements.imageQuantity = document.getElementById('image-quantity');
        this.elements.imageSelectorButtons = document.getElementById('image-selector-buttons');
        this.elements.layersCount = document.getElementById('layers-count');
        this.elements.psdLayers = document.getElementById('psd-layers');
        this.elements.proceedToEditBtn = document.getElementById('proceed-to-edit');
        this.elements.selectedLayerProperties = document.getElementById('selected-layer-properties');
        this.elements.generateButton = document.getElementById('generate-button');
        this.elements.resultsContainer = document.getElementById('results-container');
        this.elements.generateMoreBtn = document.getElementById('generate-more');
        this.elements.downloadAllBtn = document.getElementById('download-all');
        // Reports
        this.elements.reportsSection = document.getElementById('reports-section');
        this.elements.reportsTableContainer = document.getElementById('reports-table-container');
        this.elements.reportsPaginationContainer = document.getElementById('reports-pagination-container');
        this.elements.exportExcelBtn = document.getElementById('export-excel-btn');
        this.elements.exportPdfBtn = document.getElementById('export-pdf-btn');

        // ... (rest of cacheElements code) ...
    }

    /**
     * Bind event listeners
     */
    bindEvents() {
        // ... (existing bindEvents code before menu events) ...
        // Menu events
        this.elements.reportsBtn?.addEventListener('click', (e) => this.handleReports(e));
        this.elements.logoutBtn?.addEventListener('click', (e) => this.handleLogout(e));

        // Login/Register events
        this.elements.loginForm?.addEventListener('submit', (e) => this.handleLogin(e));
        this.elements.registerForm?.addEventListener('submit', (e) => this.handleRegister(e));
        this.elements.loginCloseBtn?.addEventListener('click', () => this.hideLoginScreen());
        this.elements.showRegister?.addEventListener('click', (e) => this.showRegisterForm(e));
        this.elements.showLogin?.addEventListener('click', (e) => this.showLoginForm(e));

        // File upload events
        this.elements.chooseFileBtn?.addEventListener('click', () => this.elements.psdUpload.click());
        this.elements.psdUpload?.addEventListener('change', (e) => this.handleFileSelect(e));
        this.elements.uploadZone?.addEventListener('dragover', (e) => this.handleDragOver(e));
        this.elements.uploadZone?.addEventListener('dragleave', (e) => this.handleDragLeave(e));
        this.elements.uploadZone?.addEventListener('drop', (e) => this.handleFileDrop(e));
        this.elements.removeFileBtn?.addEventListener('click', () => this.removeFile());
        this.elements.analyzePsdBtn?.addEventListener('click', () => this.analyzePsd());
        this.elements.proceedToEditBtn?.addEventListener('click', () => this.proceedToEdit());
        this.elements.generateButton?.addEventListener('click', () => this.generateImages());
        this.elements.generateMoreBtn?.addEventListener('click', () => this.showStep(1));
        this.elements.downloadAllBtn?.addEventListener('click', () => this.downloadAllImages());

        // Quantity change events
        document.querySelectorAll('.quantity-btn').forEach(button => {
            button.addEventListener('click', (e) => this.handleQuantityChange(e));
        });
        this.elements.imageQuantity?.addEventListener('change', () => this.updateImageEditors());

        // Reports events

        // ... (rest of bindEvents code) ...
    }

    /**
     * Handle reports button click
     */
    handleReports(e) {
        e.preventDefault();
        this.elements.processSection.classList.add('hidden');
        this.elements.reportsSection.classList.remove('hidden');
        this.renderReportsTable(this.state.reportsCurrentPage);
    }

    /**
     * Render reports table
     */
    async renderReportsTable(page = 1) {
        this.state.reportsCurrentPage = page;
        this.showLoading('Carregando relatório...');
        try {
            const response = await this.makeAuthenticatedRequest(`/api/v2/reports/usage?page=${page}&pageSize=15`);
            const result = await response.json();

            if (!result.success) {
                throw new Error(result.message || 'Falha ao carregar dados do relatório');
            }

            const { data, ...paginationInfo } = result.data;
            const tableContainer = this.elements.reportsTableContainer;

            if (data.length === 0) {
                tableContainer.innerHTML = '<div class="empty-state"><p>Nenhum dado de uso encontrado.</p></div>';
                this.elements.reportsPaginationContainer.innerHTML = '';
                return;
            }

            const table = document.createElement('table');
            table.className = 'reports-table';

            const thead = table.createTHead();
            const headerRow = thead.insertRow();
            const headers = ['Usuário', 'Operação', 'Data', 'Status'];
            headers.forEach(text => {
                const th = document.createElement('th');
                th.textContent = text;
                headerRow.appendChild(th);
            });

            const tbody = table.createTBody();
            data.forEach(row => {
                const tr = tbody.insertRow();
                tr.innerHTML = `
                    <td>${row.user}</td>
                    <td>${row.operation}</td>
                    <td>${new Date(row.timestamp).toLocaleString('pt-BR')}</td>
                    <td>
                        <span class="status-badge ${row.status.toLowerCase() === 'success' ? 'success' : 'failed'}">
                            ${row.status}
                        </span>
                    </td>
                `;
            });

            tableContainer.innerHTML = '';
            tableContainer.appendChild(table);
            this.renderPaginationControls(paginationInfo);

        } catch (error) {
            this.showToast(error.message, 'error');
            this.elements.reportsTableContainer.innerHTML = '<div class="empty-state"><p>Erro ao carregar relatório.</p></div>';
        } finally {
            this.hideLoading();
            feather.replace();
        }
    }

    /**
     * Render pagination controls
     */
    renderPaginationControls({ total, page, pageSize, totalPages }) {
        const paginationContainer = this.elements.reportsPaginationContainer;
        paginationContainer.innerHTML = '';

        if (totalPages <= 1) return;

        const prevBtn = document.createElement('button');
        prevBtn.textContent = 'Anterior';
        prevBtn.className = 'pagination-btn';
        prevBtn.disabled = page === 1;
        prevBtn.addEventListener('click', () => this.renderReportsTable(page - 1));

        const nextBtn = document.createElement('button');
        nextBtn.textContent = 'Próximo';
        nextBtn.className = 'pagination-btn';
        nextBtn.disabled = page === totalPages;
        nextBtn.addEventListener('click', () => this.renderReportsTable(page + 1));

        const pageInfo = document.createElement('span');
        pageInfo.className = 'pagination-info';
        pageInfo.textContent = `Página ${page} de ${totalPages}`;

        paginationContainer.appendChild(prevBtn);
        paginationContainer.appendChild(pageInfo);
        paginationContainer.appendChild(nextBtn);
    }

    /**
     * Handle export button click
     */
    handleExport(e, format) {
        e.preventDefault();
        const url = `/api/v2/reports/usage/export?format=${format}`;
        window.open(url, '_blank');
    }

    // ... (rest of the class methods) ...

    /**
     * Initialize authentication system
     */
    async initAuthentication() {
        this.elements.mainContainer.classList.add('hidden');
        try {
            // Get auth configuration
            await this.loadAuthConfig();
            
            // Check for existing token or CRM token
            await this.checkAuthentication();
        } catch (error) {
            console.error('Error initializing authentication:', error);
            this.showLoginScreen();
        }
    }

    /**
     * Load authentication configuration from server
     */
    async loadAuthConfig() {
        try {
            const response = await fetch('/api/auth/config');
            const result = await response.json();
            
            if (result.success) {
                this.state.authConfig = result.data;
                console.log('Auth config loaded:', this.state.authConfig);
            } else {
                throw new Error('Failed to load auth config');
            }
        } catch (error) {
            console.error('Failed to load auth config:', error);
            // Default to standalone mode
            this.state.authConfig = {
                authMode: 'standalone',
                enableLocalAuth: true,
                enableCrmAuth: false
            };
        }
    }

    /**
     * Check current authentication status
     */
    async checkAuthentication() {
        // 1. Check for CRM token in URL params (caso de integração CRM)
        const urlParams = new URLSearchParams(window.location.search);
        const crmToken = urlParams.get('token') || urlParams.get('auth_token');
        
        if (crmToken) {
            console.log('Found CRM token in URL');
            await this.validateCrmToken(crmToken);
            return;
        }

        // 2. Check for local token in localStorage
        const localToken = localStorage.getItem('auth_token');
        if (localToken) {
            console.log('Found local token');
            await this.validateLocalToken(localToken);
            return;
        }

        // 3. Check if we're in CRM-only mode
        if (this.state.authConfig?.authMode === 'crm' && !this.state.authConfig?.enableLocalAuth) {
            this.showCrmIntegrationInfo();
            return;
        }

        // 4. No authentication found - show login
        this.showLoginScreen();
    }

    /**
     * Validate CRM token
     */
    async validateCrmToken(token) {
        try {
            const response = await fetch('/api/auth/verify', {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            const result = await response.json();

            if (result.success) {
                this.state.isAuthenticated = true;
                this.state.user = result.data.user;
                this.state.token = token;
                
                // Store token locally for future requests
                localStorage.setItem('auth_token', token);
                
                this.showToast(`Bem-vindo, ${this.state.user.username || this.state.user.email}!`, 'success');
                this.hideLoginScreen();
                this.elements.mainContainer.classList.remove('hidden');
                this.showStep(1);
            } else {
                throw new Error(result.message || 'Token CRM inválido');
            }
        } catch (error) {
            console.error('CRM token validation failed:', error);
            this.showToast('Token do CRM inválido. Faça login novamente.', 'error');
            
            // Remove invalid token and show login
            localStorage.removeItem('auth_token');
            this.showLoginScreen();
        }
    }

    /**
     * Validate local token
     */
    async validateLocalToken(token) {
        try {
            const response = await fetch('/api/auth/verify', {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            const result = await response.json();

            if (result.success) {
                this.state.isAuthenticated = true;
                this.state.user = result.data.user;
                this.state.token = token;
                
                this.showToast(`Bem-vindo de volta, ${this.state.user.username || this.state.user.email}!`, 'success');
                this.hideLoginScreen();
                this.elements.mainContainer.classList.remove('hidden');
                this.showStep(1);
            } else {
                throw new Error(result.message || 'Token inválido');
            }
        } catch (error) {
            console.error('Local token validation failed:', error);
            
            // Remove invalid token and show login
            localStorage.removeItem('auth_token');
            this.showLoginScreen();
        }
    }

    /**
     * Show login screen
     */
    showLoginScreen() {
        this.elements.mainContainer.classList.add('hidden');
        this.elements.loginScreen.classList.remove('hidden');
        document.body.classList.add('modal-open');
        
        // Configure login screen based on auth mode
        if (this.state.authConfig?.authMode === 'hybrid') {
            this.elements.loginTitle.textContent = 'PSD Generator - Login';
            this.elements.loginSubtitle.textContent = 'Acesso via CRM ou conta local';
        } else if (this.state.authConfig?.authMode === 'crm') {
            this.showCrmIntegrationInfo();
            return;
        } else {
            this.elements.loginTitle.textContent = 'PSD Generator';
            this.elements.loginSubtitle.textContent = 'Faça login para continuar';
        }

        this.showLoginForm();
    }

    /**
     * Hide login screen
     */
    hideLoginScreen() {
        this.elements.loginScreen.classList.add('hidden');
        document.body.classList.remove('modal-open');
    }

    /**
     * Show CRM integration info
     */
    showCrmIntegrationInfo() {
        this.elements.loginFormContainer.classList.add('hidden');
        this.elements.registerFormContainer.classList.add('hidden');
        this.elements.crmIntegrationInfo.classList.remove('hidden');
        
        // Update CRM status
        const statusIndicator = this.elements.crmStatus.querySelector('.status-indicator');
        const statusText = this.elements.crmStatus.querySelector('.status-text');
        
        statusIndicator.style.backgroundColor = '#ff6b6b';
        statusText.textContent = 'Token CRM não encontrado';
        
        this.showToast('Este módulo deve ser acessado através do CRM.', 'warning');
    }

    /**
     * Show login form
     */
    showLoginForm(e) {
        if (e) e.preventDefault();
        
        this.elements.loginFormContainer.classList.remove('hidden');
        this.elements.registerFormContainer.classList.add('hidden');
        this.elements.crmIntegrationInfo.classList.add('hidden');
    }

    /**
     * Show register form
     */
    showRegisterForm(e) {
        if (e) e.preventDefault();
        
        this.elements.loginFormContainer.classList.add('hidden');
        this.elements.registerFormContainer.classList.remove('hidden');
        this.elements.crmIntegrationInfo.classList.add('hidden');
    }

    /**
     * Handle login form submission
     */
    async handleLogin(e) {
        e.preventDefault();
        
        const formData = new FormData(this.elements.loginForm);
        const loginData = {
            email: formData.get('email'),
            password: formData.get('password')
        };

        if (!loginData.email || !loginData.password) {
            this.showToast('Preencha todos os campos', 'error');
            return;
        }

        const loginBtn = this.elements.loginForm.querySelector('#login-btn');
        const originalText = loginBtn.innerHTML;
        loginBtn.innerHTML = '<span>Entrando...</span>';
        loginBtn.disabled = true;

        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(loginData)
            });

            const result = await response.json();

            if (result.success) {
                this.state.isAuthenticated = true;
                this.state.user = result.data.user;
                this.state.token = result.data.token;
                
                // Store token
                localStorage.setItem('auth_token', this.state.token);
                
                this.showToast(`Bem-vindo, ${this.state.user.username || this.state.user.email}!`, 'success');
                this.hideLoginScreen();
                this.elements.mainContainer.classList.remove('hidden');
                this.showStep(1);
            } else {
                throw new Error(result.message || 'Erro no login');
            }
        } catch (error) {
            console.error('Login failed:', error);
            this.showToast(error.message || 'Erro ao fazer login. Verifique suas credenciais.', 'error');
        } finally {
            loginBtn.innerHTML = originalText;
            loginBtn.disabled = false;
        }
    }

    /**
     * Handle register form submission
     */
    async handleRegister(e) {
        e.preventDefault();
        
        const formData = new FormData(this.elements.registerForm);
        const registerData = {
            email: formData.get('email'),
            username: formData.get('username'),
            password: formData.get('password'),
            firstName: formData.get('firstName'),
            lastName: formData.get('lastName'),
            company: formData.get('company')
        };

        if (!registerData.email || !registerData.username || !registerData.password) {
            this.showToast('Preencha os campos obrigatórios', 'error');
            return;
        }

        if (registerData.password.length < 6) {
            this.showToast('A senha deve ter pelo menos 6 caracteres', 'error');
            return;
        }

        const registerBtn = this.elements.registerForm.querySelector('#register-btn');
        const originalText = registerBtn.innerHTML;
        registerBtn.innerHTML = '<span>Criando conta...</span>';
        registerBtn.disabled = true;

        try {
            const response = await fetch('/api/auth/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(registerData)
            });

            const result = await response.json();

            if (result.success) {
                this.state.isAuthenticated = true;
                this.state.user = result.data.user;
                this.state.token = result.data.token;
                
                // Store token
                localStorage.setItem('auth_token', this.state.token);
                
                this.showToast(`Conta criada com sucesso! Bem-vindo, ${this.state.user.username}!`, 'success');
                this.hideLoginScreen();
                this.showStep(1);
            } else {
                throw new Error(result.message || 'Erro no registro');
            }
        } catch (error) {
            console.error('Register failed:', error);
            this.showToast(error.message || 'Erro ao criar conta. Tente novamente.', 'error');
        } finally {
            registerBtn.innerHTML = originalText;
            registerBtn.disabled = false;
        }
    }

    /**
     * Get authorization headers for API requests
     */
    getAuthHeaders() {
        const headers = {
            'Content-Type': 'application/json'
        };
        
        if (this.state.token) {
            headers['Authorization'] = `Bearer ${this.state.token}`;
        }
        
        return headers;
    }

    /**
     * Make authenticated API request
     */
    async makeAuthenticatedRequest(url, options = {}) {
        if (!this.state.isAuthenticated) {
            throw new Error('Usuário não autenticado');
        }

        const defaultOptions = {
            method: 'GET',
            headers: this.getAuthHeaders()
        };

        const requestOptions = { ...defaultOptions, ...options };
        
        // For FormData, don't set Content-Type header
        if (options.body instanceof FormData) {
            delete requestOptions.headers['Content-Type'];
            requestOptions.headers['Authorization'] = `Bearer ${this.state.token}`;
        }

        try {
            const response = await fetch(url, requestOptions);
            
            // Check if token is invalid
            if (response.status === 401) {
                this.handleAuthError();
                throw new Error('Token inválido');
            }
            
            return response;
        } catch (error) {
            if (error.message.includes('Token inválido')) {
                throw error;
            }
            throw new Error('Erro de conexão');
        }
    }

    /**
     * Handle authentication errors
     */
    handleAuthError() {
        this.state.isAuthenticated = false;
        this.state.user = null;
        this.state.token = null;
        localStorage.removeItem('auth_token');
        
        this.elements.mainContainer.classList.add('hidden');
        this.showToast('Sessão expirada. Faça login novamente.', 'warning');
        this.showLoginScreen();
    }

    /**
     * Show specific step in the wizard
     */
    showStep(stepNumber) {
        this.state.currentStep = stepNumber;

        // Update step indicators
        this.elements.stepIndicators.forEach((step, index) => {
            const stepNum = index + 1;
            step.classList.remove('active', 'completed');
            
            if (stepNum === stepNumber) {
                step.classList.add('active');
            } else if (stepNum < stepNumber) {
                step.classList.add('completed');
            }
        });

        // Update step content
        this.elements.stepContents.forEach((content, index) => {
            const stepNum = index + 1;
            content.classList.remove('active');
            
            if (stepNum === stepNumber) {
                content.classList.add('active');
            }
        });

        // Smooth scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    /**
     * Handle drag over event
     */
    handleDragOver(e) {
        e.preventDefault();
        this.elements.uploadZone.classList.add('drag-over');
    }

    /**
     * Handle drag leave event
     */
    handleDragLeave(e) {
        e.preventDefault();
        this.elements.uploadZone.classList.remove('drag-over');
    }

    /**
     * Handle file drop event
     */
    handleFileDrop(e) {
        e.preventDefault();
        this.elements.uploadZone.classList.remove('drag-over');
        
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            this.processFile(files[0]);
        }
    }

    /**
     * Handle file select event
     */
    handleFileSelect(e) {
        const files = e.target.files;
        if (files.length > 0) {
            this.processFile(files[0]);
        }
    }

    /**
     * Process uploaded file
     */
    processFile(file) {
        if (!file.name.toLowerCase().endsWith('.psd')) {
            this.showToast('Por favor, selecione um arquivo PSD válido.', 'error');
            return;
        }

        if (file.size > 50 * 1024 * 1024) { // 50MB
            this.showToast('Arquivo muito grande. Máximo 50MB permitido.', 'error');
            return;
        }

        this.state.uploadedFile = file;
        this.showFilePreview(file);
        this.showToast('Arquivo carregado com sucesso!', 'success');
    }

    /**
     * Show file preview
     */
    showFilePreview(file) {
        this.elements.fileName.textContent = file.name;
        this.elements.fileSize.textContent = this.formatFileSize(file.size);
        
        this.elements.uploadZone.classList.add('hidden');
        this.elements.filePreview.classList.remove('hidden');
    }

    /**
     * Remove uploaded file
     */
    removeFile() {
        this.state.uploadedFile = null;
        this.elements.psdUpload.value = '';
        this.elements.uploadZone.classList.remove('hidden');
        this.elements.filePreview.classList.add('hidden');
        this.showToast('Arquivo removido.', 'info');
    }

    /**
     * Analyze PSD file
     */
    async analyzePsd() {
        if (!this.state.uploadedFile) {
            this.showToast('Nenhum arquivo selecionado.', 'error');
            return;
        }

        this.showLoading('Analisando arquivo PSD...', 'Extraindo camadas e propriedades');

        try {
            const formData = new FormData();
            formData.append('psd-file', this.state.uploadedFile);

            const response = await this.makeAuthenticatedRequest('/api/v2/extract-psd-data', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();

            if (result.success) {
                this.state.psdLayers = result.data;
                this.updateImageEditors();
                this.showStep(2);
                this.showToast('PSD analisado com sucesso!', 'success');
            } else {
                throw new Error(result.message || 'Erro ao analisar PSD');
            }
        } catch (error) {
            console.error('Erro ao analisar PSD:', error);
            this.showToast('Erro ao analisar o arquivo PSD. Tente novamente.', 'error');
        } finally {
            this.hideLoading();
        }
    }

    /**
     * Handle quantity change buttons
     */
    handleQuantityChange(e) {
        const action = e.currentTarget.dataset.action;
        const currentValue = parseInt(this.elements.imageQuantity.value, 10);
        
        if (action === 'increase' && currentValue < 50) {
            this.elements.imageQuantity.value = currentValue + 1;
        } else if (action === 'decrease' && currentValue > 1) {
            this.elements.imageQuantity.value = currentValue - 1;
        }

        this.updateImageEditors();
        
        // Add micro-interaction
        e.currentTarget.style.transform = 'scale(0.95)';
        setTimeout(() => {
            e.currentTarget.style.transform = '';
        }, 100);
    }

    /**
     * Update image editors based on quantity
     */
    updateImageEditors() {
        const quantity = parseInt(this.elements.imageQuantity.value, 10);

        // Initialize allImagesData if quantity changed
        if (this.state.allImagesData.length !== quantity) {
            const newAllImagesData = [];
            for (let i = 0; i < quantity; i++) {
                if (this.state.allImagesData[i]) {
                    newAllImagesData.push(this.state.allImagesData[i]);
                } else {
                    // Initialize with deep copy of original PSD data
                    const initialData = {};
                    for (const layerName in this.state.psdLayers) {
                        initialData[layerName] = JSON.parse(JSON.stringify(this.state.psdLayers[layerName]));
                    }
                    newAllImagesData.push(initialData);
                }
            }
            this.state.allImagesData = newAllImagesData;
        }

        this.renderImageSelectorButtons(quantity);
        this.displayPsdLayers();

        // Ensure current image index is valid
        if (this.state.currentImageIndex >= quantity) {
            this.state.currentImageIndex = 0;
        }

        // Update properties if layer is selected
        if (this.state.selectedLayerName) {
            this.displaySelectedLayerProperties(this.state.selectedLayerName);
        }
    }

    /**
     * Display PSD layers
     */
    displayPsdLayers() {
        const layerCount = Object.keys(this.state.psdLayers).length;
        this.elements.layersCount.textContent = `${layerCount} camadas`;

        if (layerCount === 0) {
            this.elements.psdLayers.innerHTML = `
                <div class="empty-state">
                    <span style="font-size: 2rem;">👁️</span>
                    <p>Nenhuma camada encontrada</p>
                </div>
            `;
            return;
        }

        this.elements.psdLayers.innerHTML = '';
        
        for (const layerName in this.state.psdLayers) {
            const layerElement = document.createElement('div');
            layerElement.className = 'psd-layer-item';
            layerElement.textContent = layerName;
            layerElement.dataset.layerName = layerName;
            
            layerElement.addEventListener('click', () => {
                this.selectLayer(layerName);
            });
            
            this.elements.psdLayers.appendChild(layerElement);
        }
    }

    /**
     * Select a layer
     */
    selectLayer(layerName) {
        // Remove selection from all layers
        document.querySelectorAll('.psd-layer-item').forEach(item => {
            item.classList.remove('selected');
        });

        // Add selection to clicked layer
        const layerElement = document.querySelector(`[data-layer-name="${layerName}"]`);
        if (layerElement) {
            layerElement.classList.add('selected');
        }

        this.state.selectedLayerName = layerName;
        this.displaySelectedLayerProperties(layerName);
    }

    /**
     * Render image selector buttons
     */
    renderImageSelectorButtons(quantity) {
        this.elements.imageSelectorButtons.innerHTML = '';
        
        for (let i = 0; i < quantity; i++) {
            const button = document.createElement('button');
            button.className = 'image-tab';
            button.textContent = i + 1;
            
            if (i === this.state.currentImageIndex) {
                button.classList.add('active');
            }
            
            button.addEventListener('click', () => this.switchImage(i));
            this.elements.imageSelectorButtons.appendChild(button);
        }
    }

    /**
     * Switch to a different image
     */
    switchImage(index) {
        this.state.currentImageIndex = index;

        // Update button states
        document.querySelectorAll('.image-tab').forEach((btn, idx) => {
            btn.classList.toggle('active', idx === index);
        });

        // Re-render properties for selected layer
        if (this.state.selectedLayerName) {
            this.displaySelectedLayerProperties(this.state.selectedLayerName);
        }
    }

    /**
     * Display properties for selected layer
     */
    displaySelectedLayerProperties(layerName) {
        const currentImageData = this.state.allImagesData[this.state.currentImageIndex];
        const layerData = currentImageData[layerName];

        if (!layerData) {
            this.elements.selectedLayerProperties.innerHTML = `
                <div class="empty-state">
                    <span style="font-size: 1.5rem;">⚠️</span>
                    <h4>Propriedades não encontradas</h4>
                    <p>Nenhuma propriedade encontrada para "${layerName}"</p>
                </div>
            `;
            return;
        }

        this.elements.selectedLayerProperties.innerHTML = `
            <h3>Propriedades de "${layerName}"</h3>
        `;

        // Create property inputs based on layer data
        for (const propName in layerData) {
            if (propName === 'type' || propName === 'name') continue;

            const propValue = layerData[propName];
            this.createPropertyInput(propName, propValue, layerName);
        }
    }

    /**
     * Create property input based on value type
     */
    createPropertyInput(propName, propValue, layerName) {
        const group = document.createElement('div');
        group.className = 'property-group';

        if (typeof propValue === 'object' && propValue !== null) {
            if (this.isColorObject(propValue)) {
                this.createColorInput(group, layerName, propName, propValue);
            } else if (this.isPositionObject(propValue)) {
                this.createPositionInput(group, layerName, propName, propValue);
            } else if (propName === 'fill' && propValue['fill/image/imageFileURI']) {
                this.createInputField(group, layerName, 'uri', propValue['fill/image/imageFileURI'], 'text');
            } else {
                // Complex object - show as readonly JSON
                group.innerHTML = `
                    <label>${propName}:</label>
                    <div class="readonly-value">${JSON.stringify(propValue, null, 2)}</div>
                `;
            }
        } else {
            // Simple property
            const inputType = typeof propValue === 'boolean' ? 'checkbox' : 'text';
            this.createInputField(group, layerName, propName, propValue, inputType);
        }

        this.elements.selectedLayerProperties.appendChild(group);
    }

    /**
     * Check if object is a color object
     */
    isColorObject(obj) {
        return obj && typeof obj === 'object' && 'r' in obj && 'g' in obj && 'b' in obj && 'a' in obj;
    }

    /**
     * Check if object is a position object
     */
    isPositionObject(obj) {
        return obj && typeof obj === 'object' && 'x' in obj && 'y' in obj && 'width' in obj && 'height' in obj;
    }

    /**
     * Create color input group
     */
    createColorInput(parent, layerName, propName, rgba) {
        parent.innerHTML = `
            <label>${propName} (RGBA):</label>
            <div class="color-input-group"></div>
        `;

        const colorGroup = parent.querySelector('.color-input-group');
        const components = ['r', 'g', 'b', 'a'];

        components.forEach(component => {
            const input = document.createElement('input');
            input.type = 'number';
            input.min = '0';
            input.max = '1';
            input.step = '0.01';
            input.value = rgba[component];
            input.placeholder = component.toUpperCase();

            input.addEventListener('input', (e) => {
                const currentLayerData = this.state.allImagesData[this.state.currentImageIndex][layerName];
                if (!currentLayerData[propName]) {
                    currentLayerData[propName] = { r: 0, g: 0, b: 0, a: 1 };
                }
                currentLayerData[propName][component] = parseFloat(e.target.value);
            });

            colorGroup.appendChild(input);
        });
    }

    /**
     * Create position input group
     */
    createPositionInput(parent, layerName, propName, position) {
        parent.innerHTML = `
            <label>${propName} (x, y, width, height):</label>
            <div class="position-input-group"></div>
        `;

        const positionGroup = parent.querySelector('.position-input-group');
        const components = ['x', 'y', 'width', 'height'];

        components.forEach(component => {
            const input = document.createElement('input');
            input.type = 'number';
            input.value = position[component];
            input.placeholder = component.toUpperCase();

            input.addEventListener('input', (e) => {
                const currentLayerData = this.state.allImagesData[this.state.currentImageIndex][layerName];
                if (!currentLayerData[propName]) {
                    currentLayerData[propName] = { x: 0, y: 0, width: 0, height: 0 };
                }
                currentLayerData[propName][component] = parseFloat(e.target.value);
            });

            positionGroup.appendChild(input);
        });
    }

    /**
     * Create simple input field
     */
    createInputField(parent, layerName, propName, value, type = 'text') {
        const label = document.createElement('label');
        label.textContent = propName;

        const input = document.createElement('input');
        input.type = type;

        if (type === 'checkbox') {
            input.checked = value;
        } else {
            input.value = value;
        }

        input.addEventListener('input', (e) => {
            const currentLayerData = this.state.allImagesData[this.state.currentImageIndex][layerName];
            if (type === 'checkbox') {
                currentLayerData[propName] = e.target.checked;
            } else {
                currentLayerData[propName] = isNaN(Number(e.target.value)) ? e.target.value : Number(e.target.value);
            }
        });

        parent.appendChild(label);
        parent.appendChild(input);
    }

    /**
     * Proceed to edit step
     */
    proceedToEdit() {
        if (Object.keys(this.state.psdLayers).length === 0) {
            this.showToast('Nenhuma camada encontrada no PSD.', 'error');
            return;
        }

        this.showStep(3);
        this.displayPsdLayers();
    }

    /**
     * Generate images
     */
    async generateImages() {
        if (!this.state.uploadedFile || this.state.allImagesData.length === 0) {
            this.showToast('Configure primeiro as propriedades das imagens.', 'error');
            return;
        }

        this.showLoading('Gerando imagens...', 'Isso pode levar alguns segundos dependendo da complexidade');

        try {
            console.log('Estado atual:', {
                uploadedFile: !!this.state.uploadedFile,
                allImagesData: this.state.allImagesData
            });
            console.log('Dados que serão enviados:', this.state.allImagesData);
            const items = this.state.allImagesData.map(imageData => ({ data: imageData }));
            console.log('Items formatados:', items);

            const formData = new FormData();
            formData.append('psd-file', this.state.uploadedFile);
            formData.append('items', JSON.stringify(items));
            formData.append('outputPathBase', 'image_');
            
            console.log('FormData que será enviado:', {
                'psd-file': this.state.uploadedFile?.name,
                'items': JSON.stringify(items, null, 2),
                'outputPathBase': 'image_'
            });

            const response = await this.makeAuthenticatedRequest('/api/v2/generate-images-batch', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();
            console.log('Resposta do servidor:', result);

            if (result.success) {
                console.log('result.data.results:', result.data?.results);
                if (result.data?.results && Array.isArray(result.data.results)) {
                    this.state.lastGeneratedResults = result.data.results;
                    this.displayResults(result.data.results);
                    this.showStep(4);
                    this.showToast(`Performance alcançada! ${result.data.results.length} designs criados`, 'success');
                } else {
                    throw new Error('Resposta inválida do servidor: results não é um array');
                }
            } else {
                throw new Error(result.message || 'Erro ao gerar imagens');
            }
        } catch (error) {
            console.error('Erro ao gerar imagens:', error);
            this.showToast('Erro ao gerar imagens. Tente novamente.', 'error');
        } finally {
            this.hideLoading();
        }
    }

    /**
     * Display generation results
     */
    displayResults(results) {
        this.elements.resultsContainer.innerHTML = '';

        results.forEach((result, index) => {
            const resultItem = document.createElement('div');
            resultItem.className = 'result-item';

            if (result.success) {
                resultItem.innerHTML = `
                    <img src="${result.outputPath}?t=${new Date().getTime()}" 
                         alt="Imagem ${index + 1}" 
                         onerror="this.style.display='none'; this.nextElementSibling.style.display='block';">
                    <div style="display:none; padding: 2rem; background: #f0f0f0; border-radius: 8px; color: #666;">
                        Erro ao carregar imagem
                    </div>
                    <a href="${result.outputPath}" download="image_${index}.png">
                        <span style="margin-right: 0.5rem;">⬇️</span>
                        Download Imagem ${index + 1}
                    </a>
                `;
            } else {
                resultItem.className += ' error';
                resultItem.innerHTML = `
                    <p>Erro na Imagem ${index + 1}: ${result.message || result.error || 'Erro desconhecido'}</p>
                `;
            }

            this.elements.resultsContainer.appendChild(resultItem);
        });
    }

    /**
     * Download all generated images as a ZIP file or individually
     */
    async downloadAllImages() {
        if (!this.state.lastGeneratedResults || this.state.lastGeneratedResults.length === 0) {
            this.showToast('Nenhuma imagem para baixar', 'error');
            return;
        }

        try {
            await this.downloadIndividually();
        } catch (error) {
            console.error('Erro ao baixar imagens:', error);
            this.showToast('Erro ao baixar imagens', 'error');
        } finally {
            this.hideLoading();
        }
    }

    /**
     * Download images individually
     */
    async downloadIndividually() {
        this.showLoading('Iniciando downloads...', 'Baixando imagens individualmente');

        let downloadCount = 0;
        for (let i = 0; i < this.state.lastGeneratedResults.length; i++) {
            const result = this.state.lastGeneratedResults[i];
            if (result.success) {
                try {
                    const a = document.createElement('a');
                    a.href = result.outputPath;
                    a.download = `image_${i + 1}.png`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    downloadCount++;
                    
                    // Small delay between downloads
                    await new Promise(resolve => setTimeout(resolve, 500));
                } catch (error) {
                    console.warn(`Erro ao baixar imagem ${i + 1}:`, error);
                }
            }
        }

        this.showToast(`${downloadCount} downloads iniciados!`, 'success');
    }

    /**
     * Handle keyboard navigation
     */
    handleKeyboardNavigation(e) {
        if (e.key === 'Escape' && !this.elements.loginScreen.classList.contains('hidden')) {
            this.hideLoginScreen();
        }

        if (e.key === 'Escape' && this.state.isProcessing) {
            // Cancel current operation if possible
        }
    }

    /**
     * Show loading overlay
     */
    showLoading(text = 'Carregando...', subtitle = '') {
        this.state.isProcessing = true;
        this.elements.loadingText.textContent = text;
        this.elements.loadingSubtitle.textContent = subtitle;
        this.elements.loadingOverlay.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }

    /**
     * Hide loading overlay
     */
    hideLoading() {
        this.state.isProcessing = false;
        this.elements.loadingOverlay.classList.add('hidden');
        document.body.style.overflow = '';
    }

    /**
     * Show toast notification
     */
    showToast(message, type = 'info', duration = null) {
        // Auto-adjust duration based on type
        if (duration === null) {
            const durations = {
                success: 3000,
                error: 4000,
                warning: 3500,
                info: 2000
            };
            duration = durations[type] || 2500;
        }

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        const icon = this.getToastIcon(type);
        const iconSymbol = type === 'success' ? '✓' : type === 'error' ? '✗' : 'ℹ';
        
        toast.innerHTML = `
            <div style="display: flex; align-items: center; gap: 0.5rem;">
                <span style="width: 1rem; height: 1rem; display: flex; align-items: center; justify-content: center; font-weight: bold;">${iconSymbol}</span>
                <span>${message}</span>
            </div>
        `;

        this.elements.toastContainer.appendChild(toast);

        // Auto remove after duration
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            }, 300);
        }, duration);

        // Click to dismiss
        toast.addEventListener('click', () => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            }, 300);
        });
    }

    /**
     * Get icon for toast type
     */
    getToastIcon(type) {
        const icons = {
            success: 'check-circle',
            error: 'x-circle',
            warning: 'alert-triangle',
            info: 'info'
        };
        return icons[type] || 'info';
    }

    /**
     * Format file size for display
     */
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new PSDGeneratorApp();
});