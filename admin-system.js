// Admin System Management
class AdminSystem {
    constructor() {
        this.isAuthenticated = false;
        this.currentUser = null;
        this.sessionKey = 'admin-session';
        this.settingsKey = 'admin-settings';
        this.activityKey = 'admin-activity';
        
        // Demo credentials (in production, use proper authentication)
        this.credentials = {
            username: 'mahbub',
            password: 'admin123'
        };
        
        this.init();
    }

    init() {
        this.checkSession();
        this.setupEventListeners();
        this.loadSettings();
        
        if (this.isAuthenticated) {
            this.showDashboard();
            this.loadDashboardData();
        } else {
            this.showLogin();
        }
    }

    // Authentication
    checkSession() {
        const session = localStorage.getItem(this.sessionKey);
        if (session) {
            try {
                const sessionData = JSON.parse(session);
                const now = new Date().getTime();
                
                if (sessionData.expires > now) {
                    this.isAuthenticated = true;
                    this.currentUser = sessionData.user;
                    return true;
                }
            } catch (error) {
                console.error('Invalid session data:', error);
            }
        }
        
        this.logout();
        return false;
    }

    login(username, password, remember = false) {
        if (username === this.credentials.username && password === this.credentials.password) {
            this.isAuthenticated = true;
            this.currentUser = {
                username: username,
                role: 'super_admin',
                loginTime: new Date().toISOString()
            };
            
            // Create session
            const expiryTime = remember ? 
                new Date().getTime() + (30 * 24 * 60 * 60 * 1000) : // 30 days
                new Date().getTime() + (24 * 60 * 60 * 1000); // 24 hours
            
            const sessionData = {
                user: this.currentUser,
                expires: expiryTime
            };
            
            localStorage.setItem(this.sessionKey, JSON.stringify(sessionData));
            this.logActivity('User logged in');
            this.showDashboard();
            this.loadDashboardData();
            
            return true;
        }
        
        return false;
    }

    logout() {
        this.isAuthenticated = false;
        this.currentUser = null;
        localStorage.removeItem(this.sessionKey);
        this.logActivity('User logged out');
        this.showLogin();
    }

    // UI Management
    showLogin() {
        document.getElementById('login-screen').style.display = 'flex';
        document.getElementById('admin-dashboard').style.display = 'none';
    }

    showDashboard() {
        document.getElementById('login-screen').style.display = 'none';
        document.getElementById('admin-dashboard').style.display = 'flex';
    }

