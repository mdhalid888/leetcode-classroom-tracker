document.addEventListener("DOMContentLoaded", () => {
    const currentPath = window.location.pathname;
    
    // Check authentication status
    const adminToken = sessionStorage.getItem("admin_token");
    
    const isLocal = window.location.hostname === 'localhost' || 
                    window.location.hostname === '127.0.0.1' || 
                    window.location.protocol === 'file:';
    
    const getPageUrl = (page) => {
        return isLocal ? page : page.replace('.html', '');
    };
    window.getPageUrl = getPageUrl;
    
    // If a user tries to access the old login page, redirect them to the dashboard
    if (currentPath.includes("login.html") || currentPath === "/login") {
        window.location.href = getPageUrl("index.html");
        return;
    }
    
    // Protect admin route (Scanner)
    const isAdminPage = currentPath.includes("admin.html") || currentPath === "/admin";
    if (isAdminPage && !adminToken) {
        window.location.href = getPageUrl("admin_login.html");
        return;
    }
    
    // Helper to extract role details from admin email
    const getAdminRoleDetails = (email) => {
        if (!email) return { title: "Admin", dept: "ALL" };
        const e = email.toLowerCase().trim();
        if (e === 'test456@gmail.com') return { title: "Admin", dept: "ALL" };
        
        // HODs
        if (e === 'nitithod@nehrucolleges.com') return { title: "IT HOD", dept: "IT" };
        if (e === 'nitcsehod@nehrucolleges.com') return { title: "CSE HOD", dept: "CSE" };
        if (e === 'nitccehod@nehrucolleges.com') return { title: "CCE HOD", dept: "CCE" };
        if (e === 'nitaimlhod@nehrucolleges.com') return { title: "AIML HOD", dept: "AIML" };
        if (e === 'nitcshod@nehrucolleges.com') return { title: "CS HOD", dept: "CS" };
        
        // Coordinators
        if (e === 'nititiv@nehrucolleges.com') return { title: "IT IV Yr Coordinator", dept: "IT" };
        if (e === 'nitcseiv@nehrucolleges.com') return { title: "CSE IV Yr Coordinator", dept: "CSE" };
        
        // Placements
        if (e === 'nitplacements@nehrucolleges.com') return { title: "Placements Team", dept: "ALL" };
        if (e === 'nitarunpatrick@nehrucolleges.com') return { title: "Placement Trainer (Arun)", dept: "ALL" };
        if (e === 'nitjasonp@nehrucolleges.com') return { title: "Placement Trainer (Jason)", dept: "ALL" };
        
        return { title: "Coordinator", dept: "ALL" };
    };

    // Build and inject navbar
    const navbarContainer = document.getElementById("navbar-container");
    if (navbarContainer) {
        let rightNavHtml = "";
        
        if (adminToken) {
            const adminEmail = sessionStorage.getItem("admin_email") || "test456@gmail.com";
            const role = getAdminRoleDetails(adminEmail);
            sessionStorage.setItem("admin_dept", role.dept);
            
            rightNavHtml = `
                <div class="d-flex align-items-center gap-3">
                    <span class="text-secondary-custom fs-7 fw-semibold">
                        <i class="bi bi-shield-lock-fill me-1 text-info"></i>Welcome, ${role.title}
                    </span>
                    <a href="#" id="logoutBtn" class="btn btn-sm btn-outline-danger rounded-pill px-3">Logout</a>
                </div>
            `;
        } else {
            sessionStorage.removeItem("admin_dept");
            rightNavHtml = `
                <div class="d-flex align-items-center gap-3">
                    <a href="${getPageUrl('admin_login.html')}" class="btn btn-sm btn-outline-easy rounded-pill px-3">
                        <i class="bi bi-shield-lock-fill me-1"></i>Admin
                    </a>
                </div>
            `;
        }
        
        const activeClass = (path) => {
            const cleanPath = path.replace('.html', '');
            const isMatch = currentPath.endsWith(path) || 
                            currentPath.endsWith('/' + cleanPath) || 
                            (cleanPath === 'index' && (currentPath === '/' || currentPath === '' || currentPath.endsWith('/index')));
            return isMatch ? 'active' : '';
        };
        
        navbarContainer.innerHTML = `
            <nav class="navbar navbar-expand-lg navbar-light navbar-custom py-3 mb-4 sticky-top">
                <div class="container">
                    <a class="navbar-brand fw-extrabold fs-4 text-easy d-flex align-items-center" href="${getPageUrl('index.html')}">
                        <i class="bi bi-code-slash me-2"></i>LeetCode Classroom
                    </a>
                    
                    <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#navbarNav">
                        <span class="navbar-toggler-icon"></span>
                    </button>
                    <div class="collapse navbar-collapse" id="navbarNav">
                        <ul class="navbar-nav me-auto mb-2 mb-lg-0 ms-lg-4">
                            <li class="nav-item">
                                <a class="nav-link fw-semibold px-3 ${activeClass('index.html')}" href="${getPageUrl('index.html')}">
                                    <i class="bi bi-grid-1x2-fill me-1"></i>Dashboard
                                </a>
                            </li>
                            <li class="nav-item">
                                <a class="nav-link fw-semibold px-3 ${activeClass('leaderboard.html')}" href="${getPageUrl('leaderboard.html')}">
                                    <i class="bi bi-trophy-fill me-1"></i>Leaderboard
                                </a>
                            </li>
                            <li class="nav-item">
                                <a class="nav-link fw-semibold px-3 ${activeClass('compare.html')}" href="${getPageUrl('compare.html')}">
                                    <i class="bi bi-bar-chart-fill me-1"></i>Compare
                                </a>
                            </li>
                            <li class="nav-item">
                                <a class="nav-link fw-semibold px-3 ${activeClass('attendance.html')}" href="${getPageUrl('attendance.html')}">
                                    <i class="bi bi-calendar-check-fill me-1"></i>Attendance
                                </a>
                            </li>
                            ${adminToken ? `
                            <li class="nav-item">
                                <a class="nav-link fw-semibold px-3 ${activeClass('admin.html')}" href="${getPageUrl('admin.html')}">
                                    <i class="bi bi-folder-fill me-1"></i>Database Scanner
                                </a>
                            </li>
                            ` : ''}
                        </ul>
                        <div class="d-flex align-items-center mt-3 mt-lg-0">
                            ${rightNavHtml}
                        </div>
                    </div>
                </div>
            </nav>
        `;
        
        // Wire up logout button
        const logoutBtn = document.getElementById("logoutBtn");
        if (logoutBtn) {
            logoutBtn.addEventListener("click", (e) => {
                e.preventDefault();
                sessionStorage.removeItem("admin_token");
                sessionStorage.removeItem("admin_email");
                sessionStorage.removeItem("admin_dept");
                window.location.href = getPageUrl("index.html");
            });
        }
    }
    
    // Inject footer
    const footerContainer = document.getElementById("footer-container");
    if (footerContainer) {
        footerContainer.innerHTML = `
            <footer class="footer-ultra mt-5">
                <div class="footer-top-accent"></div>
                <div class="container py-4">
                    <div class="row g-4 justify-content-between align-items-center">
                        <!-- Brand & Tagline -->
                        <div class="col-lg-4 col-md-6">
                            <div class="d-flex align-items-center mb-2">
                                <div class="footer-logo-icon me-2">
                                    <i class="bi bi-code-square"></i>
                                </div>
                                <span class="fs-5 fw-bold text-white">LeetCode Classroom Tracker</span>
                            </div>
                            <p class="text-secondary-custom fs-7 mb-2">
                                Automated competitive analytics & real-time problem tracking platform empowering IT students to achieve algorithmic excellence.
                            </p>
                            <div class="d-flex align-items-center gap-2">
                                <span class="pulse-indicator"></span>
                                <span class="fs-8 fw-semibold text-success">Live Analytics Operational</span>
                            </div>
                        </div>

                        <!-- Navigation Links -->
                        <div class="col-lg-3 col-md-6">
                            <h6 class="text-white fw-bold fs-7 text-uppercase mb-3">Quick Navigation</h6>
                            <ul class="list-unstyled mb-0 d-flex flex-column gap-2 fs-7">
                                <li><a href="index.html" class="footer-link"><i class="bi bi-speedometer2 text-warning me-2"></i>Dashboard</a></li>
                                <li><a href="leaderboard.html" class="footer-link"><i class="bi bi-trophy text-easy me-2"></i>Leaderboard</a></li>
                                <li><a href="attendance.html" class="footer-link"><i class="bi bi-calendar-check text-info me-2"></i>Attendance Grid</a></li>
                                <li><a href="compare.html" class="footer-link"><i class="bi bi-arrow-left-right text-primary me-2"></i>Compare Solvers</a></li>
                            </ul>
                        </div>

                        <!-- Credits & Batch Info -->
                        <div class="col-lg-4 col-md-12">
                            <div class="footer-credit-card p-3 rounded-4">
                                <div class="d-flex align-items-center justify-content-between mb-2">
                                    <span class="badge bg-warning bg-opacity-20 text-warning border border-warning border-opacity-30 rounded-pill px-3 py-1 fs-8 fw-bold">
                                        <i class="bi bi-award-fill me-1"></i> IT-23 Batch Project
                                    </span>
                                    <span class="fs-8 text-secondary-custom font-monospace">v2.4 Production</span>
                                </div>
                                <div class="fs-7 text-light fw-medium mb-2">
                                    <i class="bi bi-code-slash text-easy me-1"></i> Developed by:
                                </div>
                                <div class="d-flex flex-wrap gap-2">
                                    <span class="developer-pill"><i class="bi bi-person-fill me-1"></i>Mohamed Halid P</span>
                                    <span class="developer-pill"><i class="bi bi-person-fill me-1"></i>Shai Prathap R</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <hr class="border-secondary border-opacity-25 my-3">

                    <!-- Bottom Copyright -->
                    <div class="d-flex flex-column flex-md-row justify-content-between align-items-center gap-2 fs-7 text-secondary-custom">
                        <div>
                            &copy; 2026 <strong>LeetCode Classroom Tracker</strong>. All rights reserved.
                        </div>
                        <div class="d-flex align-items-center gap-1">
                            <span>Built with</span>
                            <i class="bi bi-heart-fill text-danger fs-8"></i>
                            <span>for Competitive Programmers</span>
                        </div>
                    </div>
                </div>
            </footer>
        `;
    }
});
