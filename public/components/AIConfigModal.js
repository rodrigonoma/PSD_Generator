/**
 * AI Configuration Modal Component
 * Handles user intent capture for AI-powered image generation
 */

class AIConfigModal {
    constructor() {
        this.modal = null;
        this.form = null;
        this.isVisible = false;
        this.onSubmitCallback = null;
        
        this.init();
    }

    init() {
        this.createModal();
        this.bindEvents();
    }

    createModal() {
        // Create modal HTML structure
        const modalHTML = `
            <div class="ai-config-modal hidden" id="ai-config-modal">
                <div class="ai-modal-overlay"></div>
                <div class="ai-modal-content">
                    <div class="ai-modal-header">
                        <h2>
                            <i data-feather="brain"></i>
                            Configuração Inteligente
                        </h2>
                        <p>Configure como a IA deve otimizar suas variações</p>
                        <button type="button" class="ai-modal-close" id="ai-modal-close">
                            <i data-feather="x"></i>
                        </button>
                    </div>

                    <form class="ai-config-form" id="ai-config-form" novalidate>
                        <!-- Campaign Type -->
                        <div class="ai-form-section">
                            <h3>🎯 Tipo de Campanha</h3>
                            <p>Qual é o objetivo principal?</p>
                            <div class="ai-options-grid">
                                <label class="ai-option">
                                    <input type="radio" name="campaign" value="vendas">
                                    <div class="ai-option-card">
                                        <div class="ai-option-icon">💰</div>
                                        <h4>Vendas</h4>
                                        <p>Foco em conversão, CTAs fortes, urgência</p>
                                    </div>
                                </label>
                                <label class="ai-option">
                                    <input type="radio" name="campaign" value="awareness">
                                    <div class="ai-option-card">
                                        <div class="ai-option-icon">📢</div>
                                        <h4>Awareness</h4>
                                        <p>Reconhecimento da marca, memorabilidade</p>
                                    </div>
                                </label>
                                <label class="ai-option">
                                    <input type="radio" name="campaign" value="evento">
                                    <div class="ai-option-card">
                                        <div class="ai-option-icon">🎉</div>
                                        <h4>Evento</h4>
                                        <p>Gerar excitement, participação, FOMO</p>
                                    </div>
                                </label>
                            </div>
                        </div>

                        <!-- Audience -->
                        <div class="ai-form-section">
                            <h3>👥 Público-Alvo</h3>
                            <p>Quem você quer atingir?</p>
                            <div class="ai-options-grid">
                                <label class="ai-option">
                                    <input type="radio" name="audience" value="jovem">
                                    <div class="ai-option-card">
                                        <div class="ai-option-icon">📱</div>
                                        <h4>Jovem (18-35)</h4>
                                        <p>Digital natives, mobile-first, trends</p>
                                    </div>
                                </label>
                                <label class="ai-option">
                                    <input type="radio" name="audience" value="executivo">
                                    <div class="ai-option-card">
                                        <div class="ai-option-icon">💼</div>
                                        <h4>Executivo (30-50)</h4>
                                        <p>Profissional, ROI-focused, qualidade</p>
                                    </div>
                                </label>
                                <label class="ai-option">
                                    <input type="radio" name="audience" value="familia">
                                    <div class="ai-option-card">
                                        <div class="ai-option-icon">👨‍👩‍👧‍👦</div>
                                        <h4>Família (25-45)</h4>
                                        <p>Segurança, economia, praticidade</p>
                                    </div>
                                </label>
                            </div>
                        </div>

                        <!-- Tone -->
                        <div class="ai-form-section">
                            <h3>🎨 Tom da Comunicação</h3>
                            <p>Que energia você quer transmitir?</p>
                            <div class="ai-options-grid">
                                <label class="ai-option">
                                    <input type="radio" name="tone" value="urgencia">
                                    <div class="ai-option-card">
                                        <div class="ai-option-icon">⚡</div>
                                        <h4>Urgência</h4>
                                        <p>Ação imediata, prazos, scarcity</p>
                                    </div>
                                </label>
                                <label class="ai-option">
                                    <input type="radio" name="tone" value="elegancia">
                                    <div class="ai-option-card">
                                        <div class="ai-option-icon">✨</div>
                                        <h4>Elegância</h4>
                                        <p>Sofisticação, premium, qualidade</p>
                                    </div>
                                </label>
                                <label class="ai-option">
                                    <input type="radio" name="tone" value="divertido">
                                    <div class="ai-option-card">
                                        <div class="ai-option-icon">😄</div>
                                        <h4>Divertido</h4>
                                        <p>Casual, energético, alegre</p>
                                    </div>
                                </label>
                            </div>
                        </div>

                        <!-- Variations Count -->
                        <div class="ai-form-section">
                            <h3>📊 Quantidade de Variações</h3>
                            <p>Quantas versões você quer gerar?</p>
                            <div class="ai-variations-selector">
                                <div class="ai-variations-presets">
                                    <button type="button" class="ai-preset-btn" data-value="5">
                                        <span class="preset-number">5</span>
                                        <span class="preset-label">Teste Rápido</span>
                                    </button>
                                    <button type="button" class="ai-preset-btn active" data-value="15">
                                        <span class="preset-number">15</span>
                                        <span class="preset-label">Recomendado</span>
                                    </button>
                                    <button type="button" class="ai-preset-btn" data-value="30">
                                        <span class="preset-number">30</span>
                                        <span class="preset-label">Exploração</span>
                                    </button>
                                </div>
                                <div class="ai-variations-custom">
                                    <label for="ai-variations-input">Ou escolha um número:</label>
                                    <div class="ai-number-input">
                                        <button type="button" class="ai-number-btn" data-action="decrease">
                                            <i data-feather="minus"></i>
                                        </button>
                                        <input type="number" id="ai-variations-input" name="variations" 
                                               min="1" max="50" value="15">
                                        <button type="button" class="ai-number-btn" data-action="increase">
                                            <i data-feather="plus"></i>
                                        </button>
                                    </div>
                                    <div class="ai-variations-info">
                                        <span class="info-text">Máximo: 50 variações</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- AI Preview -->
                        <div class="ai-form-section ai-preview-section">
                            <h3>🤖 Prévia da IA</h3>
                            <div class="ai-preview-card" id="ai-preview-card">
                                <div class="ai-preview-placeholder">
                                    <i data-feather="brain"></i>
                                    <p>Selecione as opções acima para ver como a IA otimizará suas imagens</p>
                                </div>
                                <div class="ai-preview-content hidden" id="ai-preview-content">
                                    <div class="ai-preview-strategy">
                                        <h4>Estratégia da IA:</h4>
                                        <ul id="ai-strategy-list">
                                            <!-- Populated dynamically -->
                                        </ul>
                                    </div>
                                    <div class="ai-preview-distribution">
                                        <h4>Distribuição das Variações:</h4>
                                        <div class="ai-distribution-bars">
                                            <div class="ai-bar high-performance">
                                                <span class="bar-label">Alta Performance</span>
                                                <div class="bar-fill" id="high-performance-bar"></div>
                                                <span class="bar-count" id="high-performance-count">6</span>
                                            </div>
                                            <div class="ai-bar medium-performance">
                                                <span class="bar-label">Equilibradas</span>
                                                <div class="bar-fill" id="medium-performance-bar"></div>
                                                <span class="bar-count" id="medium-performance-count">6</span>
                                            </div>
                                            <div class="ai-bar experimental">
                                                <span class="bar-label">Experimentais</span>
                                                <div class="bar-fill" id="experimental-bar"></div>
                                                <span class="bar-count" id="experimental-count">3</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Submit -->
                        <div class="ai-form-actions">
                            <button type="button" class="ai-btn ai-btn-secondary" id="ai-cancel-btn">
                                <i data-feather="x"></i>
                                Cancelar
                            </button>
                            <button type="submit" class="ai-btn ai-btn-primary" id="ai-submit-btn">
                                <i data-feather="zap"></i>
                                Gerar com IA
                                <span class="ai-submit-count">(15 variações)</span>
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        // Insert modal into DOM
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        // Get references
        this.modal = document.getElementById('ai-config-modal');
        this.form = document.getElementById('ai-config-form');
        
        // Initialize feather icons
        setTimeout(() => {
            if (window.feather && window.feather.replace) {
                feather.replace();
            }
        }, 100);
    }

    bindEvents() {
        // Close modal events
        const closeBtn = document.getElementById('ai-modal-close');
        const cancelBtn = document.getElementById('ai-cancel-btn');
        const overlay = this.modal.querySelector('.ai-modal-overlay');

        [closeBtn, cancelBtn, overlay].forEach(element => {
            element?.addEventListener('click', () => this.hide());
        });

        // Form submission
        this.form.addEventListener('submit', (e) => this.handleSubmit(e));

        // Preset buttons
        document.querySelectorAll('.ai-preset-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.handlePreset(e));
        });

        // Number input controls
        document.querySelectorAll('.ai-number-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.handleNumberChange(e));
        });

        // Real-time preview updates
        this.form.addEventListener('change', () => this.updatePreview());

        // Variations input change
        const variationsInput = document.getElementById('ai-variations-input');
        variationsInput.addEventListener('input', () => this.updateSubmitButton());

        // ESC key to close
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isVisible) {
                this.hide();
            }
        });
    }

    show(callback) {
        this.onSubmitCallback = callback;
        this.modal.classList.remove('hidden');
        this.isVisible = true;
        document.body.style.overflow = 'hidden';
        
        // Focus first radio button
        const firstRadio = this.form.querySelector('input[type="radio"]');
        if (firstRadio) {
            firstRadio.focus();
        }
    }

    hide() {
        this.modal.classList.add('hidden');
        this.isVisible = false;
        document.body.style.overflow = '';
        this.onSubmitCallback = null;
    }

    handleSubmit(e) {
        e.preventDefault();
        
        const formData = new FormData(this.form);
        const config = {
            campaign: formData.get('campaign'),
            audience: formData.get('audience'),
            tone: formData.get('tone'),
            variations: parseInt(formData.get('variations'))
        };

        // Validate all required fields with specific messages
        if (!config.campaign) {
            this.showError('Por favor, selecione o tipo de campanha.');
            return;
        }
        
        if (!config.audience) {
            this.showError('Por favor, selecione o público-alvo.');
            return;
        }
        
        if (!config.tone) {
            this.showError('Por favor, selecione o tom da comunicação.');
            return;
        }
        
        if (!config.variations || isNaN(config.variations)) {
            this.showError('Por favor, informe a quantidade de variações.');
            return;
        }

        if (config.variations < 1 || config.variations > 50) {
            this.showError('O número de variações deve estar entre 1 e 50.');
            return;
        }

        // Call callback with configuration
        if (this.onSubmitCallback) {
            this.onSubmitCallback(config);
        }

        this.hide();
    }

    handlePreset(e) {
        const btn = e.currentTarget;
        const value = parseInt(btn.dataset.value);
        
        // Update active state
        document.querySelectorAll('.ai-preset-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        // Update input
        const input = document.getElementById('ai-variations-input');
        input.value = value;
        
        this.updateSubmitButton();
        this.updatePreview();
    }

    handleNumberChange(e) {
        const btn = e.currentTarget;
        const action = btn.dataset.action;
        const input = document.getElementById('ai-variations-input');
        let value = parseInt(input.value) || 15;

        if (action === 'increase' && value < 50) {
            value++;
        } else if (action === 'decrease' && value > 1) {
            value--;
        }

        input.value = value;
        this.updateSubmitButton();
        this.updatePreview();
        
        // Update preset button active state
        this.updatePresetButtons(value);
    }

    updatePresetButtons(value) {
        document.querySelectorAll('.ai-preset-btn').forEach(btn => {
            const btnValue = parseInt(btn.dataset.value);
            btn.classList.toggle('active', btnValue === value);
        });
    }

    updateSubmitButton() {
        const variations = parseInt(document.getElementById('ai-variations-input').value) || 15;
        const submitBtn = document.getElementById('ai-submit-btn');
        const countSpan = submitBtn.querySelector('.ai-submit-count');
        
        if (countSpan) {
            countSpan.textContent = `(${variations} variações)`;
        }
    }

    updatePreview() {
        const formData = new FormData(this.form);
        const campaign = formData.get('campaign');
        const audience = formData.get('audience');
        const tone = formData.get('tone');
        const variations = parseInt(formData.get('variations')) || 15;

        const previewContent = document.getElementById('ai-preview-content');
        const placeholder = this.modal.querySelector('.ai-preview-placeholder');

        if (campaign && audience && tone) {
            // Show preview content
            placeholder.classList.add('hidden');
            previewContent.classList.remove('hidden');
            
            // Update strategy
            this.updateStrategy(campaign, audience, tone);
            
            // Update distribution
            this.updateDistribution(variations);
        } else {
            // Show placeholder
            placeholder.classList.remove('hidden');
            previewContent.classList.add('hidden');
        }
    }

    updateStrategy(campaign, audience, tone) {
        const strategies = {
            vendas: {
                jovem: {
                    urgencia: ['Cores vibrantes para ação', 'CTAs diretos e modernos', 'Linguagem de urgência'],
                    elegancia: ['Cores premium', 'Design clean e moderno', 'Mensagens aspiracionais'],
                    divertido: ['Cores alegres', 'Linguagem descontraída', 'Elementos visuais dinâmicos']
                },
                executivo: {
                    urgencia: ['Cores corporativas com acentos de ação', 'ROI e benefícios claros', 'Dados e números'],
                    elegancia: ['Paleta empresarial premium', 'Linguagem profissional', 'Design sofisticado'],
                    divertido: ['Cores profissionais com toques criativos', 'Tom menos formal', 'Elementos modernos']
                },
                familia: {
                    urgencia: ['Cores seguras com destaques', 'Benefícios familiares', 'Economia e praticidade'],
                    elegancia: ['Cores acolhedoras e confiáveis', 'Qualidade de vida', 'Valores familiares'],
                    divertido: ['Cores alegres e familiares', 'Diversão para todos', 'Momentos especiais']
                }
            },
            awareness: {
                jovem: {
                    urgencia: ['Brand colors com energia', 'Storytelling impactante', 'Viral potential'],
                    elegancia: ['Cores de marca premium', 'Estética aspiracional', 'Influencer-friendly'],
                    divertido: ['Cores vibrantes da marca', 'Conteúdo shareable', 'Trends atuais']
                },
                executivo: {
                    urgencia: ['Cores corporativas', 'Autoridade e expertise', 'Thought leadership'],
                    elegancia: ['Paleta premium', 'Credibilidade e tradição', 'Networking appeal'],
                    divertido: ['Cores profissionais criativas', 'Inovação e modernidade', 'Forward-thinking']
                },
                familia: {
                    urgencia: ['Cores confiáveis', 'Valores familiares', 'Comunidade e pertencimento'],
                    elegancia: ['Cores acolhedoras', 'Tradição e qualidade', 'Gerações conectadas'],
                    divertido: ['Cores familiares alegres', 'Momentos compartilhados', 'Alegria familiar']
                }
            },
            evento: {
                jovem: {
                    urgencia: ['Cores neon e vibrantes', 'FOMO intenso', 'Limited time'],
                    elegancia: ['Cores sofisticadas', 'Experiência exclusiva', 'VIP treatment'],
                    divertido: ['Cores festivas', 'Energia total', 'Party vibes']
                },
                executivo: {
                    urgencia: ['Cores profissionais com energia', 'Networking opportunity', 'Career advancement'],
                    elegancia: ['Cores empresariais premium', 'Evento de prestígio', 'Industry leaders'],
                    divertido: ['Cores corporativas dinâmicas', 'Team building', 'Professional fun']
                },
                familia: {
                    urgencia: ['Cores acolhedoras com destaque', 'Diversão garantida', 'Memórias especiais'],
                    elegancia: ['Cores familiares sofisticadas', 'Experiência de qualidade', 'Momentos únicos'],
                    divertido: ['Cores festivas familiares', 'Diversão para todos', 'Alegria compartilhada']
                }
            }
        };

        const strategyList = document.getElementById('ai-strategy-list');
        const campaignStrategies = strategies[campaign]?.[audience]?.[tone] || ['Estratégia personalizada será aplicada'];
        
        strategyList.innerHTML = campaignStrategies.map(strategy => `<li>${strategy}</li>`).join('');
    }

    updateDistribution(variations) {
        // Calculate distribution: 40% high, 40% medium, 20% experimental
        const high = Math.ceil(variations * 0.4);
        const medium = Math.ceil(variations * 0.4);
        const experimental = variations - high - medium;

        // Update counts
        document.getElementById('high-performance-count').textContent = high;
        document.getElementById('medium-performance-count').textContent = medium;
        document.getElementById('experimental-count').textContent = experimental;

        // Update bars (percentage width)
        const total = variations;
        document.getElementById('high-performance-bar').style.width = `${(high / total) * 100}%`;
        document.getElementById('medium-performance-bar').style.width = `${(medium / total) * 100}%`;
        document.getElementById('experimental-bar').style.width = `${(experimental / total) * 100}%`;
    }

    showError(message) {
        // Create or update error message element
        let errorElement = document.getElementById('ai-modal-error');
        if (!errorElement) {
            errorElement = document.createElement('div');
            errorElement.id = 'ai-modal-error';
            errorElement.className = 'ai-modal-error';
            
            // Insert before submit button
            const submitSection = this.modal.querySelector('.ai-form-actions');
            if (submitSection) {
                submitSection.parentNode.insertBefore(errorElement, submitSection);
            } else {
                this.form.appendChild(errorElement);
            }
        }
        
        errorElement.innerHTML = `
            <div class="error-content">
                <i data-feather="alert-circle"></i>
                <span>${message}</span>
            </div>
        `;
        errorElement.style.display = 'block';
        
        // Auto-hide after 5 seconds
        setTimeout(() => {
            errorElement.style.display = 'none';
        }, 5000);
        
        // Initialize feather icons for the error icon
        if (window.feather) {
            feather.replace();
        }
    }

    // Public methods
    setDefaultValues(config) {
        if (config.campaign) {
            const campaignRadio = this.form.querySelector(`input[name="campaign"][value="${config.campaign}"]`);
            if (campaignRadio) campaignRadio.checked = true;
        }
        
        if (config.audience) {
            const audienceRadio = this.form.querySelector(`input[name="audience"][value="${config.audience}"]`);
            if (audienceRadio) audienceRadio.checked = true;
        }
        
        if (config.tone) {
            const toneRadio = this.form.querySelector(`input[name="tone"][value="${config.tone}"]`);
            if (toneRadio) toneRadio.checked = true;
        }
        
        if (config.variations) {
            const variationsInput = document.getElementById('ai-variations-input');
            variationsInput.value = config.variations;
            this.updatePresetButtons(config.variations);
        }
        
        this.updatePreview();
        this.updateSubmitButton();
    }
}

// Export for use in main application
window.AIConfigModal = AIConfigModal;