    showSection(sectionName) {
        // Hide all sections
        document.querySelectorAll('.admin-section').forEach(section => {
            section.classList.remove('active');
        });
        
        // Remove active class from nav links
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.remove('active');
        });
        
        // Show selected section
        const section = document.getElementById(`${sectionName}-section`);
        if (section) {
            section.classList.add('active');
        }
        
        // Update nav link
        const navLink = document.querySelector(`[data-section="${sectionName}"]`);
        if (navLink) {
            navLink.classList.add('active');
        }
        
        // Update section title
        const titles = {
            dashboard: 'Dashboard',
            content: 'Content Management',
            blog: 'Blog Management',
            analytics: 'Analytics & Insights',
            settings: 'Settings',
            backup: 'Backup & Export',
            tools: 'Developer Tools'
        };
        
        document.getElementById('section-title').textContent = titles[sectionName] || 'Dashboard';
        
        // Load section-specific data
        this.loadSectionData(sectionName);
    }

    // Event Listeners
    setupEventListeners() {
        // Login form
        const loginForm = document.getElementById('login-form');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const username = document.getElementById('username').value;
                const password = document.getElementById('password').value;
                const remember = document.getElementById('remember-me').checked;
                
                if (this.login(username, password, remember)) {
                    document.getElementById('login-error').style.display = 'none';
                } else {
                    document.getElementById('login-error').style.display = 'block';
                }
            });
        }

        // Logout button
        const logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.logout());
        }

        // Navigation links
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const section = link.getAttribute('data-section');
                this.showSection(section);
            });
        });

        // Refresh button
        const refreshBtn = document.getElementById('refresh-btn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => this.refreshData());
        }

        // Tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const tabName = btn.getAttribute('data-tab');
                this.showTab(tabName);
            });
        });

        // Settings forms
        this.setupSettingsForms();
    }

    setupSettingsForms() {
        // General settings
        const generalForm = document.getElementById('general-settings-form');
        if (generalForm) {
            generalForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveGeneralSettings();
            });
        }

        // Security settings
        const securityForm = document.getElementById('security-settings-form');
        if (securityForm) {
            securityForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.changePassword();
            });
        }
    }

    // Data Loading
    loadDashboardData() {
        this.loadBlogStats();
        this.loadRecentActivity();
        this.loadSystemStatus();
        this.updateLastUpdated();
    }

    loadBlogStats() {
        const blogManager = new BlogManager();
        const posts = blogManager.posts || [];
        
        const totalPosts = posts.length;
        const publishedPosts = posts.filter(post => post.status === 'published').length;
        const draftPosts = posts.filter(post => post.status === 'draft').length;
        
        // Calculate total views (simulated)
        const totalViews = posts.reduce((sum, post) => sum + (post.views || Math.floor(Math.random() * 100)), 0);
        
        // Update dashboard stats
        document.getElementById('total-posts-stat').textContent = totalPosts;
        document.getElementById('published-posts-stat').textContent = publishedPosts;
        document.getElementById('draft-posts-stat').textContent = draftPosts;
        document.getElementById('total-views-stat').textContent = totalViews;
        
        // Update blog section stats
        document.getElementById('blog-total').textContent = totalPosts;
        document.getElementById('blog-published').textContent = publishedPosts;
        document.getElementById('blog-drafts').textContent = draftPosts;
    }

    loadRecentActivity() {
        const activities = this.getRecentActivity();
        const container = document.getElementById('recent-activity');
        
        if (activities.length === 0) {
            container.innerHTML = '<div class="activity-item">No recent activity</div>';
            return;
        }
        
        container.innerHTML = activities.slice(0, 5).map(activity => `
            <div class="activity-item">
                <strong>${activity.action}</strong>
                <br>
                <small>${this.formatDate(activity.timestamp)}</small>
            </div>
        `).join('');
    }

    loadSystemStatus() {
        // Check local storage
        const storageAvailable = this.checkLocalStorage();
        const storageStatus = document.getElementById('storage-status');
        
        if (storageAvailable) {
            storageStatus.innerHTML = '🟢 Available';
            storageStatus.className = 'status-value status-online';
        } else {
            storageStatus.innerHTML = '🔴 Limited';
            storageStatus.className = 'status-value';
        }
        
        // Check last backup
        const lastBackup = localStorage.getItem('last-backup');
        document.getElementById('last-backup').textContent = lastBackup ? 
            this.formatDate(lastBackup) : 'Never';
    }

    loadSectionData(sectionName) {
        switch (sectionName) {
            case 'blog':
                this.loadBlogPosts();
                break;
            case 'analytics':
                this.loadAnalytics();
                break;
            case 'content':
                this.loadContentData();
                break;
        }
    }

    loadBlogPosts() {
        const blogManager = new BlogManager();
        const posts = blogManager.posts || [];
        const container = document.getElementById('blog-posts-list');
        
        if (posts.length === 0) {
            container.innerHTML = '<p>No blog posts found. <a href="blog-editor.html" target="_blank">Create your first post</a>.</p>';
            return;
        }
        
        container.innerHTML = posts.map(post => `
            <div class="blog-post-admin-item">
                <div class="post-info">
                    <h4>${post.title}</h4>
                    <p>${post.excerpt || 'No excerpt'}</p>
                    <div class="post-meta">
                        <span class="status status-${post.status}">${post.status}</span>
                        <span>${this.formatDate(post.created)}</span>
                        <span>${post.readTime} min read</span>
                    </div>
                </div>
                <div class="post-actions">
                    <a href="blog-editor.html?edit=${post.id}" class="btn btn-small btn-secondary" target="_blank">Edit</a>
                    <a href="post.html?id=${post.id}" class="btn btn-small btn-primary" target="_blank">View</a>
                </div>
            </div>
        `).join('');
    }

    // Utility Functions
    logActivity(action) {
        const activities = this.getRecentActivity();
        activities.unshift({
            action: action,
            timestamp: new Date().toISOString(),
            user: this.currentUser?.username || 'System'
        });
        
        // Keep only last 50 activities
        const recentActivities = activities.slice(0, 50);
        localStorage.setItem(this.activityKey, JSON.stringify(recentActivities));
    }

    getRecentActivity() {
        try {
            const activities = localStorage.getItem(this.activityKey);
            return activities ? JSON.parse(activities) : [];
        } catch (error) {
            console.error('Error loading activities:', error);
            return [];
        }
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    updateLastUpdated() {
        document.getElementById('last-updated').textContent = 
            `Last updated: ${new Date().toLocaleTimeString()}`;
    }

    checkLocalStorage() {
        try {
            const test = 'test';
            localStorage.setItem(test, test);
            localStorage.removeItem(test);
            return true;
        } catch (error) {
            return false;
        }
    }

    // Actions
    refreshData() {
        this.loadDashboardData();
        this.updateLastUpdated();
        this.logActivity('Dashboard refreshed');
        
        // Show feedback
        const btn = document.getElementById('refresh-btn');
        const originalText = btn.textContent;
        btn.textContent = '✓ Refreshed';
        setTimeout(() => {
            btn.textContent = originalText;
        }, 2000);
    }

    exportData() {
        const data = {
            posts: JSON.parse(localStorage.getItem('mahbub-blog-posts') || '[]'),
            settings: JSON.parse(localStorage.getItem(this.settingsKey) || '{}'),
            activities: this.getRecentActivity(),
            exportDate: new Date().toISOString()
        };
        
        const dataStr = JSON.stringify(data, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = `mahbub-website-backup-${new Date().toISOString().split('T')[0]}.json`;
        link.click();
        
        URL.revokeObjectURL(url);
        this.logActivity('Data exported');
    }

    createBackup() {
        this.exportData();
        localStorage.setItem('last-backup', new Date().toISOString());
        this.loadSystemStatus();
        alert('Backup created successfully!');
    }

    clearCache() {
        if (confirm('Are you sure you want to clear all cache data? This action cannot be undone.')) {
            // Clear specific cache items but keep essential data
            const keysToKeep = [this.sessionKey, 'mahbub-blog-posts', this.settingsKey, this.activityKey];
            const allKeys = Object.keys(localStorage);
            
            allKeys.forEach(key => {
                if (!keysToKeep.includes(key)) {
                    localStorage.removeItem(key);
                }
            });
            
            this.logActivity('Cache cleared');
            alert('Cache cleared successfully!');
        }
    }

    runPerformanceTest() {
        // Simulate performance test
        const btn = event.target;
        btn.textContent = 'Running...';
        btn.disabled = true;
        
        setTimeout(() => {
            const score = Math.floor(Math.random() * 20) + 80; // Random score 80-100
            alert(`Performance Score: ${score}/100\n\nRecommendations:\n- Optimize images\n- Enable compression\n- Minimize JavaScript`);
            btn.textContent = 'Run Test';
            btn.disabled = false;
            this.logActivity('Performance test completed');
        }, 2000);
    }

    // Settings Management
    loadSettings() {
        const settings = this.getSettings();
        
        // Load general settings
        if (settings.siteTitle) {
            const titleInput = document.getElementById('site-title');
            if (titleInput) titleInput.value = settings.siteTitle;
        }
        
        if (settings.siteDescription) {
            const descInput = document.getElementById('site-description');
            if (descInput) descInput.value = settings.siteDescription;
        }
    }

    getSettings() {
        try {
            const settings = localStorage.getItem(this.settingsKey);
            return settings ? JSON.parse(settings) : {};
        } catch (error) {
            console.error('Error loading settings:', error);
            return {};
        }
    }

    saveSettings(newSettings) {
        const currentSettings = this.getSettings();
        const updatedSettings = { ...currentSettings, ...newSettings };
        localStorage.setItem(this.settingsKey, JSON.stringify(updatedSettings));
        this.logActivity('Settings updated');
    }

    saveGeneralSettings() {
        const siteTitle = document.getElementById('site-title').value;
        const siteDescription = document.getElementById('site-description').value;
        
        this.saveSettings({
            siteTitle: siteTitle,
            siteDescription: siteDescription
        });
        
        alert('General settings saved successfully!');
    }

    changePassword() {
        const newPassword = document.getElementById('change-password').value;
        const confirmPassword = document.getElementById('confirm-password').value;
        
        if (newPassword !== confirmPassword) {
            alert('Passwords do not match!');
            return;
        }
        
        if (newPassword.length < 6) {
            alert('Password must be at least 6 characters long!');
            return;
        }
        
        // In production, this would be handled securely on the server
        this.credentials.password = newPassword;
        this.logActivity('Password changed');
        alert('Password updated successfully!');
        
        // Clear form
        document.getElementById('change-password').value = '';
        document.getElementById('confirm-password').value = '';
    }

    showTab(tabName) {
        // Hide all tab contents
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        
        // Remove active class from tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        
        // Show selected tab
        const tabContent = document.getElementById(`content-${tabName}`);
        if (tabContent) {
            tabContent.classList.add('active');
        }
        
        // Update tab button
        const tabBtn = document.querySelector(`[data-tab="${tabName}"]`);
        if (tabBtn) {
            tabBtn.classList.add('active');
        }
    }
}

// Initialize admin system when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    if (window.location.pathname.includes('admin.html')) {
        window.adminSystem = new AdminSystem();
    }
});
