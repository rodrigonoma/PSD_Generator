/**
 * Results Gallery Component
 * Displays AI-generated variations with scores and categorization
 */

class ResultsGallery {
    constructor() {
        this.modal = null;
        this.isVisible = false;
        this.results = [];
        this.currentFilter = 'all';
        this.currentSort = 'confidence';
        this.selectedImages = new Set();
        
        this.init();
    }

    init() {
        this.createModal();
        this.bindEvents();
    }

    createModal() {
        const modalHTML = `
            <div class="results-modal hidden" id="results-modal">
                <div class="results-overlay"></div>
                <div class="results-content">
                    <div class="results-header">
                        <div class="results-title">
                            <h2>
                                <i data-feather="grid"></i>
                                Variações Geradas
                            </h2>
                            <p>A IA criou <span id="results-count">0</span> variações otimizadas</p>
                        </div>
                        <button type="button" class="results-close" id="results-close">
                            <i data-feather="x"></i>
                        </button>
                    </div>

                    <!-- Summary Stats -->
                    <div class="results-summary">
                        <div class="summary-cards">
                            <div class="summary-card high-performance">
                                <div class="card-icon">🏆</div>
                                <div class="card-content">
                                    <span class="card-number" id="high-count">0</span>
                                    <span class="card-label">Alta Performance</span>
                                </div>
                            </div>
                            <div class="summary-card medium-performance">
                                <div class="card-icon">⚖️</div>
                                <div class="card-content">
                                    <span class="card-number" id="medium-count">0</span>
                                    <span class="card-label">Equilibradas</span>
                                </div>
                            </div>
                            <div class="summary-card experimental">
                                <div class="card-icon">🧪</div>
                                <div class="card-content">
                                    <span class="card-number" id="experimental-count">0</span>
                                    <span class="card-label">Experimentais</span>
                                </div>
                            </div>
                        </div>
                        
                        <div class="ai-insights-summary">
                            <h4>💡 Principais Insights da IA</h4>
                            <div class="insights-chips" id="insights-chips">
                                <!-- Populated dynamically -->
                            </div>
                        </div>
                    </div>

                    <!-- Controls -->
                    <div class="results-controls">
                        <div class="controls-left">
                            <div class="filter-group">
                                <label>Filtrar por categoria:</label>
                                <select id="category-filter" class="filter-select">
                                    <option value="all">Todas as categorias</option>
                                    <option value="high_performance">Alta Performance</option>
                                    <option value="medium_performance">Equilibradas</option>
                                    <option value="experimental">Experimentais</option>
                                </select>
                            </div>
                            
                            <div class="sort-group">
                                <label>Ordenar por:</label>
                                <select id="sort-select" class="filter-select">
                                    <option value="confidence">Confiança IA</option>
                                    <option value="category">Categoria</option>
                                    <option value="index">Ordem de criação</option>
                                </select>
                            </div>
                        </div>
                        
                        <div class="controls-right">
                            <div class="view-toggle">
                                <button class="view-btn active" data-view="grid" id="grid-view">
                                    <i data-feather="grid"></i>
                                </button>
                                <button class="view-btn" data-view="list" id="list-view">
                                    <i data-feather="list"></i>
                                </button>
                            </div>
                            
                            <button class="download-selected-btn" id="download-selected" disabled>
                                <i data-feather="download"></i>
                                Baixar Selecionadas
                            </button>
                        </div>
                    </div>

                    <!-- Gallery -->
                    <div class="results-gallery-container">
                        <div class="results-gallery grid-view" id="results-gallery">
                            <!-- Populated dynamically -->
                        </div>
                        
                        <div class="empty-state hidden" id="empty-state">
                            <div class="empty-icon">
                                <i data-feather="search"></i>
                            </div>
                            <h3>Nenhum resultado encontrado</h3>
                            <p>Tente ajustar os filtros para ver mais variações</p>
                        </div>
                    </div>

                    <!-- Footer Actions -->
                    <div class="results-footer">
                        <div class="footer-left">
                            <span class="selection-count">
                                <span id="selected-count">0</span> imagens selecionadas
                            </span>
                        </div>
                        
                        <div class="footer-right">
                            <button class="results-btn secondary" id="select-all">
                                <i data-feather="check-square"></i>
                                Selecionar Todas
                            </button>
                            <button class="results-btn secondary" id="clear-selection">
                                <i data-feather="square"></i>
                                Limpar Seleção
                            </button>
                            <button class="results-btn primary" id="download-all">
                                <i data-feather="download-cloud"></i>
                                Baixar Todas
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Image Preview Modal -->
            <div class="image-preview-modal hidden" id="image-preview-modal">
                <div class="preview-overlay"></div>
                <div class="preview-content">
                    <button class="preview-close" id="preview-close">
                        <i data-feather="x"></i>
                    </button>
                    
                    <div class="preview-navigation">
                        <button class="nav-btn prev" id="preview-prev">
                            <i data-feather="chevron-left"></i>
                        </button>
                        <button class="nav-btn next" id="preview-next">
                            <i data-feather="chevron-right"></i>
                        </button>
                    </div>
                    
                    <div class="preview-image-container">
                        <img id="preview-image" alt="Preview">
                        <div class="preview-info" id="preview-info">
                            <!-- Populated dynamically -->
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
        this.modal = document.getElementById('results-modal');
        this.previewModal = document.getElementById('image-preview-modal');
        
        // Initialize feather icons
        setTimeout(() => {
            if (window.feather && window.feather.replace) {
                feather.replace();
            }
        }, 100);
    }

    bindEvents() {
        // Close modal
        const closeBtn = document.getElementById('results-close');
        const overlay = this.modal.querySelector('.results-overlay');
        [closeBtn, overlay].forEach(element => {
            element?.addEventListener('click', () => this.hide());
        });

        // Filters and sorting
        document.getElementById('category-filter')?.addEventListener('change', (e) => {
            this.currentFilter = e.target.value;
            this.filterAndSort();
        });

        document.getElementById('sort-select')?.addEventListener('change', (e) => {
            this.currentSort = e.target.value;
            this.filterAndSort();
        });

        // View toggle
        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const view = e.currentTarget.dataset.view;
                this.changeView(view);
            });
        });

        // Selection actions
        document.getElementById('select-all')?.addEventListener('click', () => this.selectAll());
        document.getElementById('clear-selection')?.addEventListener('click', () => this.clearSelection());
        document.getElementById('download-selected')?.addEventListener('click', () => this.downloadSelected());
        document.getElementById('download-all')?.addEventListener('click', () => this.downloadAll());

        // Preview modal events
        document.getElementById('preview-close')?.addEventListener('click', () => this.hidePreview());
        document.getElementById('preview-prev')?.addEventListener('click', () => this.prevImage());
        document.getElementById('preview-next')?.addEventListener('click', () => this.nextImage());
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (this.isVisible) {
                if (e.key === 'Escape') {
                    this.hide();
                } else if (e.key === 'a' && e.ctrlKey) {
                    e.preventDefault();
                    this.selectAll();
                }
            }
            
            if (this.previewModal && !this.previewModal.classList.contains('hidden')) {
                if (e.key === 'ArrowLeft') this.prevImage();
                if (e.key === 'ArrowRight') this.nextImage();
                if (e.key === 'Escape') this.hidePreview();
            }
        });
    }

    show(results) {
        this.results = results || [];
        this.selectedImages.clear();
        
        this.updateSummary();
        this.populateInsights();
        this.renderGallery();
        this.updateSelectionCount();
        
        this.modal.classList.remove('hidden');
        this.isVisible = true;
        document.body.style.overflow = 'hidden';
    }

    hide() {
        this.modal.classList.add('hidden');
        this.isVisible = false;
        document.body.style.overflow = '';
        this.hidePreview();
    }

    updateSummary() {
        const total = this.results.length;
        const categories = this.results.reduce((acc, result) => {
            acc[result.category] = (acc[result.category] || 0) + 1;
            return acc;
        }, {});

        document.getElementById('results-count').textContent = total;
        document.getElementById('high-count').textContent = categories.high_performance || 0;
        document.getElementById('medium-count').textContent = categories.medium_performance || 0;
        document.getElementById('experimental-count').textContent = categories.experimental || 0;
    }

    populateInsights() {
        const insights = [
            'Cores otimizadas para máximo impacto',
            'Copy adaptado para audiência',
            'Layout balanceado para conversão',
            'Elementos visuais estratégicos'
        ];

        const chipsContainer = document.getElementById('insights-chips');
        chipsContainer.innerHTML = insights.map(insight => 
            `<span class="insight-chip">${insight}</span>`
        ).join('');
    }

    renderGallery() {
        const gallery = document.getElementById('results-gallery');
        const emptyState = document.getElementById('empty-state');
        
        const filteredResults = this.getFilteredResults();
        
        if (filteredResults.length === 0) {
            gallery.innerHTML = '';
            emptyState.classList.remove('hidden');
            return;
        }
        
        emptyState.classList.add('hidden');
        
        const galleryHTML = filteredResults.map((result, index) => {
            const categoryClass = result.category.replace('_', '-');
            const isSelected = this.selectedImages.has(result.variationId);
            
            return `
                <div class="gallery-item ${categoryClass}" data-id="${result.variationId}" data-index="${index}">
                    <div class="item-image-container">
                        <img src="${result.outputPath}" alt="Variação ${result.variationId}" loading="lazy">
                        <div class="item-overlay">
                            <button class="preview-btn" data-id="${result.variationId}">
                                <i data-feather="eye"></i>
                            </button>
                            <button class="download-btn" data-id="${result.variationId}">
                                <i data-feather="download"></i>
                            </button>
                        </div>
                        <div class="selection-checkbox ${isSelected ? 'checked' : ''}" data-id="${result.variationId}">
                            <i data-feather="check"></i>
                        </div>
                    </div>
                    
                    <div class="item-info">
                        <div class="item-header">
                            <h4>Variação ${result.variationId}</h4>
                            <div class="category-badge ${categoryClass}">
                                ${this.getCategoryLabel(result.category)}
                            </div>
                        </div>
                        
                        <div class="confidence-score">
                            <div class="score-bar">
                                <div class="score-fill" style="width: ${result.confidenceScore}%"></div>
                            </div>
                            <span class="score-text">${result.confidenceScore}% confiança</span>
                        </div>
                        
                        <div class="ai-reasoning">
                            <p>${result.reasoning}</p>
                        </div>
                        
                        <div class="item-actions">
                            <button class="action-btn preview" data-id="${result.variationId}">
                                <i data-feather="eye"></i>
                                Visualizar
                            </button>
                            <button class="action-btn download" data-id="${result.variationId}">
                                <i data-feather="download"></i>
                                Baixar
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        
        gallery.innerHTML = galleryHTML;
        
        // Bind events to gallery items
        this.bindGalleryEvents();
        
        // Refresh feather icons
        setTimeout(() => {
            if (window.feather && window.feather.replace) {
                feather.replace();
            }
        }, 50);
    }

    bindGalleryEvents() {
        // Preview buttons
        document.querySelectorAll('.preview-btn, .action-btn.preview').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = parseInt(e.currentTarget.dataset.id);
                this.showPreview(id);
            });
        });

        // Download buttons
        document.querySelectorAll('.download-btn, .action-btn.download').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = parseInt(e.currentTarget.dataset.id);
                this.downloadImage(id);
            });
        });

        // Selection checkboxes
        document.querySelectorAll('.selection-checkbox').forEach(checkbox => {
            checkbox.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = parseInt(e.currentTarget.dataset.id);
                this.toggleSelection(id);
            });
        });

        // Gallery items (for preview)
        document.querySelectorAll('.gallery-item').forEach(item => {
            item.addEventListener('click', () => {
                const id = parseInt(item.dataset.id);
                this.showPreview(id);
            });
        });
    }

    getFilteredResults() {
        let filtered = this.results;
        
        // Apply category filter
        if (this.currentFilter !== 'all') {
            filtered = filtered.filter(result => result.category === this.currentFilter);
        }
        
        // Apply sorting
        filtered.sort((a, b) => {
            switch (this.currentSort) {
                case 'confidence':
                    return b.confidenceScore - a.confidenceScore;
                case 'category':
                    const categoryOrder = { high_performance: 0, medium_performance: 1, experimental: 2 };
                    return categoryOrder[a.category] - categoryOrder[b.category];
                case 'index':
                    return a.variationId - b.variationId;
                default:
                    return 0;
            }
        });
        
        return filtered;
    }

    getCategoryLabel(category) {
        const labels = {
            high_performance: 'Alta Performance',
            medium_performance: 'Equilibrada',
            experimental: 'Experimental'
        };
        return labels[category] || category;
    }

    changeView(view) {
        document.querySelectorAll('.view-btn').forEach(btn => btn.classList.remove('active'));
        document.querySelector(`[data-view="${view}"]`).classList.add('active');
        
        const gallery = document.getElementById('results-gallery');
        gallery.className = `results-gallery ${view}-view`;
    }

    toggleSelection(id) {
        if (this.selectedImages.has(id)) {
            this.selectedImages.delete(id);
        } else {
            this.selectedImages.add(id);
        }
        
        this.updateSelectionUI();
        this.updateSelectionCount();
    }

    selectAll() {
        const filteredResults = this.getFilteredResults();
        filteredResults.forEach(result => {
            this.selectedImages.add(result.variationId);
        });
        
        this.updateSelectionUI();
        this.updateSelectionCount();
    }

    clearSelection() {
        this.selectedImages.clear();
        this.updateSelectionUI();
        this.updateSelectionCount();
    }

    updateSelectionUI() {
        document.querySelectorAll('.selection-checkbox').forEach(checkbox => {
            const id = parseInt(checkbox.dataset.id);
            const isSelected = this.selectedImages.has(id);
            checkbox.classList.toggle('checked', isSelected);
        });
    }

    updateSelectionCount() {
        const count = this.selectedImages.size;
        document.getElementById('selected-count').textContent = count;
        
        const downloadBtn = document.getElementById('download-selected');
        downloadBtn.disabled = count === 0;
    }

    filterAndSort() {
        this.renderGallery();
    }

    showPreview(id) {
        const result = this.results.find(r => r.variationId === id);
        if (!result) return;
        
        const previewImg = document.getElementById('preview-image');
        const previewInfo = document.getElementById('preview-info');
        
        previewImg.src = result.outputPath;
        previewImg.alt = `Variação ${result.variationId}`;
        
        const categoryClass = result.category.replace('_', '-');
        previewInfo.innerHTML = `
            <div class="preview-meta">
                <h3>Variação ${result.variationId}</h3>
                <div class="category-badge ${categoryClass}">
                    ${this.getCategoryLabel(result.category)}
                </div>
            </div>
            
            <div class="preview-score">
                <div class="score-bar">
                    <div class="score-fill" style="width: ${result.confidenceScore}%"></div>
                </div>
                <span class="score-text">${result.confidenceScore}% confiança IA</span>
            </div>
            
            <div class="preview-reasoning">
                <h4>Estratégia da IA:</h4>
                <p>${result.reasoning}</p>
            </div>
            
            <div class="preview-actions">
                <button class="preview-action-btn download" data-id="${result.variationId}">
                    <i data-feather="download"></i>
                    Baixar Imagem
                </button>
                <button class="preview-action-btn select" data-id="${result.variationId}">
                    <i data-feather="check"></i>
                    ${this.selectedImages.has(id) ? 'Desselecionar' : 'Selecionar'}
                </button>
            </div>
        `;
        
        this.currentPreviewId = id;
        this.previewModal.classList.remove('hidden');
        
        // Bind preview actions
        previewInfo.querySelector('.download')?.addEventListener('click', () => this.downloadImage(id));
        previewInfo.querySelector('.select')?.addEventListener('click', () => {
            this.toggleSelection(id);
            this.showPreview(id); // Refresh to update button text
        });
        
        setTimeout(() => {
            if (window.feather && window.feather.replace) {
                feather.replace();
            }
        }, 50);
    }

    hidePreview() {
        this.previewModal.classList.add('hidden');
        this.currentPreviewId = null;
    }

    prevImage() {
        if (!this.currentPreviewId) return;
        
        const currentIndex = this.results.findIndex(r => r.variationId === this.currentPreviewId);
        const prevIndex = currentIndex > 0 ? currentIndex - 1 : this.results.length - 1;
        const prevResult = this.results[prevIndex];
        
        this.showPreview(prevResult.variationId);
    }

    nextImage() {
        if (!this.currentPreviewId) return;
        
        const currentIndex = this.results.findIndex(r => r.variationId === this.currentPreviewId);
        const nextIndex = currentIndex < this.results.length - 1 ? currentIndex + 1 : 0;
        const nextResult = this.results[nextIndex];
        
        this.showPreview(nextResult.variationId);
    }

    downloadImage(id) {
        const result = this.results.find(r => r.variationId === id);
        if (!result) return;
        
        const link = document.createElement('a');
        link.href = result.outputPath;
        link.download = `variacao_${id}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    downloadSelected() {
        this.selectedImages.forEach(id => {
            this.downloadImage(id);
        });
    }

    downloadAll() {
        this.results.forEach(result => {
            this.downloadImage(result.variationId);
        });
    }
}

// Export for use in main application
window.ResultsGallery = ResultsGallery;